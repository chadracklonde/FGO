import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import { Categories } from "../../src/ecrans/parametres/Categories";
import { Devises } from "../../src/ecrans/parametres/Devises";
import { Identite } from "../../src/ecrans/parametres/Identite";
import { PagePublique } from "../../src/ecrans/parametres/PagePublique";
import { Signature } from "../../src/ecrans/parametres/Signature";
import { afficher } from "./outils";

const faux = vi.hoisted(() => ({ enregistrerAssociation: vi.fn(), enregistrerCategorie: vi.fn(), enregistrerPublique: vi.fn(), lireSignataire: vi.fn(), enregistrerSignature: vi.fn(), retirerSignature: vi.fn(), lirePhoto: vi.fn() }));
vi.mock("../../src/donnees/parametres", () => faux);
vi.mock("../../src/donnees/cartes", () => faux);
vi.mock("../../src/donnees/membres", () => faux);
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset().mockResolvedValue(undefined)); faux.lireSignataire.mockResolvedValue(null); });
afterEach(cleanup);
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
const bouton = (nom: string | RegExp) => screen.queryByRole("button", { name: nom });

test("les paramètres : super admin en écriture, conseil d'administration en lecture, les autres sans accès", () => {
  for (const ecran of [<Identite />, <Categories />, <Devises />, <PagePublique />]) {
    afficher(ecran, "ca_ecriture");
    expect(bouton(/^Enregistrer/)).toBeNull();
    expect(screen.getByText(/Lecture seule/)).toBeTruthy();
    cleanup();
    for (const role of ["ca_lecture", "secretaire", "comptable", "directeur", "secretaire_general"] as const) {
      afficher(ecran, role);
      expect(screen.getByText(/Votre rôle ne donne pas accès/), role).toBeTruthy();
      cleanup();
    }
  }
});

test("la signature n'est ouverte qu'au super admin et au directeur", async () => {
  for (const role of ["ca_ecriture", "secretaire", "secretaire_general", "comptable"] as const) {
    afficher(<Signature />, role);
    expect(screen.getByText(/Votre rôle ne donne pas accès/), role).toBeTruthy();
    cleanup();
  }
  expect(faux.lireSignataire).not.toHaveBeenCalled();
  faux.lireSignataire.mockResolvedValue({ image: "data:image/png;base64,AAAA", parNom: "Démo", le: Date.UTC(2026, 11, 31) });
  afficher(<Signature />, "directeur");
  expect(await screen.findAllByText(/Ajoutée le 31\/12\/2026/)).toHaveLength(2);
  await userEvent.click(screen.getAllByRole("button", { name: "Retirer l'image" })[0]!);
  await cliquer("Confirmer le retrait");
  expect(faux.retirerSignature).toHaveBeenCalledWith("u1", "signature");
});

test("identité : mise en service et signataire sont enregistrés", async () => {
  afficher(<Identite />, "superadmin");
  expect(screen.getByText(/Date non réglée/)).toBeTruthy();
  await userEvent.type(screen.getByLabelText("Date de mise en service"), "2027-01-15");
  await userEvent.type(screen.getByLabelText("Nom du signataire"), "Signataire Exemple");
  await userEvent.type(screen.getByLabelText("Fonction"), "Secrétaire général");
  await cliquer("Ajouter un signataire");
  await cliquer("a.i.");
  await cliquer("Enregistrer les paramètres");
  expect(faux.enregistrerAssociation.mock.calls[0]![2]).toMatchObject({ miseEnService: "2027-01-15", signataires: [{ nom: "Signataire Exemple", fonction: "Secrétaire général", interim: true }] });
  expect(await screen.findByText(/Paramètres enregistrés/)).toBeTruthy();
});

test("catégorie : un nouveau montant part d'un mois à venir", async () => {
  afficher(<Categories />, "superadmin");
  const carte = screen.getByRole("heading", { name: "Membre physique" }).closest(".card") as HTMLElement;
  expect(within(carte).getByText(/1 fiche dans cette catégorie/)).toBeTruthy();
  await userEvent.click(within(carte).getByRole("button", { name: "Modifier" }));
  await userEvent.clear(screen.getByLabelText("Cotisation mensuelle (USD)"));
  await userEvent.type(screen.getByLabelText("Cotisation mensuelle (USD)"), "7,5");
  await cliquer("Enregistrer");
  const [, , c] = faux.enregistrerCategorie.mock.calls[0]!;
  expect(c.tarifs.at(-1)).toEqual({ depuis: ajouterMois(moisDe(aujourdhui()), 1), adhesionCents: 500, cotisationCents: 750 });
});

test("le petit reste est borné à 5 000 francs", async () => {
  afficher(<Devises />, "superadmin");
  const champ = screen.getByLabelText(/Seuil \(CDF\)/);
  await userEvent.clear(champ);
  await userEvent.type(champ, "5001");
  await cliquer("Enregistrer");
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(faux.enregistrerAssociation).not.toHaveBeenCalled();
  await userEvent.clear(champ);
  await userEvent.type(champ, "800");
  await cliquer("Enregistrer");
  expect(faux.enregistrerAssociation.mock.calls[0]![2]).toEqual({ seuilResteCdf: 800 });
});

test("page publique : masquer une information la retire de l'aperçu et de toutes les cartes", async () => {
  const cartes = [{ code: "c1", membreId: "m1", active: true, delivreeLe: "2026-12-18" }, { code: "c0", membreId: "m1", active: false, delivreeLe: "2026-10-01" }];
  afficher(<PagePublique />, "superadmin", { cartes_membres: cartes });
  expect(screen.getByText("Reste à payer", { selector: ".apercu *" })).toBeTruthy();
  await cliquer("Reste à payer : montré");
  expect(screen.queryByText("Reste à payer", { selector: ".apercu *" })).toBeNull();
  await cliquer("Enregistrer");
  expect(faux.enregistrerPublique).toHaveBeenCalledTimes(1);
  const [, publique, copies] = faux.enregistrerPublique.mock.calls[0]!;
  expect(publique.reste).toBe(false);
  expect(copies.map((c: { code: string }) => c.code)).toEqual(["c1", "c0"]);
  expect(copies[1].copie).toEqual({ active: false });
});
