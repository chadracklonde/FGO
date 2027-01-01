import { expect, test } from "vitest";
import { CATEGORIES_DE_DEPART, tarifDuMois } from "../../src/domaine/tarifs";

const t = [
  { depuis: "2027-03", adhesionCents: 700, cotisationCents: 700 },
  { depuis: "2026-07", adhesionCents: 500, cotisationCents: 500 },
];

test("prend le tarif en vigueur ce mois-là", () => {
  expect(tarifDuMois(t, "2027-02").cotisationCents).toBe(500);
  expect(tarifDuMois(t, "2027-03").cotisationCents).toBe(700);
});

test("avant le premier tarif, applique le plus ancien", () => {
  expect(tarifDuMois(t, "2025-01").cotisationCents).toBe(500);
});

test("refuse une catégorie sans tarif", () => {
  expect(() => tarifDuMois([], "2027-01")).toThrow("Aucun tarif");
});

test("cinq catégories de départ, cotisation égale à l'adhésion", () => {
  expect(CATEGORIES_DE_DEPART.map((c) => [c.nom, c.tarifs[0]!.adhesionCents])).toEqual([
    ["Membre simple", 100],
    ["Membre physique", 500],
    ["Membre des bureaux", 1000],
    ["Membre du conseil d'administration", 10000],
    ["Président du conseil d'administration", 20000],
  ]);
  for (const c of CATEGORIES_DE_DEPART) expect(c.tarifs[0]!.cotisationCents).toBe(c.tarifs[0]!.adhesionCents);
});
