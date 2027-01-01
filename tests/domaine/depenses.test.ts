import { expect, test } from "vitest";
import { controlerDecision, controlerDepense, controlerPaiement, decouvert, etatDepense, type SaisieDepense } from "../../src/domaine/depenses";

const s = (o: Partial<SaisieDepense> = {}): SaisieDepense => ({
  rubrique: "loyer", libelle: "Loyer de mars", beneficiaire: "Bailleur fictif", montant: 20000, devise: "USD", taux: 2800, tauxConfirme: true, date: "2027-03-01", bon: null, ...o,
});
const jour = "2027-03-05";

test("les sept états d'une dépense", () => {
  const d = { bon: false }, bon = { bon: true };
  expect(etatDepense(d, undefined, false, false)).toBe("a_approuver");
  expect(etatDepense(d, { approuve: true }, false, false)).toBe("approuvee");
  expect(etatDepense(d, { approuve: false }, false, false)).toBe("rejetee");
  expect(etatDepense(d, { approuve: true }, true, false)).toBe("payee");
  expect(etatDepense(bon, undefined, true, false)).toBe("a_confirmer");
  expect(etatDepense(bon, { approuve: false }, true, false)).toBe("a_regulariser");
  expect(etatDepense(bon, { approuve: false }, true, true)).toBe("annulee");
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

test("une dépense payée sur bon signé demande la photo du bon et un compte dans sa devise", () => {
  expect(controlerDepense(s({ bon: { compte: "caisse_usd", image: "data:x" } }), jour)).toEqual([]);
  expect(controlerDepense(s({ bon: { compte: "caisse_usd", image: null } }), jour)[0]).toMatch(/bon/);
  expect(controlerDepense(s({ bon: { compte: "caisse_cdf", image: "data:x" } }), jour)[0]).toMatch(/dollars/);
});

test("contrôle d'un paiement", () => {
  const p = { compte: "banque_usd" as const, taux: 2850, tauxConfirme: true, date: "2027-03-04" };
  expect(controlerPaiement(p, { devise: "USD" }, "approuvee", jour)).toEqual([]);
  expect(controlerPaiement({ ...p, compte: "banque_cdf" }, { devise: "USD" }, "approuvee", jour)[0]).toMatch(/dollars/);
  for (const e of ["a_approuver", "payee", "annulee", "rejetee"] as const) expect(controlerPaiement(p, { devise: "USD" }, e, jour)).toHaveLength(1);
});

test("un rejet demande un motif, un découvert se signale", () => {
  expect(controlerDecision(true, "")).toEqual([]);
  expect(controlerDecision(false, " ")).toHaveLength(1);
  expect(decouvert(100, 100)).toBe(false);
  expect(decouvert(100, 101)).toBe(true);
});
