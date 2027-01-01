import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ donnees: null as unknown, listes: {} as Record<string, unknown[]>, marquerControle: vi.fn(), donnerAvis: vi.fn(), decider: vi.fn(), lirePiece: vi.fn(), recevoirRapport: vi.fn(), telecharger: vi.fn() }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (actif: boolean) => (actif ? faux.donnees : null), useAgents: () => null }));
vi.mock("../../src/donnees/circuit", () => faux);
vi.mock("../../src/donnees/projets", () => faux);
vi.mock("../../src/donnees/reglages", () => ({ useParametre: (_: string, lire: (x: unknown) => unknown) => lire({}) }));
vi.mock("../../src/donnees/depenses", () => faux);
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => ({ liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }) }));
vi.mock("../../src/composants/partage", () => faux);
import type { Depense } from "../../src/domaine/depenses";
import { Controle } from "../../src/ecrans/controle/Controle";
import { Seuil } from "../../src/ecrans/controle/Seuil";
import { afficher } from "./outils";
import { ecriture, finances } from "./outils-lot2";

const depense = (o: Partial<Depense> = {}) => ({ id: "d1", numero: "A-000001", rubrique: "bureau", libelle: "Papier", beneficiaire: "Papeterie", montant: 20000, devise: "USD", taux: 2800, cents: 20000, date: "2026-12-10", annee: 2026, aFacture: true, pieceAbsente: "", saisiPar: "u9", saisiParNom: "Comptable", creeLe: 1, ...o }) as unknown as Depense;
const marque = (objet: string, verifie: boolean, observation = "") => ({ id: objet, cible: "depenses" as const, objet, verifie, observation, par: "t", parNom: "Trésorier", le: 1 });
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
beforeEach(() => { Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset()); faux.listes = {}; });
afterEach(cleanup);

test("le trésorier vérifie une dépense, ou note une observation qui demande un texte", () => {
  faux.donnees = finances({ depenses: [depense()] });
  afficher(<Controle />, "tresorier");
  clic("Vérifié : Papier");
  expect(faux.marquerControle).toHaveBeenCalledWith(expect.anything(), [{ cible: "depenses", objet: "d1" }], true, "");
  clic("Observation : Papier");
  clic("Enregistrer l'observation");
  expect(faux.marquerControle).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText(/^Observation : Papier/), { target: { value: "Facture sans cachet" } });
  clic("Enregistrer l'observation");
  expect(faux.marquerControle).toHaveBeenLastCalledWith(expect.anything(), [{ cible: "depenses", objet: "d1" }], false, "Facture sans cachet");
});

test("le président lit l'observation, sans pouvoir marquer", () => {
  faux.donnees = finances({ depenses: [depense()], controles: [marque("d1", false, "Facture sans cachet")] });
  afficher(<Controle />, "president");
  expect(screen.getByText("Facture sans cachet")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Vérifié :/ })).toBeNull();
});

test("les dépenses fractionnées sont signalées, puis l'observation les couvre toutes", () => {
  const deux = [depense(), depense({ id: "d2", numero: "A-000002", libelle: "Encre", date: "2026-12-11" })];
  faux.donnees = finances({ depenses: deux });
  const { unmount } = afficher(<Controle />, "tresorier");
  const carte = screen.getByText("Dépenses peut-être fractionnées").closest(".card") as HTMLElement;
  fireEvent.change(within(carte).getByLabelText("Observation du Trésorier"), { target: { value: "Achats à regrouper" } });
  clic("Envoyer au Président et au Directeur");
  expect(faux.marquerControle.mock.calls[0]![1]).toHaveLength(2);
  unmount();
  faux.donnees = finances({ depenses: deux, controles: deux.map((d) => marque(d.id, false, "Achats à regrouper")) });
  afficher(<Controle />, "tresorier");
  expect(screen.queryByText("Dépenses peut-être fractionnées")).toBeNull();
});

test("recettes, listes de paie et rapports se contrôlent aussi", () => {
  faux.donnees = finances({ ecritures: [ecriture()] });
  faux.listes = { rapports: [{ id: "r1", type: "social", projetId: null, periode: "Année 2026", texte: "Texte du rapport", chiffres: {}, par: "g", parNom: "Genre", le: Date.parse("2026-12-20") }], paies: [{ id: "2026-12_1", mois: "2026-12", rang: 1, lignes: {}, totaux: { USD: 10000, CDF: 0 }, prepareePar: "c", prepareeParNom: "Comptable", creeLe: 1 }] };
  afficher(<Controle />, "tresorier");
  for (const nom of ["Don d'essai", "Rapport genre et protection", "Liste de paie, décembre 2026"]) expect(screen.getByRole("button", { name: `Vérifié : ${nom}` })).toBeTruthy();
  clic("Lire le rapport");
  expect(screen.getByText("Texte du rapport")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Nature"), { target: { value: "recettes" } });
  expect(screen.queryByText("Rapport genre et protection")).toBeNull();
});

test("les membres du conseil n'ouvrent pas le contrôle", () => {
  faux.donnees = finances();
  afficher(<Controle />, "ca_lecture");
  expect(screen.getByText(/Votre rôle ne donne pas accès/)).toBeTruthy();
});

test("au-dessus du seuil : avis du directeur, puis approbation du président", () => {
  const haute = depense({ montant: 50000, cents: 50000 });
  faux.donnees = finances({ depenses: [haute] });
  const { unmount } = afficher(<Seuil />, "president");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  expect(screen.getByText("En attente du Directeur exécutif.")).toBeTruthy();
  unmount();
  faux.donnees = finances({ depenses: [haute], avis_depenses: [{ id: "d1", favorable: true, motif: "", qualite: "directeur", par: "de", parNom: "Direction", le: 1 }] });
  afficher(<Seuil />, "president");
  clic("Approuver");
  expect(faux.decider.mock.calls[0]!.slice(2)).toEqual([true, "", { action: "decision", qualite: "president", peutTransmettre: false }]);
});
