import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import type { Role } from "../../src/domaine/roles";
import type { Magasin } from "../../src/donnees/magasin";
import { ModifierFiche } from "../../src/ecrans/ModifierFiche";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ lirePhoto: vi.fn(), modifierMembre: vi.fn(), reduirePhoto: vi.fn() }));
vi.mock("../../src/donnees/membres", async () => ({ ...faux, suivrePhoto: (await import("./photo")).suiviDePhoto((id) => faux.lirePhoto(id)) }));
vi.mock("../../src/donnees/images", () => faux);
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); faux.lirePhoto.mockResolvedValue(null); });
afterEach(cleanup);

const mois = moisDe(aujourdhui());
const carte = { code: "c".repeat(32), membreId: "m1", active: true, delivreeLe: "2026-12-18" };
const ouvrir = (role: Role, o: Partial<Magasin> = {}) => afficher(<ModifierFiche membreId="m1" />, role, o);
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
const choisir = (label: string, valeur: string) => userEvent.selectOptions(screen.getByLabelText(label, { selector: "select" }), valeur);
const champs = () => faux.modifierMembre.mock.calls[0]![2];
const verrouille = (bloc: string) => (within(screen.getByRole("region", { name: bloc })).getByRole("group") as HTMLFieldSetElement).disabled;

test("chaque rôle n'ouvre que ses blocs", () => {
  for (const [role, fiche, adhesion, exemption, enregistre] of [["secretaire", 1, 0, 0, 1], ["superadmin", 1, 1, 0, 1], ["ca_ecriture", 1, 1, 0, 1], ["directeur", 0, 0, 1, 1], ["comptable", 0, 0, 0, 0], ["secretaire_general", 0, 0, 0, 0]] as const) {
    ouvrir(role);
    for (const bloc of ["Photo", "Coordonnées", "Identité", "Statut", "Catégorie", "Situation"]) expect(verrouille(bloc), `${role} ${bloc}`).toBe(!fiche);
    expect(verrouille("Adhésion"), role).toBe(!adhesion);
    expect(!!screen.queryByRole("region", { name: "Exemption de cotisation" }), role).toBe(!!exemption);
    expect(!!screen.queryByRole("button", { name: "Enregistrer" }), role).toBe(!!enregistre);
    cleanup();
  }
});

test("seul ce qui change est envoyé, avec la copie publique d'avant et d'après", async () => {
  ouvrir("secretaire", { carteActive: () => carte });
  await userEvent.clear(screen.getByLabelText("Date de naissance"));
  await userEvent.type(screen.getByLabelText("Téléphone"), "000");
  await cliquer("Enregistrer");
  const [uid, m, change, suite] = faux.modifierMembre.mock.calls[0]!;
  expect([uid, m.id, change]).toEqual(["u1", "m1", { telephone: "000", dateNaissance: null }]);
  expect(suite.carte.code).toBe(carte.code);
  expect("historique" in suite.carte.avant).toBe(true);
  expect("historique" in suite.carte.apres).toBe(false);
  expect(screen.getByRole("status").textContent).toContain("Fiche enregistrée");
  expect(screen.getByText("Aucun changement.")).toBeTruthy();
});

test("statut et catégorie prennent effet au plus tôt le mois en cours", async () => {
  ouvrir("secretaire", { carteActive: () => carte });
  await choisir("Statut", "suspendu");
  await choisir("Catégorie", "simple");
  for (const label of ["À partir de", "Mois d'effet"])
    expect([...(screen.getByLabelText(label) as HTMLSelectElement).options].map((o) => o.value)).toEqual([mois, ajouterMois(mois, 1), ajouterMois(mois, 2)]);
  await choisir("Mois d'effet", ajouterMois(mois, 1));
  expect(screen.getByText(/La carte n'est plus valable/)).toBeTruthy();
  expect(screen.getByText(/1,00 \$ par mois. Avant ce mois : 5,00 \$/)).toBeTruthy();
  await cliquer("Enregistrer");
  expect(champs()).toEqual({ statut: "suspendu", sansCotisation: [{ de: mois, a: null }], categories: [{ categorieId: "physique", depuis: "2026-01" }, { categorieId: "simple", depuis: ajouterMois(mois, 1) }] });
});

test("le Directeur exécutif accorde une exemption, même sur une fiche à compléter, puis la retire", async () => {
  ouvrir("directeur", { membres: [membre({ prenom: "" })] });
  await choisir("Du mois", ajouterMois(mois, 2));
  await choisir("Au mois", mois);
  await cliquer("Accorder l'exemption");
  expect(screen.getByRole("alert").textContent).toContain("précède");
  await choisir("Au mois", "");
  await cliquer("Accorder l'exemption");
  await cliquer("Enregistrer");
  expect(champs()).toEqual({ exemptions: [{ de: ajouterMois(mois, 2), a: null }] });
  cleanup();
  faux.modifierMembre.mockReset();
  ouvrir("directeur", { membres: [membre({ exemptions: [{ de: ajouterMois(mois, -2), a: null }] })] });
  await cliquer("Retirer cette exemption");
  await cliquer("Enregistrer");
  expect(champs()).toEqual({ exemptions: [{ de: ajouterMois(mois, -2), a: ajouterMois(mois, -1) }] });
});

test("le super admin corrige l'adhésion ; le décalage du premier mois dû est annoncé", async () => {
  ouvrir("superadmin", { membres: [membre({ ancien: true, dateAdhesion: "2024-05-02", reprises: [{ type: "adhesion", cents: 500, date: "2024-05-02" }] })], association: { ...(await import("../../src/domaine/association")).ASSOCIATION_DE_DEPART, miseEnService: "2026-12-01" } });
  const date = screen.getByLabelText("Date d'adhésion");
  await userEvent.clear(date);
  await userEvent.type(date, "2024-03-02");
  expect(screen.getByText(/Premier mois dû : juin 2024 → avril 2024/)).toBeTruthy();
  const montant = screen.getByLabelText("Montant de l'adhésion (USD)");
  await userEvent.clear(montant);
  await cliquer("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("le montant de l'adhésion");
  await userEvent.type(montant, "3");
  await cliquer("Enregistrer");
  expect(champs()).toEqual({ dateAdhesion: "2024-03-02", adhesionCents: 300, reprises: [{ type: "adhesion", cents: 300, date: "2024-03-02" }] });
});

test("la photo est réduite puis envoyée avec la copie publique ; annuler rend la fiche intacte", async () => {
  faux.reduirePhoto.mockResolvedValue("data:image/webp;base64,BBBB");
  ouvrir("secretaire", { carteActive: () => carte });
  const choisirPhoto = () => userEvent.upload(screen.getByLabelText(/une photo|la photo/), new File(["x"], "p.png", { type: "image/png" }));
  await choisirPhoto();
  await waitFor(() => expect(screen.getByText("remplacée")).toBeTruthy());
  await cliquer("Annuler les changements");
  await cliquer("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("Aucun changement");
  await choisirPhoto();
  await waitFor(() => expect(screen.getByText("remplacée")).toBeTruthy());
  await cliquer("Enregistrer");
  expect(champs()).toEqual({});
  expect(faux.modifierMembre.mock.calls[0]![3]).toMatchObject({ photo: "data:image/webp;base64,BBBB", carte: { apres: { photo: "data:image/webp;base64,BBBB" } } });
});

test("une modification incomplète est refusée", async () => {
  ouvrir("secretaire");
  await userEvent.clear(screen.getByLabelText("Nom"));
  await cliquer("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("le nom");
  expect(faux.modifierMembre).not.toHaveBeenCalled();
});
