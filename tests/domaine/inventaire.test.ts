import { expect, test } from "vitest";
import { controlerAchat, controlerSortie, dernierInventaire, filtrerBiens, lireTaille, controlerTaille, nonRetrouves, numeroDeBien, pagesDEtiquettes, situationDuBien, type Bien, type Sortie } from "../../src/domaine/inventaire";

const bien = (o: Partial<Bien> = {}): Bien => ({ id: "b1", numero: "S-000003", designation: "Groupe électrogène", mode: "achat", origine: "A-000012", date: "2026-03-14", cents: 45000, emplacement: "Dépôt", detenteur: "DÉMO Paul", etat: "Bon", par: "s", parNom: "Secrétariat", creeLe: 100, ...o });
const sortie = (o: Partial<Sortie> = {}): Sortie => ({ id: "b1_1", bienId: "b1", rang: 1, motif: "rebut", datePrevue: "2027-01-10", prix: null, explication: "Panne", cents: 45000, par: "s", parNom: "Secrétariat", le: 200, ...o });
const avis = { id: "b1_1", favorable: true, motif: "", par: "d", parNom: "D", le: 250 };
const decision = (o = {}) => ({ id: "b1_1", approuve: true, motif: "", par: "p", parNom: "P", le: 300, ...o });

test("un bien est en service, en sortie demandée, sorti ou annulé", () => {
  const s = (o = {}) => situationDuBien(bien(), { sorties: [sortie()], avis: [], decisions: [], annules: new Set<string>(), ...o });
  expect(situationDuBien(bien(), { sorties: [], avis: [], decisions: [], annules: new Set() })).toEqual({ etat: "service" });
  expect(s()).toMatchObject({ etat: "demandee", sortie: { id: "b1_1" } });
  expect(s({ avis: [avis] })).toMatchObject({ etat: "demandee", avis });
  expect(s({ decisions: [decision()] })).toMatchObject({ etat: "sorti", sortiLe: 300 });
  expect(s({ decisions: [decision({ approuve: false })] })).toMatchObject({ etat: "service", decision: { approuve: false } });
  expect(s({ sorties: [sortie({ id: "b1_2", rang: 2 }), sortie()], decisions: [decision({ approuve: false })] })).toMatchObject({ etat: "demandee", sortie: { rang: 2 } });
  expect(s({ annules: new Set(["b1"]), decisions: [decision()] })).toEqual({ etat: "annule" });
});

test("la sortie demande une explication, une date et un prix pour une vente", () => {
  const s = { motif: "rebut" as const, datePrevue: "2027-01-10", prix: null, explication: "Panne" };
  expect(controlerSortie(s)).toEqual([]);
  expect(controlerSortie({ ...s, explication: " " })).toEqual(["Expliquez la raison de la sortie."]);
  expect(controlerSortie({ ...s, datePrevue: "" })).toEqual(["Indiquez la date prévue."]);
  expect(controlerSortie({ ...s, motif: "vente" })).toEqual(["Indiquez le prix de vente prévu."]);
});

test("un achat part d'une dépense payée", () => {
  expect(controlerAchat({ depenseId: "", designation: " ", emplacement: "", detenteur: "x", etat: "Bon" })).toEqual(["Choisissez la dépense.", "Indiquez la désignation.", "Indiquez l'emplacement et le détenteur du bien."]);
  expect(controlerAchat({ depenseId: "e", designation: "Chaise", emplacement: "Bureau", detenteur: "x", etat: "Bon" })).toEqual([]);
});

test("à la clôture, les biens non cochés encore inscrits sont non retrouvés", () => {
  const biens = [bien(), bien({ id: "b2" }), bien({ id: "b3" }), bien({ id: "b4", creeLe: 900 }), bien({ id: "b5" }), bien({ id: "b6" })];
  const pointages = [{ id: "2027_b1", annee: 2027, bienId: "b1", vu: true, par: "s", parNom: "S", le: 400 }, { id: "2027_b2", annee: 2027, bienId: "b2", vu: false, par: "s", parNom: "S", le: 400 }, { id: "2026_b3", annee: 2026, bienId: "b3", vu: true, par: "s", parNom: "S", le: 50 }];
  const situations = new Map([["b5", { etat: "sorti" as const, sortiLe: 300 }], ["b6", { etat: "sorti" as const, sortiLe: 800 }]]);
  const i = { annee: 2027, closLe: 500 };
  expect(nonRetrouves(i, biens, situations, pointages).map((b) => b.id)).toEqual(["b2", "b3", "b6"]);
  const vu = (id: string, inventaires: (typeof i)[] = [i], o = {}) => dernierInventaire({ id, creeLe: 100, ...o }, inventaires, pointages);
  expect(vu("b1")).toBe("Vu le 01/01/1970");
  expect(vu("b2")).toBe("Non retrouvé en 2027");
  expect(vu("b6")).toBe("Non retrouvé en 2027");
  expect(vu("b5", [i], { sortiLe: 300 })).toBe("Pas encore inventorié");
  expect(vu("b4", [i], { creeLe: 900 })).toBe("Pas encore inventorié");
  expect(vu("b3", [])).toBe("Vu le 01/01/1970");
});

test("la liste se filtre par état et par texte", () => {
  const biens = [bien(), bien({ id: "b2", designation: "Chaise", numero: "S-000001" })];
  const situations = new Map([["b2", { etat: "sorti" as const, sortiLe: 1 }]]);
  expect(filtrerBiens(biens, situations, "service", "").map((b) => b.id)).toEqual(["b1"]);
  expect(filtrerBiens(biens, situations, "", "inv-s-000001").map((b) => b.id)).toEqual(["b2"]);
  expect(filtrerBiens(biens, situations, "", "electrogene").map((b) => b.id)).toEqual(["b1"]);
  expect(numeroDeBien(biens[0]!)).toBe("INV-S-000003");
});

test("les étiquettes remplissent la feuille à partir de la case choisie, puis les feuilles suivantes", () => {
  const n = (k: number) => Array.from({ length: k }, (_, i) => i);
  expect(pagesDEtiquettes(n(2), 3)[0]!.slice(0, 5)).toEqual([null, null, 0, 1, null]);
  const p = pagesDEtiquettes(n(40), 3);
  expect(p.map((x) => x.length)).toEqual([40, 40]);
  expect(p[1]!.slice(0, 3)).toEqual([38, 39, null]);
  expect(pagesDEtiquettes([], 1)).toEqual([]);
});

test("la taille d'une étiquette reste dans des limites utiles", () => {
  expect(lireTaille({})).toEqual({ largeur: 50, hauteur: 30 });
  expect(controlerTaille({ largeur: 70, hauteur: 40 })).toEqual([]);
  expect(controlerTaille({ largeur: 29, hauteur: 30 })).toHaveLength(1);
  expect(controlerTaille({ largeur: 50, hauteur: 81 })).toHaveLength(1);
});
