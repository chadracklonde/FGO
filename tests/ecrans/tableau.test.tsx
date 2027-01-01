import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { graduations } from "../../src/composants/Barres";
import { aujourdhui } from "../../src/domaine/mois";
import { Tableau } from "../../src/ecrans/Tableau";
import { afficher, membre } from "./outils";
import { ecriture, finances } from "./outils-lot2";

const faux = vi.hoisted(() => ({ donnees: null as unknown, demandees: [] as boolean[], listes: {} as Record<string, unknown[]>, lues: [] as string[] }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => { if (nom) faux.lues.push(nom); return { liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }; } }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (actif: boolean) => { faux.demandees.push(actif); return actif ? faux.donnees : null; } }));
afterEach(() => { cleanup(); faux.demandees = []; faux.listes = {}; faux.lues = []; });

const jour = aujourdhui();
const annee = Number(jour.slice(0, 4));
const remplir = () => {
  const o = { date: jour, annee };
  faux.donnees = finances({
    ecritures: [ecriture(o), ecriture({ ...o, id: "s", type: "depense", rubrique: "remuneration", montant: 20000, cents: 20000 })],
    decisions_budgets: [{ id: `${annee}_1`, annee, lignes: { don: 100000, loyer: 10000 }, approuve: true, motif: "", par: "u", parNom: "P", le: 1 }],
    depenses: [{ id: "d1", numero: "D-1", rubrique: "loyer", libelle: "Loyer", beneficiaire: "", date: jour, montant: 100, devise: "USD", taux: 2800, cents: 100, bon: false, saisiPar: "x", saisiParNom: "X", creeLe: 1 }],
  });
};
const valeur = (nom: string) => screen.getByText(nom).parentElement!.textContent;

test("le secrétaire ne voit que les membres, et les finances ne sont pas lues", () => {
  afficher(<Tableau />, "secretaire", { membres: [membre(), membre({ id: "m2", statut: "suspendu" })], derniereSynchro: new Date(Date.UTC(2026, 11, 31, 7, 42)).toISOString() });
  expect(valeur("Total")).toBe("Total2");
  expect(valeur("Suspendus")).toBe("Suspendus1");
  expect(screen.getByText(/Dernière synchronisation : .*09:42/)).toBeTruthy();
  expect(screen.queryByText("Argent")).toBeNull();
  expect(faux.demandees).not.toContain(true);
});

test("le conseil voit le total des rémunérations, sans détail", () => {
  remplir();
  afficher(<Tableau />, "ca_lecture");
  expect(valeur(`Total ${annee}`)).toContain("200,00 $");
  expect(screen.getByText(/Le détail par agent n'est pas affiché/)).toBeTruthy();
  cleanup();
  afficher(<Tableau />, "comptable");
  expect(screen.queryByText(/Le détail par agent/)).toBeNull();
});

test("argent, budget et points à contrôler ; les chiffres du graphique s'affichent à la demande", async () => {
  remplir();
  afficher(<Tableau />, "directeur");
  expect(screen.getAllByText("500,00 $").length).toBeGreaterThan(0);
  expect(screen.getByText("500,00 $ sur 1 000,00 $")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Dépenses à approuver : 1" }).getAttribute("href")).toBe("/finances/approbations");
  expect(screen.queryByText(/reçus ·/)).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Afficher les chiffres" }));
  expect(screen.getAllByText(/reçus ·/)).toHaveLength(12);
});

test("un rôle sans tableau de bord ne voit rien", () => {
  faux.donnees = null;
  afficher(<Tableau />, "comptable");
  expect(screen.getByText("Chargement des finances…")).toBeTruthy();
});

test("l'échelle du graphique couvre le maximum, même à zéro", () => {
  expect(graduations(0)).toEqual([0, 1]);
  expect(graduations(214)).toEqual([0, 100, 200, 300]);
});

test("programmes et conseil : des nombres, selon ce que le rôle lit", () => {
  remplir();
  const signe = { par: "x", parNom: "X", le: 1 };
  (faux.donnees as ReturnType<typeof finances>).controles.push({ id: "c1", cible: "depenses", objet: "d1", verifie: false, observation: "Cachet", ...signe });
  faux.listes = {
    projets: [{ id: "p1", etat: "en_cours" }, { id: "p2", etat: "termine" }], activites: [{ id: "a1", rang: 1 }, { id: "a2", rang: 1 }], validations_activites: [{ id: "a2", valide: true, rang: 1 }],
    formations: [{ id: "f1", rang: 1 }], actes: [{ id: "r1", strategique: true }], statistiques_sociales: [{ annee, personnes: 40, enfants: 5, familles: 1 }],
  };
  afficher(<Tableau />, "president");
  for (const [nom, n] of [["Projets en cours", 1], ["Activités de projet à valider", 1], ["Bénéficiaires suivis", 46], ["Décisions stratégiques à valider", 1], ["Observations du Trésorier", 1]] as const) expect(valeur(nom)).toBe(nom + n);
  expect(screen.queryByText("Formations à valider")).toBeNull();
  expect(faux.lues).not.toContain("formations");
  cleanup();
  afficher(<Tableau />, "directeur");
  expect(valeur("Formations à valider")).toBe("Formations à valider1");
});
