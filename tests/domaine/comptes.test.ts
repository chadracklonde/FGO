import { expect, test } from "vitest";
import { COMPTES, compteDe, deviseDuCompte, lireComptes, nomDuCompte } from "../../src/domaine/comptes";
import { RUBRIQUES_DE_DEPART, RUBRIQUES_RESERVEES, rubriquesASaisir } from "../../src/domaine/rubriques";

test("les six comptes du lot 1, chacun dans sa devise", () => {
  expect(COMPTES).toEqual(["caisse_usd", "caisse_cdf", "banque_usd", "banque_cdf", "mobile_usd", "mobile_cdf"]);
  expect(deviseDuCompte("mobile_cdf")).toBe("CDF");
  expect(compteDe("banque", "USD")).toBe("banque_usd");
  expect(nomDuCompte("caisse_cdf")).toBe("Caisse, francs");
});

test("un compte absent de la base vaut 0 et reste actif", () => {
  const comptes = lireComptes([{ id: "caisse_usd", actif: false, ouverture: 2500, ouvertLe: "2027-01-10", taux: null }]);
  expect(comptes).toHaveLength(6);
  expect(comptes[0]).toEqual({ id: "caisse_usd", actif: false, ouverture: 2500, ouvertLe: "2027-01-10", taux: null });
  expect(comptes[1]).toEqual({ id: "caisse_cdf", actif: true, ouverture: 0, ouvertLe: null, taux: null });
});

test("les rubriques que l'application remplit seule ne se saisissent pas", () => {
  const tous = [...rubriquesASaisir(RUBRIQUES_DE_DEPART, "recette"), ...rubriquesASaisir(RUBRIQUES_DE_DEPART, "depense")].map((r) => r.id);
  for (const r of RUBRIQUES_RESERVEES) {
    expect(RUBRIQUES_DE_DEPART.map((x) => x.id)).toContain(r);
    expect(tous).not.toContain(r);
  }
  expect(rubriquesASaisir([{ id: "x", nom: "X", sens: "depense", active: false }], "depense")).toEqual([]);
  expect(new Set(RUBRIQUES_DE_DEPART.map((r) => r.id)).size).toBe(RUBRIQUES_DE_DEPART.length);
});
