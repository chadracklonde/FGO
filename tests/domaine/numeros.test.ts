import { expect, test } from "vitest";
import { formatNumero, serieSuivante } from "../../src/domaine/numeros";

test("enchaîne les lettres de série", () => {
  expect(serieSuivante(null)).toBe("A");
  expect(serieSuivante("A")).toBe("B");
  expect(serieSuivante("Z")).toBe("AA");
  expect(serieSuivante("AZ")).toBe("BA");
  expect(serieSuivante("ZZ")).toBe("AAA");
});

test("écrit les numéros sur six chiffres", () => {
  expect(formatNumero("B", 45)).toBe("B-000045");
  expect(formatNumero("AA", 1234567)).toBe("AA-1234567");
});
