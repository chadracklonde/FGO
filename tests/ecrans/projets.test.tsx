import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({
  listes: {} as Record<string, unknown[]>, lues: [] as string[], enregistrerProjet: vi.fn(), enregistrerActivite: vi.fn(), validerActivite: vi.fn(), enregistrerIndicateur: vi.fn(), ajouterMesure: vi.fn(),
  demanderFinancement: vi.fn(), transmettreRapport: vi.fn(), recevoirRapport: vi.fn(), donnerAvis: vi.fn(), decider: vi.fn(), telecharger: vi.fn(),
}));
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
  expect(faux.enregistrerProjet).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ nom: "Semences", etat: "prevu", budget: [] }));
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
