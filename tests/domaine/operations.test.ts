import { expect, test } from "vitest";
import type { Ecriture } from "../../src/domaine/livre";
import { avecInstants, controlerMouvement, controlerRecette, datesDAnnulation, etatDemande, tauxDuChange } from "../../src/domaine/operations";

const jour = "2027-03-05";
const recette = { rubrique: "autre_recette", libelle: "Recette fictive", compte: "caisse_usd" as const, montant: 5000, devise: "USD" as const, taux: 2800, tauxConfirme: true, date: "2027-03-01" };

test("une recette se saisit dans un compte de sa devise, hors cotisations", () => {
  expect(controlerRecette(recette, jour)).toEqual([]);
  expect(controlerRecette({ ...recette, rubrique: "cotisation" }, jour)[0]).toMatch(/rubrique/);
  // Un don s'enregistre dans le module Dons, avec son reçu.
  expect(controlerRecette({ ...recette, rubrique: "don" }, jour)[0]).toMatch(/rubrique/);
  expect(controlerRecette({ ...recette, compte: "caisse_cdf" }, jour)[0]).toMatch(/dollars/);
  expect(controlerRecette({ ...recette, libelle: "", montant: 0 }, jour)).toHaveLength(2);
});

test("un virement garde la devise et la somme, un change en demande deux", () => {
  const m = { de: "caisse_usd" as const, vers: "banque_usd" as const, montantDe: 100, montantVers: 100, taux: 2800, date: "2027-03-01", libelle: "" };
  expect(controlerMouvement(m, jour)).toEqual([]);
  expect(controlerMouvement({ ...m, montantVers: 90 }, jour)[0]).toMatch(/même somme/);
  expect(controlerMouvement({ ...m, vers: "caisse_usd" }, jour)[0]).toMatch(/différents/);
  const c = { ...m, vers: "caisse_cdf" as const, montantDe: 10000, montantVers: 280000 };
  expect(controlerMouvement(c, jour)).toEqual([]);
  expect(controlerMouvement({ ...c, montantVers: null }, jour)).toHaveLength(1);
  expect(controlerMouvement({ ...c, date: "2027-03-06" }, jour)[0]).toMatch(/futur/);
});

test("le taux d'un change vient des deux sommes", () => {
  expect(tauxDuChange(10000, 280000)).toBe(2800);
  expect(tauxDuChange(333, 9500)).toBeCloseTo(2852.85, 2);
});

test("une demande refusée laisse l'opération valable et se refait au rang suivant", () => {
  expect(etatDemande(undefined, undefined)).toBe(null);
  expect(etatDemande({ rang: 1 }, undefined)).toBe("demande");
  expect(etatDemande({ rang: 1 }, { rang: 1, approuve: false })).toBe("refus");
  expect(etatDemande({ rang: 2 }, { rang: 1, approuve: false })).toBe("demande");
  expect(etatDemande({ rang: 2 }, { rang: 2, approuve: true })).toBe("annule");
});

test("les annulations des reçus et des finances se lisent ensemble", () => {
  const ecritures = [{ id: "v1", recuId: "v1" }, { id: "v1_cotisation", recuId: "v1" }, { id: "e1" }, { id: "e2" }] as Ecriture[];
  const dates = datesDAnnulation(ecritures, [{ recuId: "v1", le: 10 }], [{ id: "e1", approuve: true, le: 20 }, { id: "e2", approuve: false, le: 30 }, { id: "c1", approuve: true, le: 40 }]);
  expect([...dates]).toEqual([["v1", 10], ["v1_cotisation", 10], ["e1", 20], ["c1", 40]]);
  expect(datesDAnnulation(ecritures, [], [{ id: "v1", approuve: true, le: 5 }]).size).toBe(0);
});

test("une recette du lot 1 prend l'instant de son versement", () => {
  const e = avecInstants([{ id: "v1", versementId: "v1" }, { id: "e1", creeLe: 5 }] as Ecriture[], [{ id: "v1", creeLe: 9 }]);
  expect(e.map((x) => x.creeLe)).toEqual([9, 5]);
});
