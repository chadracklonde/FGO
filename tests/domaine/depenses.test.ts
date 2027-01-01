import { expect, test } from "vitest";
import { peutEtreUnBien } from "../../src/domaine/rubriques";
import { controlerDepense, controlerPaiement, decouvert, etatDepense, type SaisieDepense } from "../../src/domaine/depenses";

const s = (o: Partial<SaisieDepense> = {}): SaisieDepense => ({
  rubrique: "loyer", libelle: "Loyer de mars", beneficiaire: "Bailleur fictif", montant: 20000, devise: "USD", taux: 2800, tauxConfirme: true, date: "2027-03-01", ...o,
});
const jour = "2027-03-05";

test("les sept états d'une dépense", () => {
  const avis = { favorable: true };
  expect(etatDepense({}, undefined, undefined, false, false)).toBe("a_approuver");
  expect(etatDepense({}, avis, undefined, false, false)).toBe("au_president");
  expect(etatDepense({}, avis, { approuve: true }, false, false)).toBe("approuvee");
  expect(etatDepense({}, undefined, { approuve: false }, false, false)).toBe("rejetee");
  expect(etatDepense({}, undefined, { approuve: true }, true, false)).toBe("payee");
  // Ancienne dépense payée sur bon signé, avant le circuit actuel.
  expect(etatDepense({ bon: true }, undefined, undefined, true, false)).toBe("a_regulariser");
  expect(etatDepense({ bon: true }, undefined, { approuve: false }, true, true)).toBe("annulee");
});

test("contrôle d'une dépense", () => {
  expect(controlerDepense(s(), jour)).toEqual([]);
  expect(controlerDepense(s({ montant: null }), jour)).toHaveLength(1);
  expect(controlerDepense(s({ montant: 1, devise: "CDF" }), jour)[0]).toMatch(/trop petite/);
  expect(controlerDepense(s({ tauxConfirme: false }), jour)[0]).toMatch(/taux/);
  expect(controlerDepense(s({ date: "2027-03-06" }), jour)[0]).toMatch(/futur/);
  expect(controlerDepense(s({ rubrique: "", libelle: " " }), jour)).toHaveLength(2);
  expect(controlerDepense(s({ rubrique: "remuneration" }), jour)).toHaveLength(1);
});

test("contrôle d'un paiement", () => {
  const p = { compte: "banque_usd" as const, taux: 2850, tauxConfirme: true, date: "2027-03-04" };
  expect(controlerPaiement(p, { devise: "USD" }, "approuvee", jour)).toEqual([]);
  expect(controlerPaiement({ ...p, compte: "banque_cdf" }, { devise: "USD" }, "approuvee", jour)[0]).toMatch(/dollars/);
  for (const e of ["a_approuver", "au_president", "payee", "annulee", "rejetee"] as const) expect(controlerPaiement(p, { devise: "USD" }, e, jour)).toHaveLength(1);
});

test("un découvert se signale", () => {
  expect(decouvert(100, 100)).toBe(false);
  expect(decouvert(100, 101)).toBe(true);
});

test("l'inventaire ne propose que des dépenses qui peuvent payer un bien", () => {
  expect(["fournitures", "activite", "autre_depense", "rubrique_creee"].every((rubrique) => peutEtreUnBien({ rubrique }))).toBe(true);
  expect(["loyer", "transport", "communication", "frais_bancaires", "impots_sociaux", "avance", "aide"].some((rubrique) => peutEtreUnBien({ rubrique }))).toBe(false);
  expect(peutEtreUnBien({ rubrique: "autre_depense", aide: true })).toBe(false);
});
