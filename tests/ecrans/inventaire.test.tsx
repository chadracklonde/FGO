import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Bien } from "../../src/domaine/inventaire";

const faux = vi.hoisted(() => ({
  parc: null as unknown, parametre: null as unknown, inscrireAchat: vi.fn(() => "A-000009"), modifierBien: vi.fn(), demanderSortie: vi.fn(), ouvrirInventaire: vi.fn(), cloreInventaire: vi.fn(), pointer: vi.fn(), imprimer: vi.fn(),
  decider: vi.fn(), donnerAvis: vi.fn(), enregistrerParametre: vi.fn(async () => {}),
}));
vi.mock("../../src/donnees/inventaire", () => faux);
vi.mock("../../src/donnees/circuit", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/donnees/reglages", () => ({ enregistrerParametre: faux.enregistrerParametre, useParametre: (_: string, lire: (d: object) => unknown) => lire({}) }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: () => null, useAgents: () => null, useDons: () => null, useInventaire: (x: boolean) => (x ? faux.parc : null) }));
import { situationDuBien } from "../../src/domaine/inventaire";
import { aujourdhui } from "../../src/domaine/mois";
import { Biens } from "../../src/ecrans/inventaire/Biens";
import { Etiquettes } from "../../src/ecrans/inventaire/Etiquettes";
import { FicheBien } from "../../src/ecrans/inventaire/FicheBien";
import { afficher } from "./outils";

const annee = Number(aujourdhui().slice(0, 4));
const bien = (o: Partial<Bien> = {}): Bien => ({ id: "b1", numero: "D-000001", designation: "Table", mode: "achat", origine: "E-000001", date: "2026-05-01", cents: 20000, emplacement: "Bureau", detenteur: "Secrétariat", etat: "Bon", par: "x", parNom: "x", creeLe: 1, ...o });
function poser(o: Record<string, unknown[]> = {}) {
  const d = { biens: [bien(), bien({ id: "b2", numero: "D-000002", designation: "Groupe électrogène", cents: 90000 })], achats: [], sorties: [], avis_sorties: [], decisions_sorties: [], inventaires: [], pointages: [], decisions_finances: [], delegations: [], assistances: [], ...o };
  const annules = new Set((d.decisions_finances as { id: string }[]).map((x) => x.id));
  faux.parc = { ...d, annules, situations: new Map((d.biens as Bien[]).map((b) => [b.id, situationDuBien(b, { sorties: d.sorties as never, avis: d.avis_sorties as never, decisions: d.decisions_sorties as never, annules })])) };
}
const sortie = (o = {}) => ({ id: "b1_1", bienId: "b1", rang: 1, motif: "vente", datePrevue: "2027-01-10", prix: 5000, explication: "Trop vieille", cents: 20000, par: "s9", parNom: "Secrétariat Démo", le: 1, ...o });
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
beforeEach(() => { Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockClear()); vi.stubGlobal("confirm", () => true); poser(); });
afterEach(cleanup);

test("un bien acheté s'inscrit depuis une dépense payée qui n'est pas déjà à l'inventaire", () => {
  poser({ achats: [{ id: "a1", numero: "E-000002", libelle: "Imprimante", date: "2026-12-01", cents: 15000 }, { id: "b1", numero: "E-000001", libelle: "Table", date: "2026-05-01", cents: 20000 }, { id: "a3", numero: "E-000003", libelle: "Annulée", date: "2026-05-01", cents: 1 }], decisions_finances: [{ id: "a3", approuve: true }] });
  afficher(<Biens />, "secretaire");
  clic("Ajouter un bien acheté");
  const choix = screen.getByLabelText("Dépense approuvée et payée") as HTMLSelectElement;
  expect([...choix.options].map((o) => o.value)).toEqual(["", "a1"]);
  fireEvent.change(choix, { target: { value: "a1" } });
  clic("Inscrire à l'inventaire");
  expect(screen.getByRole("alert").textContent).toContain("l'emplacement");
  ecrire("Emplacement", "Dépôt");
  ecrire("Détenteur", "Comptable");
  clic("Inscrire à l'inventaire");
  expect(faux.inscrireAchat).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "a1" }), expect.objectContaining({ designation: "Imprimante", emplacement: "Dépôt" }));
  expect(screen.getByText("Bien inscrit sous le numéro INV-A-000009.")).toBeTruthy();
});

test("les biens cochés dans la liste restent cochés à l'ouverture des étiquettes", () => {
  afficher(<Biens />, "secretaire");
  fireEvent.click(screen.getByLabelText("Choisir INV-D-000002"));
  cleanup();
  afficher(<Etiquettes biens={null} />, "secretaire");
  expect(screen.getByText("1 coché")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tout décocher" }));
  cleanup();
  afficher(<Biens />, "secretaire");
  expect((screen.getByLabelText("Choisir INV-D-000002") as HTMLInputElement).checked).toBe(false);
});

test("les autres rôles consultent seulement", () => {
  for (const role of ["directeur", "president", "tresorier", "comptable"] as const) {
    afficher(<Biens />, role);
    expect(screen.queryByRole("button", { name: /Ajouter un bien|inventaire annuel/ })).toBeNull();
    cleanup();
  }
  afficher(<Biens />, "ca_lecture");
  expect(screen.getByText(/ne donne pas accès/)).toBeTruthy();
});

test("inventaire annuel : ouvrir, cocher, terminer, puis voir les biens non retrouvés", () => {
  afficher(<Biens />, "secretaire");
  clic("Faire l'inventaire annuel");
  expect(faux.ouvrirInventaire).toHaveBeenCalledWith(expect.anything(), annee);
  cleanup();
  const vu = { id: `${annee}_b1`, annee, bienId: "b1", vu: true, par: "x", parNom: "x", le: 5 };
  poser({ inventaires: [{ id: String(annee), annee, ouvertLe: 2, closLe: null, closParNom: "" }], pointages: [vu] });
  afficher(<Biens />, "secretaire");
  expect(screen.getByText(/1 bien coché sur 2/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Vu : INV-D-000002"));
  expect(faux.pointer).toHaveBeenCalledWith(expect.anything(), annee, expect.objectContaining({ id: "b2" }), true);
  clic("Terminer l'inventaire");
  expect(faux.cloreInventaire).toHaveBeenCalledWith(expect.anything(), annee);
  cleanup();
  poser({ inventaires: [{ id: String(annee), annee, ouvertLe: 2, closLe: 9, closParNom: "Secrétariat Démo" }], pointages: [vu] });
  afficher(<Biens />, "directeur");
  expect(screen.getByText(/Biens non retrouvés : 1\. Groupe électrogène/)).toBeTruthy();
});

test("la sortie se demande avec son motif et suit le seuil", () => {
  afficher(<FicheBien id="b2" />, "secretaire");
  clic("Demander la sortie");
  expect(screen.getByText(/au-dessus du seuil.*le Président approuve/)).toBeTruthy();
  ecrire("Motif", "vente");
  clic("Envoyer pour approbation");
  expect(screen.getByRole("alert").textContent).toContain("prix de vente");
  ecrire("Prix de vente prévu ($)", "100");
  ecrire("Explication", "Remplacé");
  clic("Envoyer pour approbation");
  expect(faux.demanderSortie).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "b2" }), expect.objectContaining({ motif: "vente", prix: 10000 }), 1);
});

test("le Directeur exécutif approuve dans le seuil, le Président attend l'avis au-dessus", () => {
  poser({ sorties: [sortie()] });
  afficher(<FicheBien id="b1" />, "directeur");
  clic("Approuver");
  expect(faux.decider).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ genre: "sorties", id: "b1_1" }), true, "", expect.anything());
  cleanup();
  poser({ sorties: [sortie({ id: "b2_1", bienId: "b2", cents: 90000 })] });
  afficher(<FicheBien id="b2" />, "president");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  cleanup();
  afficher(<FicheBien id="b2" />, "directeur");
  clic("Avis favorable");
  expect(faux.donnerAvis).toHaveBeenCalled();
});

test("après un refus, une nouvelle demande prend le rang 2 ; un bien sorti n'a plus ni sortie ni étiquette", () => {
  poser({ sorties: [sortie()], decisions_sorties: [{ id: "b1_1", approuve: false, motif: "Réparer", par: "d", parNom: "d", le: 2 }] });
  afficher(<FicheBien id="b1" />, "secretaire");
  clic("Demander la sortie");
  ecrire("Explication", "Irréparable");
  clic("Envoyer pour approbation");
  expect(faux.demanderSortie.mock.calls[0]![3]).toBe(2);
  cleanup();
  poser({ sorties: [sortie()], decisions_sorties: [{ id: "b1_1", approuve: true, motif: "", par: "d", parNom: "d", le: 2 }] });
  afficher(<FicheBien id="b1" />, "secretaire");
  expect(screen.getByText(/Le comptable enregistre la recette/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Imprimer l'étiquette" })).toBeNull();
});

test("étiquettes : le bien demandé est coché, la première case se choisit, et la feuille part à l'impression", async () => {
  afficher(<Etiquettes biens="b1" />, "secretaire");
  expect((screen.getByLabelText(/^INV-D-000001/) as HTMLInputElement).checked).toBe(true);
  expect((screen.getByLabelText(/^INV-D-000002/) as HTMLInputElement).checked).toBe(false);
  clic("Commencer à la case 3");
  expect(screen.getByRole("button", { name: "Commencer à la case 1" })).toBeTruthy();
  clic("Imprimer");
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalled());
  const [element, page] = faux.imprimer.mock.calls[0]! as [HTMLElement, string];
  expect(page).toBe("size:A4;margin:0");
  const cases = element.querySelectorAll(".feuille-etiquettes>div");
  expect(cases).toHaveLength(40);
  expect(cases[2]!.textContent).toContain("INV-D-000001");
  expect(element.querySelector("button")).toBeNull();
});

test("étiquettes : imprimante à rouleau, à la taille des paramètres, réservée à qui tient l'inventaire", async () => {
  poser({ sorties: [sortie()], decisions_sorties: [{ id: "b1_1", approuve: true, motif: "", par: "d", parNom: "d", le: 2 }] });
  afficher(<Etiquettes biens="b1,b2" />, "secretaire");
  expect(screen.queryByLabelText(/INV-D-000001/)).toBeNull();
  clic("Imprimante d'étiquettes");
  ecrire("Largeur (mm)", "20");
  clic("Enregistrer la taille");
  expect(faux.enregistrerParametre).not.toHaveBeenCalled();
  ecrire("Largeur (mm)", "60");
  clic("Enregistrer la taille");
  await waitFor(() => expect(faux.enregistrerParametre).toHaveBeenCalledWith("u1", "etiquettes", { largeur: 50, hauteur: 30 }, { largeur: 60, hauteur: 30 }));
  clic("Imprimer");
  await waitFor(() => expect(faux.imprimer.mock.calls[0]![1]).toBe("size:50mm 30mm;margin:0"));
  cleanup();
  afficher(<Etiquettes biens={null} />, "directeur");
  expect(screen.getByText(/depuis le compte qui tient l'inventaire/)).toBeTruthy();
});
