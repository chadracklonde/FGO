import { expect, test } from "vitest";
import { ecartDeTaux, equivalentCents, formatCdf, formatMontant, formatUsd, lireMontant, toleranceCents } from "../../src/domaine/montants";

test("convertit en cents au taux de l'opération", () => {
  expect(equivalentCents(500, "USD", 2800)).toBe(500);
  expect(equivalentCents(14000, "CDF", 2800)).toBe(500);
  expect(equivalentCents(10000, "CDF", 2800)).toBe(357);
});

test("refuse un taux ou un montant invalide", () => {
  expect(() => equivalentCents(14000, "CDF", 0)).toThrow("Taux invalide");
  expect(() => equivalentCents(14000, "CDF", -2800)).toThrow("Taux invalide");
  expect(() => equivalentCents(14000, "CDF", NaN)).toThrow("Taux invalide");
  expect(() => equivalentCents(-1, "USD", 2800)).toThrow("Montant invalide");
  expect(() => equivalentCents(1.5, "USD", 2800)).toThrow("Montant invalide");
});

test("alerte au-delà de 10 % d'écart", () => {
  expect(ecartDeTaux(28000, 2800)).toBe(true);
  expect(ecartDeTaux(2850, 2800)).toBe(false);
  expect(ecartDeTaux(3080, 2800)).toBe(false);
  expect(ecartDeTaux(3081, 2800)).toBe(true);
  expect(ecartDeTaux(2800, null)).toBe(false);
});

test("la tolérance ne vaut que pour les francs", () => {
  expect(toleranceCents(500, "CDF", 2800)).toBe(17);
  expect(toleranceCents(500, "USD", 2800)).toBe(0);
});

test("le petit reste toléré reste dans la limite que le serveur accepte (5 000 CDF)", () => {
  expect(toleranceCents(5000, "CDF", 2800)).toBe(178);
  expect(toleranceCents(20000, "CDF", 2800)).toBe(178);
  expect(toleranceCents(-500, "CDF", 2800)).toBe(0);
  expect(toleranceCents(Number.NaN, "CDF", 2800)).toBe(0);
});

test("lit une somme saisie en unités", () => {
  expect(lireMontant("8", "USD")).toBe(800);
  expect(lireMontant("4,35", "USD")).toBe(435);
  expect(lireMontant("14 000", "CDF")).toBe(14000);
  expect(lireMontant("", "USD")).toBeNull();
  expect(lireMontant("1.234", "USD")).toBeNull();
  expect(lireMontant("10.5", "CDF")).toBeNull();
  expect(lireMontant("-3", "USD")).toBeNull();
});

test("affiche les montants", () => {
  expect(formatUsd(1700)).toBe("17,00 $");
  expect(formatUsd(123456)).toBe("1 234,56 $");
  expect(formatCdf(22400)).toBe("22 400 CDF");
  expect(formatMontant(800, "USD")).toBe("8,00 $");
});
