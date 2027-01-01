import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({
  listes: {} as Record<string, unknown[]>, lues: [] as string[], enregistrerProjet: vi.fn(), enregistrerActivite: vi.fn(), validerActivite: vi.fn(), enregistrerIndicateur: vi.fn(), ajouterMesure: vi.fn(),
  demanderFinancement: vi.fn(), transmettreRapport: vi.fn(), recevoirRapport: vi.fn(), donnerAvis: vi.fn(), decider: vi.fn(), telecharger: vi.fn(), imprimer: vi.fn(),
}));
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/donnees/circuit", () => faux);
vi.mock("../../src/donnees/projets", () => faux);
vi.mock("../../src/composants/partage", () => faux);
vi.mock("../../src/donnees/reglages", () => ({ useParametre: (_: string, lire: (x: unknown) => unknown) => lire({}) }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => { if (nom) faux.lues.push(nom); return { liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }; } }));
import { FicheProjet } from "../../src/ecrans/projets/FicheProjet";
import { Projets } from "../../src/ecrans/projets/Projets";
import { afficher } from "./outils";

const signe = { par: "cp", parNom: "Projets", le: Date.parse("2026-12-10") };
const projet = (o = {}) => ({ id: "p1", nom: "Scolarité", objectif: "Inscrire", responsable: "Chargé des projets", debut: "2026-01-01", fin: null, etat: "en_cours", budget: [{ libelle: "Frais", cents: 50000 }], bilan: "", creePar: "cp", creeLe: 1, ...o });
const activite = (o = {}) => ({ id: "a1", projetId: "p1", titre: "Visite", date: "2026-12-10", lieu: "", compteRendu: "", rang: 1, ...signe, ...o });
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
beforeEach(() => {
  Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset());
  faux.lues = [];
  faux.listes = { projets: [projet()], ecritures: [{ id: "e1", type: "depense", projetId: "p1", cents: 12000, montant: 12000, devise: "USD", date: "2026-12-01", libelle: "Minerval" }, { id: "e2", type: "depense", projetId: "p1", cents: 900, montant: 900, devise: "USD", date: "2026-12-02", libelle: "Annulée" }], decisions_finances: [{ id: "e2", approuve: true }] };
});
afterEach(cleanup);

test("la liste compare le budget prévu et les dépenses imputées, sans les opérations annulées", () => {
  faux.enregistrerProjet.mockReturnValue("p2");
  afficher(<Projets />, "charge_projets");
  expect(screen.getAllByText("500,00 $").length).toBeGreaterThan(0);
  expect(screen.getAllByText("120,00 $").length).toBeGreaterThan(0);
  clic("Nouveau projet");
  clic("Créer");
  expect(screen.getByRole("alert").textContent).toContain("Indiquez le nom du projet.");
  ecrire("Nom", "Semences");
  clic("Créer");
  expect(faux.enregistrerProjet).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ nom: "Semences", etat: "en_cours", budget: [] }));
});

test("un projet à venir est prévu ; quand son début passe, la liste invite à changer son état", () => {
  faux.enregistrerProjet.mockReturnValue("p3");
  faux.listes.projets = [projet({ etat: "prevu", debut: "2026-01-05" })];
  afficher(<Projets />, "charge_projets");
  expect(screen.getByText(/Le début est passé/)).toBeTruthy();
  clic("Nouveau projet");
  ecrire("Nom", "Récoltes");
  ecrire("Début", "2099-01-01");
  clic("Créer");
  expect(faux.enregistrerProjet).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ etat: "prevu" }));
});

test("la chargée genre voit les projets sans lire les finances", () => {
  afficher(<Projets />, "chargee_genre");
  expect(screen.getByText("Scolarité")).toBeTruthy();
  expect(faux.lues).not.toContain("ecritures");
  expect(screen.queryByRole("button", { name: "Nouveau projet" })).toBeNull();
});

test("le chargé des projets tient le budget prévisionnel", () => {
  afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Ajouter une ligne");
  ecrire("Ligne 2", "Transport");
  ecrire("Montant 2 ($)", "25,5");
  clic("Enregistrer le budget");
  expect(faux.enregistrerProjet.mock.calls[0]![1].budget).toEqual([{ libelle: "Frais", cents: 50000 }, { libelle: "Transport", cents: 2550 }]);
});

test("le directeur valide l'activité ; le chargé des projets corrige celle qui est renvoyée", () => {
  faux.listes.activites = [activite()];
  let vue = afficher(<FicheProjet id="p1" />, "directeur");
  clic("Activités");
  clic(/^Renvoyer/);
  expect(screen.getByText("Indiquez le motif du renvoi.")).toBeTruthy();
  clic(/^Valider l'activité/);
  expect(faux.validerActivite.mock.calls[0]!.slice(2)).toEqual([true, "", "directeur"]);
  vue.unmount();
  faux.listes.validations_activites = [{ id: "a1", valide: false, motif: "Lieu absent", rang: 1, qualite: "directeur", ...signe }];
  vue = afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Activités");
  expect(screen.queryByRole("button", { name: /^Valider l'activité/ })).toBeNull();
  clic(/^Corriger/);
  ecrire("Lieu", "Centre");
  clic("Enregistrer et soumettre au Directeur");
  expect(faux.enregistrerActivite).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ lieu: "Centre", titre: "Visite" }), expect.objectContaining({ id: "a1" }));
});

test("indicateurs : la cible et le dernier résultat", () => {
  faux.listes.indicateurs = [{ id: "i1", projetId: "p1", nom: "Enfants inscrits", unite: "", cible: 60, ...signe }];
  faux.listes.mesures = [{ id: "m1", indicateurId: "i1", projetId: "p1", date: "2026-12-01", valeur: 42, ...signe }];
  afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Indicateurs");
  expect(screen.getByText("42 sur 60")).toBeTruthy();
  ecrire("Nouveau résultat : Enfants inscrits", "48");
  clic("Ajouter le résultat : Enfants inscrits");
  expect(faux.ajouterMesure.mock.calls[0]![2].valeur).toBe(48);
});

test("une demande de financement part dans le circuit ; le directeur l'approuve dans son seuil", () => {
  const vue = afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Financement");
  clic("Soumettre la demande");
  expect(faux.demanderFinancement).not.toHaveBeenCalled();
  ecrire("Montant demandé", "200");
  ecrire("Objet", "Minerval");
  clic("Soumettre la demande");
  expect(faux.demanderFinancement).toHaveBeenCalledWith(expect.anything(), { projetId: "p1", montant: 20000, devise: "USD", taux: null, objet: "Minerval" });
  ecrire("Devise", "CDF");
  ecrire("Montant demandé", "560000");
  ecrire("Objet", "Minerval");
  clic("Soumettre la demande");
  expect(faux.demanderFinancement).toHaveBeenCalledTimes(1);
  ecrire(/^Taux du jour/, "2800");
  clic("Soumettre la demande");
  expect(faux.demanderFinancement.mock.calls[1]![1]).toMatchObject({ montant: 560000, devise: "CDF", taux: 2800 });
  vue.unmount();
  faux.listes.demandes_financement = [{ id: "f1", projetId: "p1", montant: 20000, devise: "USD", taux: null, cents: 20000, objet: "Minerval", ...signe }];
  afficher(<FicheProjet id="p1" />, "directeur");
  clic("Financement");
  clic("Approuver");
  expect(faux.decider).toHaveBeenCalled();
});

test("le rapport technique reprend les chiffres, se télécharge et se transmet", () => {
  afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Rapport technique");
  clic("Transmettre au Directeur");
  expect(faux.transmettreRapport).not.toHaveBeenCalled();
  ecrire("Résultats et difficultés", "Objectif en bonne voie");
  clic("Télécharger le rapport");
  expect(faux.telecharger.mock.calls[0]![1]).toContain("120,00 $");
  clic("Transmettre au Directeur");
  expect(faux.transmettreRapport.mock.calls[0]![1]).toMatchObject({ type: "projet", projetId: "p1", texte: "Objectif en bonne voie", chiffres: { "Budget prévu": "500,00 $", "Dépenses imputées": "120,00 $" } });
});

test("les dépenses du projet s'exportent en tableur et s'impriment, sur la période choisie", () => {
  faux.listes.depenses = [{ id: "e1", rubrique: "fournitures", beneficiaire: "École d'essai" }];
  (faux.listes.ecritures as object[]).push({ id: "e3", type: "depense", projetId: "p1", cents: 500, montant: 500, devise: "USD", taux: 2800, compte: "caisse_usd", date: "2026-10-01", libelle: "Cahiers" });
  Object.assign(faux.listes.ecritures![0]!, { compte: "caisse_usd", taux: 2800, depenseId: "e1" });
  afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Dépenses");
  expect(screen.getAllByText("125,00 $")).toHaveLength(2);
  ecrire("Du", "2026-11-01");
  expect(screen.queryByText("Cahiers")).toBeNull();
  clic("Exporter vers un tableur");
  expect(faux.telecharger.mock.calls[0]![1]).toContain("01/12/2026;Minerval;École d'essai;120;USD;2800;120;Caisse, dollars;Oui");
  clic("Document à imprimer (PDF)");
  const papier = faux.imprimer.mock.calls[0]![0] as HTMLElement;
  expect(papier.textContent).toMatch(/Scolarité[\s\S]*À partir du 01\/11\/2026[\s\S]*Minerval[\s\S]*120,00 \$/);
  expect(papier.textContent).not.toContain("Cahiers");
});

test("sans droit sur les dépenses, ni onglet ni export ni liste dans les rapports", () => {
  faux.listes.rapports = [{ id: "r1", type: "projet", projetId: "p1", periode: "Année 2026", texte: "Fait", chiffres: {}, ...signe }];
  afficher(<FicheProjet id="p1" />, "chargee_genre");
  expect(screen.queryByRole("button", { name: "Dépenses" })).toBeNull();
  clic("Rapport technique");
  clic("Lire le rapport");
  for (const nom of ["ecritures", "depenses", "depenses_rapports"]) expect(faux.lues).not.toContain(nom);
});

test("le rapport joint les dépenses de sa période ; une fois transmis, il garde la liste d'alors", () => {
  faux.listes.ecritures = [["2026-12-01", "Minerval"], ["2020-01-01", "Ancienne"]].map(([date, libelle], i) => ({ id: `e${i}`, type: "depense", projetId: "p1", cents: 12000, montant: 12000, devise: "USD", taux: 2800, compte: "caisse_usd", date, libelle }));
  const vue = afficher(<FicheProjet id="p1" />, "charge_projets");
  clic("Rapport technique");
  const choix = [...(screen.getByLabelText("Période") as HTMLSelectElement).options].map((o) => o.value).find((x) => x === "Année 2026")!;
  ecrire("Période", choix);
  expect(screen.getByText("Minerval")).toBeTruthy();
  expect(screen.queryByText("Ancienne")).toBeNull();
  ecrire("Résultats et difficultés", "Fait");
  clic("Télécharger le rapport");
  expect(faux.telecharger.mock.calls[0]![1]).toMatch(/Dépenses de la période[\s\S]*Minerval/);
  clic("Transmettre au Directeur");
  expect(faux.transmettreRapport.mock.calls[0]![2]).toMatchObject({ cents: 12000, lignes: [{ libelle: "Minerval" }] });
  vue.unmount();
  faux.listes.rapports = [{ id: "r1", type: "projet", projetId: "p1", periode: "Année 2026", texte: "Fait", chiffres: {}, ...signe }];
  faux.listes.depenses_rapports = [{ id: "r1", cents: 700, lignes: [{ date: "2026-12-01", libelle: "Ligne gardée", beneficiaire: "", montant: 700, devise: "USD", taux: 2800, cents: 700, compte: "Caisse, dollars", justificatif: true }] }];
  afficher(<FicheProjet id="p1" />, "tresorier");
  clic("Rapport technique");
  clic("Lire le rapport");
  expect(screen.getByText("Ligne gardée")).toBeTruthy();
  clic("Télécharger");
  expect(faux.telecharger.mock.calls[1]![1]).toContain("Ligne gardée");
});
