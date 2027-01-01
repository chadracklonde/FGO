import { expect, test } from "vitest";
import { AGENT_VIDE, ajouterConditions, changerConditions, conditionsDuMois, controlerAgent, controlerConditions, controlerConge, enService, type Conditions } from "../../src/domaine/agents";

const c = (depuis: string, montant: number): Conditions => ({ depuis, salaire: { montant, devise: "USD" }, primes: [] });

test("de nouvelles conditions ne changent pas les mois passés", () => {
  const liste = ajouterConditions([c("2027-01", 10000)], c("2027-03", 12000));
  expect(conditionsDuMois(liste, "2027-02")?.salaire?.montant).toBe(10000);
  expect(conditionsDuMois(liste, "2027-03")?.salaire?.montant).toBe(12000);
  expect(conditionsDuMois(liste, "2026-12")).toBe(null);
  expect(ajouterConditions(liste, c("2027-03", 13000)).map((x) => x.salaire?.montant)).toEqual([10000, 13000]);
  expect(ajouterConditions([c("2027-05", 1)], c("2027-02", 2)).map((x) => x.depuis)).toEqual(["2027-02", "2027-05"]);
});

test("un agent parti le 15 mars est en service en mars, pas en avril", () => {
  const a = { debut: "2027-01-20", fin: "2027-03-15" };
  expect(["2026-12", "2027-01", "2027-03", "2027-04"].map((m) => enService(a, m))).toEqual([false, true, true, false]);
  expect(enService({ debut: "2027-01-20", fin: null }, "2040-01")).toBe(true);
});

test("contrôle d'une fiche, de conditions et d'un congé", () => {
  const a = { ...AGENT_VIDE, nom: "ESSAI", prenom: "Nadine", fonction: "Secrétaire", debut: "2027-01-05" };
  expect(controlerAgent(a)).toEqual([]);
  expect(controlerAgent(AGENT_VIDE)).toHaveLength(4);
  expect(controlerAgent({ ...a, fin: "2027-01-04" })[0]).toMatch(/fin/);
  expect(controlerConditions(c("2027-01", 100))).toEqual([]);
  expect(controlerConditions({ depuis: "2027-01", salaire: null, primes: [] })[0]).toMatch(/salaire ou une prime/);
  expect(controlerConditions({ depuis: "2027-01", salaire: null, primes: [{ libelle: " ", montant: 0, devise: "CDF" }] })).toHaveLength(2);
  expect(controlerConge({ de: "2027-02-02", a: "2027-02-01", motif: "Repos" })).toHaveLength(1);
});

test("un changement de prime ou de salaire garde le reste des conditions", () => {
  const avec = changerConditions([c("2027-01", 10000)], "2027-02", "Transport", { montant: 3000, devise: "USD" });
  expect(avec).toEqual({ depuis: "2027-02", salaire: { montant: 10000, devise: "USD" }, primes: [{ libelle: "Transport", montant: 3000, devise: "USD" }] });
  expect(changerConditions([avec], "2027-03", null, { montant: 12000, devise: "USD" }).primes).toHaveLength(1);
  expect(changerConditions([avec], "2027-03", "transport ", { montant: 0, devise: "USD" }).primes).toEqual([]);
});
