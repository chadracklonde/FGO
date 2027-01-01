import { expect, test } from "vitest";
import { ajouterMois, aujourdhui, finDuMois, formatDate, moisDe, nomCourt, nomLong, suiteDeMois } from "../../src/domaine/mois";

test("avance d'un mois, y compris en fin d'année", () => {
  expect(ajouterMois("2026-12", 1)).toBe("2027-01");
  expect(ajouterMois("2026-07", 1)).toBe("2026-08");
  expect(ajouterMois("2027-01", -1)).toBe("2026-12");
  expect(ajouterMois("2026-11", 14)).toBe("2028-01");
});

test("liste les mois d'un intervalle", () => {
  expect(suiteDeMois("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  expect(suiteDeMois("2027-02", "2027-01")).toEqual([]);
});

test("écrit les dates et les mois en français", () => {
  expect(moisDe("2026-12-30")).toBe("2026-12");
  expect(finDuMois("2028-02")).toBe("2028-02-29");
  expect(formatDate("2026-12-31")).toBe("31/12/2026");
  expect(nomLong("2027-01")).toBe("Janvier 2027");
  expect(nomCourt("2027-02")).toBe("Févr.");
});

test("le jour est celui de l'est de la RDC", () => {
  expect(aujourdhui(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01");
  expect(aujourdhui(new Date("2026-12-31T21:30:00Z"))).toBe("2026-12-31");
});
