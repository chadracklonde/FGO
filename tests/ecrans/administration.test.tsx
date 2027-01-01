import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Appareils } from "../../src/ecrans/parametres/Appareils";
import { Journal } from "../../src/ecrans/parametres/Journal";
import { Sauvegarde } from "../../src/ecrans/parametres/Sauvegarde";
import { Utilisateurs } from "../../src/ecrans/parametres/Utilisateurs";
import { afficher, membre } from "./outils";

const lot2 = vi.hoisted(() => ({ lierCompte: vi.fn(async () => {}), actualiserAnnuaire: vi.fn(async () => {}) }));
const faux = vi.hoisted(() => ({ useListe: vi.fn(), creerCompte: vi.fn(), modifierCompte: vi.fn(), retirerAppareil: vi.fn(), sauvegarder: vi.fn(), envoyerLien: vi.fn(), seDeconnecter: vi.fn(), telecharger: vi.fn() }));
vi.mock("../../src/donnees/administration", () => faux);
vi.mock("../../src/donnees/utilisateurs", () => faux);
vi.mock("../../src/donnees/agents", () => ({ lierCompte: lot2.lierCompte }));
vi.mock("../../src/donnees/messagerie", () => ({ actualiserAnnuaire: lot2.actualiserAnnuaire }));
vi.mock("../../src/donnees/compte", () => faux);
vi.mock("../../src/composants/partage", () => faux);

const comptes = [
  { id: "u1", nom: "Admin Démo", email: "admin@exemple.org", role: "superadmin", actif: true, remplacantJusquau: null },
  { id: "u2", nom: "Secrétaire Démo", email: "secretaire@exemple.org", role: "secretaire", actif: true, remplacantJusquau: null },
  { id: "u3", nom: "Nouveau Démo", email: "nouveau@exemple.org", role: null, actif: true, remplacantJusquau: null },
];
const listes: Record<string, unknown[]> = {
  utilisateurs: comptes,
  appareils: [{ id: "A", uid: "u2", creeLe: 1, nom: "Téléphone Android", vu: Date.UTC(2026, 11, 31, 7, 42) }, { id: "B", uid: "u1", creeLe: 2, retire: true }],
  journal: [
    { id: "j1", auteur: "u2", action: "fiche modifiée", objet: "membres/m1", date: Date.UTC(2026, 11, 30), avant: { telephone: "+243 000 000 100" } },
    { id: "j2", auteur: "u1", action: "compte créé", objet: "utilisateurs/u2", date: Date.UTC(2026, 11, 29), detail: "secretaire@exemple.org" },
  ],
  sauvegardes: [],
};
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset().mockResolvedValue(undefined)); faux.useListe.mockImplementation((nom: string) => ({ liste: listes[nom], erreur: false })); });
afterEach(cleanup);
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("ces écrans sont réservés aux administrateurs", () => {
  for (const ecran of [<Utilisateurs />, <Appareils />, <Journal />, <Sauvegarde />])
    for (const role of ["ca_lecture", "directeur", "secretaire", "comptable"] as const) {
      afficher(ecran, role);
      expect(screen.getByText(/Votre rôle ne donne pas accès/), role).toBeTruthy();
      cleanup();
    }
  expect(faux.useListe).not.toHaveBeenCalled();
});

test("un compte se crée sans rôle, avec une adresse de la fondation", async () => {
  afficher(<Utilisateurs />, "superadmin");
  await cliquer("Créer un compte");
  await userEvent.type(screen.getByLabelText("Nom"), "Autre Démo");
  await userEvent.type(screen.getByLabelText("Adresse de la fondation"), "autre@ailleurs.org");
  await cliquer("Créer");
  expect(screen.getByRole("alert").textContent).toContain("@exemple.org");
  await userEvent.clear(screen.getByLabelText("Adresse de la fondation"));
  await userEvent.type(screen.getByLabelText("Adresse de la fondation"), "autre@exemple.org");
  await cliquer("Créer");
  expect(faux.creerCompte).toHaveBeenCalledWith("u1", "autre@exemple.org", "Autre Démo");
});

test("remplaçant du comptable : date de fin obligatoire", async () => {
  afficher(<Utilisateurs />, "superadmin");
  await cliquer(/Secrétaire Démo/);
  await userEvent.click(screen.getByLabelText(/Remplaçant du comptable/));
  await cliquer("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("date de fin");
  await userEvent.type(screen.getByLabelText("Jusqu'au"), "2099-01-15");
  await cliquer("Enregistrer");
  expect(faux.modifierCompte).toHaveBeenCalledWith("u1", comptes[1], { role: "secretaire", remplacantJusquau: "2099-01-15" });
});

test("le super admin désactive un compte, jamais le sien", async () => {
  afficher(<Utilisateurs />, "superadmin");
  await cliquer(/Admin Démo/);
  expect(screen.queryByRole("button", { name: "Désactiver le compte" })).toBeNull();
  expect((screen.getByLabelText("Rôle") as HTMLSelectElement).disabled).toBe(true);
  await cliquer(/Secrétaire Démo/);
  await cliquer("Désactiver le compte");
  expect(faux.modifierCompte).toHaveBeenCalledWith("u1", comptes[1], { actif: false });
});

test("un ancien compte du conseil avec modification s'ouvre et s'affiche en lecture seule", async () => {
  faux.useListe.mockImplementation((nom: string | null) => ({ liste: nom === "utilisateurs" ? [{ ...comptes[0], id: "ancien", nom: "Conseil Démo", role: "ca_ecriture" }] : [], erreur: false }));
  afficher(<Utilisateurs />, "superadmin");
  await userEvent.click(screen.getByRole("button", { name: /Conseil Démo/ }));
  expect((screen.getByRole("combobox", { name: /^Rôle/ }) as HTMLSelectElement).value).toBe("ca_lecture");
});

test("un appareil se retire après confirmation", async () => {
  afficher(<Appareils />, "superadmin", { membres: [membre()], versements: [] });
  expect(screen.getByText(/^A-000001/)).toBeTruthy();
  expect(screen.getByText("31/12/2026 à 09:42")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Retirer cet appareil" })).toHaveLength(1);
  await cliquer("Retirer cet appareil");
  expect(screen.getByText(/seront perdues/)).toBeTruthy();
  expect(faux.retirerAppareil).not.toHaveBeenCalled();
  await cliquer("Confirmer le retrait");
  expect(faux.retirerAppareil).toHaveBeenCalledWith("u1", "A");
});

test("le journal nomme les personnes et les fiches, et se filtre", async () => {
  afficher(<Journal />, "superadmin");
  expect(screen.getByText("2 actions affichées sur 2")).toBeTruthy();
  expect(screen.getByText(/téléphone, ancienne valeur : \+243 000 000 100/)).toBeTruthy();
  await userEvent.selectOptions(screen.getByLabelText("Type d'action"), "Paramètres");
  expect(screen.getByText("1 action affichée sur 2")).toBeTruthy();
  expect(screen.queryByText("Fiche modifiée")).toBeNull();
});

test("la sauvegarde se télécharge et signale son retard", async () => {
  faux.sauvegarder.mockResolvedValue({ nom: "sauvegarde-fgo-2027-01-01.json", contenu: ["{}"] });
  afficher(<Sauvegarde />, "superadmin");
  expect(screen.getByText(/Aucune sauvegarde/)).toBeTruthy();
  await cliquer("Télécharger la sauvegarde");
  expect(faux.telecharger).toHaveBeenCalledWith("sauvegarde-fgo-2027-01-01.json", ["{}"], "application/json");
});

test("l'annuaire suit les comptes, et un compte se lie à un agent", async () => {
  faux.useListe.mockImplementation((nom: string) => ({ liste: { ...listes, annuaire: [], agents: [{ id: "a1", nom: "Agent", postnom: "", prenom: "Démo", matricule: "AG-E-001" }], agents_comptes: [] }[nom], erreur: false }));
  lot2.actualiserAnnuaire.mockClear();
  afficher(<Utilisateurs />, "superadmin");
  const [uid, ecarts] = lot2.actualiserAnnuaire.mock.calls[0] as unknown as [string, { uid: string }[]];
  expect(uid).toBe("u1");
  expect(ecarts.map((p) => p.uid)).toEqual(comptes.map((c) => c.id));
  await cliquer(/Secrétaire Démo/);
  await userEvent.selectOptions(screen.getByLabelText("Agent qui se sert de ce compte"), "a1");
  expect(lot2.lierCompte).toHaveBeenCalledWith("u1", "u2", "a1");
});
