import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import { Categories } from "../../src/ecrans/parametres/Categories";
import { Devises } from "../../src/ecrans/parametres/Devises";
import { Identite } from "../../src/ecrans/parametres/Identite";
import { PagePublique } from "../../src/ecrans/parametres/PagePublique";
import { Signature } from "../../src/ecrans/parametres/Signature";
import { afficher } from "./outils";

const faux = vi.hoisted(() => ({ enregistrerAssociation: vi.fn(), enregistrerCategorie: vi.fn(), enregistrerPublique: vi.fn(), lireSignataire: vi.fn(), enregistrerSignature: vi.fn(), retirerSignature: vi.fn(), lirePhoto: vi.fn(), reduireImage: vi.fn(), enregistrerParametre: vi.fn() }));
vi.mock("../../src/donnees/reglages", () => ({ enregistrerParametre: faux.enregistrerParametre, useParametre: (_: string, lire: (x: unknown) => unknown) => lire({}) }));
vi.mock("../../src/donnees/images", async (reel) => ({ ...(await reel<object>()), reduireImage: faux.reduireImage }));
vi.mock("../../src/donnees/parametres", () => faux);
vi.mock("../../src/donnees/cartes", () => ({ ...faux, ANCIENNE_SIGNATURE: "signature" }));
vi.mock("../../src/donnees/membres", () => faux);
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset().mockResolvedValue(undefined)); faux.lireSignataire.mockResolvedValue(null); });
afterEach(cleanup);
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
const bouton = (nom: string | RegExp) => screen.queryByRole("button", { name: nom });

test("les paramètres : réservés aux administrateurs ; le Président voit les devises et règle le seuil", () => {
  for (const ecran of [<Identite />, <Categories />, <Devises />, <PagePublique />]) {
    for (const role of ["ca_lecture", "secretaire", "comptable", "directeur", "secretaire_general"] as const) {
      afficher(ecran, role);
      expect(screen.getByText(/Votre rôle ne donne pas accès/), role).toBeTruthy();
      cleanup();
    }
  }
  afficher(<Devises />, "president");
  expect(screen.queryByText(/Votre rôle ne donne pas accès/)).toBeNull();
  cleanup();
  afficher(<Identite />, "admin_technique");
  expect(bouton(/^Enregistrer/)).toBeTruthy();
  cleanup();
});

test("le Président règle le seuil ; l'administrateur technique le lit seulement", async () => {
  afficher(<Devises />, "admin_technique");
  expect((await screen.findByLabelText<HTMLInputElement>("Seuil en dollars")).disabled).toBe(true);
  cleanup();
  afficher(<Devises />, "president");
  const usd = screen.getByLabelText("Seuil en dollars");
  await userEvent.clear(usd);
  await userEvent.type(usd, "500");
  await userEvent.click(screen.getByRole("button", { name: "Enregistrer le seuil" }));
  expect(faux.enregistrerParametre.mock.calls[0]!.slice(1)).toEqual(["seuils", { usd: 30000 }, { usd: 50000 }]);
});

test("le directeur et le secrétaire général enregistrent leur propre signature ; le secrétaire général ne change pas le sceau", async () => {
  for (const role of ["president", "secretaire", "comptable"] as const) {
    afficher(<Signature />, role);
    expect(screen.getByText(/Votre rôle ne donne pas accès/), role).toBeTruthy();
    cleanup();
  }
  expect(faux.lireSignataire).not.toHaveBeenCalled();
  const image = "data:image/png;base64,AAAA";
  faux.lireSignataire.mockImplementation(async (id: string) => (id === "sceau" ? { image, parNom: "Démo", le: Date.UTC(2026, 11, 31) } : id === "signature" ? { image, signataire: "Compte Démo", fonction: "Directeur exécutif", parNom: "Démo", le: Date.UTC(2026, 11, 31) } : null));
  // Signature du directeur enregistrée avant ce réglage : reprise, et retirée avec la sienne.
  afficher(<Signature />, "directeur");
  await waitFor(() => expect(screen.getAllByText(/Ajoutée le 31\/12\/2026/)).toHaveLength(2));
  await userEvent.click(screen.getAllByRole("button", { name: "Retirer l'image" })[0]!);
  await cliquer("Confirmer le retrait");
  expect(faux.retirerSignature).toHaveBeenCalledWith("u1", "signature", ["u1", "signature"]);
  cleanup();
  faux.reduireImage.mockResolvedValue(image);
  afficher(<Signature />, "secretaire_general");
  expect(await screen.findByText(/Ajoutée le 31\/12\/2026/)).toBeTruthy();
  expect(screen.queryByLabelText("Choisir une image, sceau")).toBeNull();
  await userEvent.upload(screen.getByLabelText("Choisir une image, ma signature"), new File(["x"], "s.png", { type: "image/png" }));
  await waitFor(() => expect(faux.enregistrerSignature).toHaveBeenCalledTimes(1));
  expect(faux.enregistrerSignature.mock.calls[0]!.slice(1)).toEqual([image, "Secrétaire général"]);
});

test("le super admin règle le sceau, pas la signature d'une autre personne", async () => {
  faux.lireSignataire.mockResolvedValue(null);
  afficher(<Signature />, "superadmin");
  expect(await screen.findByLabelText("Choisir une image, sceau")).toBeTruthy();
  expect(screen.queryByLabelText("Choisir une image, ma signature")).toBeNull();
});

test("identité : la date de mise en service atteinte ne change plus", () => {
  afficher(<Identite />, "superadmin", { association: { ...ASSOCIATION_DE_DEPART, miseEnService: "2026-01-01" } });
  expect(screen.getByLabelText("Date de mise en service")).toHaveProperty("disabled", true);
  expect(screen.getByText(/la date ne change plus/)).toBeTruthy();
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
