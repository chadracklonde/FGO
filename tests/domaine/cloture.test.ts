import { expect, test } from "vitest";
import { anneeAClore, appareilsNonSynchronises, comptesARapprocher, controlerComptage, ecartDuComptage, obstaclesALaCloture, souchesARegler, type Comptage } from "../../src/domaine/cloture";
import { lireComptes } from "../../src/domaine/comptes";
import type { LigneDuLivre } from "../../src/domaine/livre";

test("une année se clôt quand aucun point ne reste à régler", () => {
  const base = { annee: 2027, jour: "2028-01-10", exercices: [], anneesAvecLignes: [2027], depensesARegulariser: 0, saisiesEnAttente: 0, souches: 0, appareils: [], caisses: [] };
  expect(obstaclesALaCloture(base)).toEqual([]);
  expect(obstaclesALaCloture({ ...base, jour: "2027-12-31" })[0]).toMatch(/n'est pas terminée/);
  expect(obstaclesALaCloture({ ...base, exercices: [{ annee: 2027 }] })[0]).toMatch(/déjà close/);
  expect(obstaclesALaCloture({ ...base, anneesAvecLignes: [2026, 2027] })[0]).toMatch(/2026/);
  expect(obstaclesALaCloture({ ...base, depensesARegulariser: 2, saisiesEnAttente: 3 })).toHaveLength(2);
  expect(obstaclesALaCloture({ ...base, souches: 4 })).toEqual(["Souches à régler : 4."]);
  expect(obstaclesALaCloture({ ...base, appareils: ["Tablette Android (B)"] })).toEqual(["Appareils non synchronisés depuis la fin de 2027 : Tablette Android (B)."]);
  expect(obstaclesALaCloture({ ...base, caisses: ["caisse_usd"] })).toEqual(["À rapprocher, ou à refaire après correction de l'écart : Caisse, dollars."]);
});

test("toute souche de l'année ou d'avant doit être vérifiée", () => {
  const s = (date: string, etat: "a_verifier" | "souche_manquante" | "ecart" | "verifie") => ({ date, etat });
  expect(souchesARegler([s("2026-05-01", "ecart"), s("2027-12-31", "a_verifier"), s("2027-02-01", "souche_manquante"), s("2027-02-01", "verifie"), s("2028-01-02", "a_verifier")], 2027)).toBe(3);
});

test("un appareil doit avoir joint le serveur après la fin de l'année, à l'heure de Kindu", () => {
  const a = (id: string, vu: string | null, o = {}) => ({ id, uid: "u", creeLe: Date.parse("2027-01-01T00:00:00Z"), ...(vu && { vu: Date.parse(vu) }), ...o });
  const liste = [
    a("A", "2027-12-31T21:59:00Z", { nom: "iPhone" }), a("B", "2027-12-31T22:00:00Z"), a("C", null), a("D", "2027-06-01T00:00:00Z", { retire: true }),
    a("E", null, { creeLe: Date.parse("2028-01-03T00:00:00Z") }),
  ];
  expect(appareilsNonSynchronises(liste, 2027)).toEqual(["iPhone (A)", "Appareil (C)"]);
});

const l = (date: string, montant: number): LigneDuLivre => ({ id: date, source: "recette", rubrique: "don", compte: "caisse_usd", date, annee: Number(date.slice(0, 4)), tardive: false, annulation: false, montant, cents: montant, libelle: "" });
const c = (date: string, montant: number, o: Partial<Comptage> = {}): Comptage => ({ id: date, compte: "caisse_usd", date, montant, par: "u", parNom: "U", le: 1, ...o });

test("la caisse est comptée à la fin de l'année ou après, et tombe juste", () => {
  const lignes = [l("2027-03-01", 500), l("2028-01-05", 200)];
  const a = (comptages: Comptage[], livre = lignes) => comptesARapprocher({ annee: 2027, lignes: livre, comptes: lireComptes([]), comptages });
  expect(a([])).toEqual(["caisse_usd"]);
  expect(a([c("2027-12-30", 500)])).toEqual(["caisse_usd"]);
  expect(a([c("2027-12-31", 500)])).toEqual([]);
  expect(a([c("2028-01-06", 700)])).toEqual([]);
  expect(a([c("2028-01-06", 650)])).toEqual(["caisse_usd"]);
  // Le dernier comptage fait foi, et une opération arrivée depuis rouvre le point.
  expect(a([c("2028-01-06", 650), c("2028-01-06", 700, { id: "2", le: 2 })])).toEqual([]);
  expect(a([c("2027-12-31", 500)], [...lignes, l("2027-11-01", 10)])).toEqual(["caisse_usd"]);
});

test("un compte utilisé se rapproche, banque comprise ; une caisse en service se compte même à zéro après usage ; une caisse jamais utilisée, non", () => {
  const a = (lignes: LigneDuLivre[]) => comptesARapprocher({ annee: 2027, lignes, comptes: lireComptes([]), comptages: [] });
  expect(a([l("2027-03-01", 500), l("2027-03-02", -500)])).toEqual(["caisse_usd"]);
  expect(a([])).toEqual([]);
  expect(a([{ ...l("2027-03-01", 5), compte: "banque_usd" }])).toEqual(["banque_usd"]);
});

test("une écriture absente du relevé reste à rapprocher, sans faire d'écart", () => {
  const banque = (id: string, date: string, montant: number): LigneDuLivre => ({ ...l(date, montant), id, compte: "banque_usd" });
  const lignes = [banque("a", "2027-12-01", 500), banque("b", "2027-12-30", -150)];
  const releve = c("2027-12-31", 500, { compte: "banque_usd", nonPointees: ["b"] });
  expect(ecartDuComptage(releve, lignes, lireComptes([]))).toBe(0);
  expect(ecartDuComptage({ ...releve, nonPointees: [] }, lignes, lireComptes([]))).toBe(150);
  expect(comptesARapprocher({ annee: 2027, lignes, comptes: lireComptes([]), comptages: [releve] })).toEqual([]);
});

test("contrôle d'un rapprochement : zéro est une somme valable, un écart s'explique, la pièce est photographiée", () => {
  const s = { compte: "caisse_usd" as const, date: "2028-01-05", montant: 0, explication: "", nonPointees: [], piece: "data:x" };
  expect(controlerComptage(s, "2028-01-05", 0)).toEqual([]);
  expect(controlerComptage(s, "2028-01-05", 100)).toEqual(["Expliquez l'écart."]);
  expect(controlerComptage({ ...s, piece: null }, "2028-01-05", 0)).toHaveLength(1);
  expect(controlerComptage({ ...s, date: "2028-01-06", montant: null }, "2028-01-05", 0)).toHaveLength(2);
});

test("aucune clôture proposée pour une année d'avant la mise en service, sauf si elle a des écritures", () => {
  const non = () => false;
  expect(anneeAClore([2027], non, 2027, "2027-01-01")).toBe(2027);
  expect(anneeAClore([], non, 2027, "")).toBe(2026);
  expect(anneeAClore([2026, 2027], non, 2027, "2027-01-01")).toBe(2026);
  expect(anneeAClore([2027, 2028], non, 2028, "2027-01-01")).toBe(2027);
  expect(anneeAClore([2027, 2028], (a) => a === 2027, 2028, "2027-01-01")).toBe(2028);
});
