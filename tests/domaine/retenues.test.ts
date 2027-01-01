import { expect, test } from "vitest";
import { calculerCnss, calculerIrpp, lireReglagesRetenues } from "../../src/domaine/retenues";

const r = lireReglagesRetenues({});

test("les taux non vérifiés restent vides ou à confirmer", () => {
  expect(r.valide).toBe(false);
  expect(r.cnssSalarie).toBe(5);
  expect(r.patronales.map((p) => [p.libelle, p.taux, p.confirme])).toEqual([["CNSS", 13, true], ["ONEM", 0.5, false], ["INPP", null, false]]);
  expect([r.irpp.de, r.irpp.a]).toEqual(["2026-01", "2026-12"]);
});

test("IRPP 2026 : tranches, réduction, plafond et arrondi à la centaine", () => {
  // 6 000 000 FC par an : 3 % de 1 944 000 et 15 % du reste, soit 666 720, ou 55 560 par mois.
  expect(calculerIrpp(500_000, 0, "2026-12", r)).toBe(55_600);
  expect(calculerIrpp(500_000, 2, "2026-12", r)).toBe(53_300);
  // Au-delà de neuf personnes, la réduction ne grandit plus.
  expect(calculerIrpp(500_000, 12, "2026-12", r)).toBe(calculerIrpp(500_000, 9, "2026-12", r));
  // 1 200 000 000 FC par an : l'impôt s'arrête à 30 % du revenu.
  expect(calculerIrpp(100_000_000, 0, "2026-12", r)).toBe(30_000_000);
  expect(calculerIrpp(0, 0, "2026-12", r)).toBe(0);
});

test("IRPP : pas de réduction sur la part au-delà de la troisième tranche", () => {
  const un = calculerIrpp(4_000_000, 0, "2026-12", r)! - calculerIrpp(4_000_000, 5, "2026-12", r)!;
  const limite = calculerIrpp(3_600_000, 0, "2026-12", r)! - calculerIrpp(3_600_000, 5, "2026-12", r)!;
  expect(Math.abs(un - limite)).toBeLessThanOrEqual(100);
});

test("hors de la période du barème, aucun montant n'est proposé", () => {
  expect(calculerIrpp(500_000, 0, "2027-01", r)).toBe(null);
  expect(calculerIrpp(500_000, 0, "2027-01", lireReglagesRetenues({ irpp: { ...r.irpp, a: "2027-12" } }))).toBe(55_600);
  expect(calculerIrpp(500_000, 0, "2026-12", lireReglagesRetenues({ irpp: { ...r.irpp, tranches: [] } }))).toBe(null);
});

test("CNSS : 5 % du salarié, rien sans taux", () => {
  expect(calculerCnss(25_000, r)).toBe(1_250);
  expect(calculerCnss(25_000, lireReglagesRetenues({ cnssSalarie: null }))).toBe(null);
});
