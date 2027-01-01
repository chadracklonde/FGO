import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { graduations } from "../../src/composants/Barres";
import { aujourdhui } from "../../src/domaine/mois";
import { Tableau } from "../../src/ecrans/Tableau";
import { afficher, membre } from "./outils";
import { ecriture, finances } from "./outils-lot2";

const faux = vi.hoisted(() => ({ donnees: null as unknown, demandees: [] as boolean[] }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (actif: boolean) => { faux.demandees.push(actif); return actif ? faux.donnees : null; } }));
afterEach(() => { cleanup(); faux.demandees = []; });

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
