import { expect, test } from "vitest";
import { lireComptes } from "../../src/domaine/comptes";
import { exerciceDe, obstaclesALaCloture, parRubrique, soldes, tenirLivre, totaux, type Ecriture, type Exercice, type Mouvement } from "../../src/domaine/livre";

const le = (t: string) => Date.parse(t);
const recette = (o: Partial<Ecriture> = {}): Ecriture => ({
  id: "r1", type: "recette", rubrique: "cotisation", date: "2027-03-04", annee: Number((o.date ?? "2027-03-04").slice(0, 4)), montant: 500, devise: "USD", taux: 2800, cents: 500,
  compte: "caisse_usd", libelle: "Reçu A-000001", saisiPar: "u", creeLe: le("2027-03-04T10:00:00Z"), ...o,
});
const depense = (o: Partial<Ecriture> = {}): Ecriture => recette({ id: "d1", type: "depense", rubrique: "loyer", montant: 200, cents: 200, ...o });
const change: Mouvement = { id: "c1", type: "change", de: "caisse_usd", vers: "caisse_cdf", montantDe: 10000, montantVers: 280000, taux: 2800, date: "2027-04-01", annee: 2027, libelle: "", saisiPar: "u", creeLe: le("2027-04-01T10:00:00Z") };
const clos = (annee: number, o: Partial<Exercice> = {}): Exercice => ({ annee, soldes: {} as never, taux: 2800, par: "a", parNom: "A", le: le(`${annee + 1}-01-20T10:00:00Z`), ...o });
const comptes = lireComptes([]);
const livre = (d: Partial<Parameters<typeof tenirLivre>[0]>) => tenirLivre({ ecritures: [], mouvements: [], exercices: [], annulees: new Map(), comptes, ...d });

test("l'année de rattachement se déduit de l'heure de réception", () => {
  expect(exerciceDe(2027, le("2028-01-19T10:00:00Z"), [clos(2027)])).toBe(2027);
  expect(exerciceDe(2027, le("2028-02-01T10:00:00Z"), [clos(2027)])).toBe(2028);
  expect(exerciceDe(2027, le("2029-02-01T10:00:00Z"), [clos(2027), clos(2028)])).toBe(2029);
  expect(exerciceDe(2027, undefined, [clos(2027)])).toBe(2027);
});

test("une recette arrivée après la clôture compte dans l'année ouverte, avec sa date réelle", () => {
  const avant = livre({ ecritures: [recette()], exercices: [clos(2027)] });
  const apres = livre({ ecritures: [recette(), recette({ id: "r2", creeLe: le("2028-02-01T10:00:00Z") })], exercices: [clos(2027)] });
  expect(apres.lignes.find((l) => l.id === "r2")).toMatchObject({ annee: 2028, tardive: true, date: "2027-03-04" });
  expect(soldes(apres.lignes, comptes, { annee: 2027 })).toEqual(soldes(avant.lignes, comptes, { annee: 2027 }));
  expect(soldes(apres.lignes, comptes).caisse_usd).toBe(1000);
});

test("une annulation avant la clôture efface la ligne, après la clôture elle s'inscrit dans l'année ouverte", () => {
  const annulees = new Map([["r1", le("2028-02-03T10:00:00Z")]]);
  expect(livre({ ecritures: [recette()], annulees }).lignes).toEqual([]);
  const { lignes } = livre({ ecritures: [recette()], annulees, exercices: [clos(2027)] });
  expect(lignes).toHaveLength(2);
  expect(lignes[1]).toMatchObject({ id: "r1", annulation: true, annee: 2028, date: "2028-02-03", montant: -500, cents: -500 });
  expect(soldes(lignes, comptes, { annee: 2027 }).caisse_usd).toBe(500);
  expect(soldes(lignes, comptes).caisse_usd).toBe(0);
});

test("une recette tardive annulée avant la clôture suivante disparaît", () => {
  const r = recette({ creeLe: le("2028-02-01T10:00:00Z") });
  expect(livre({ ecritures: [r], annulees: new Map([["r1", le("2028-02-03T10:00:00Z")]]), exercices: [clos(2027)] }).lignes).toEqual([]);
});

test("ce qui précède le solde d'ouverture y est déjà compris", () => {
  const avecOuverture = lireComptes([{ id: "caisse_usd", ouverture: 10000, ouvertLe: "2027-01-10" }]);
  const r = livre({ comptes: avecOuverture, ecritures: [recette({ id: "avant", date: "2027-01-09" }), recette({ id: "jour", date: "2027-01-10" })] });
  expect(r.avantOuverture.map((l) => l.id)).toEqual(["avant"]);
  expect(soldes(r.lignes, avecOuverture).caisse_usd).toBe(10500);
});

test("un change n'est ni une recette ni une dépense", () => {
  const { lignes } = livre({ mouvements: [change] });
  expect(lignes.map((l) => [l.compte, l.montant])).toEqual([["caisse_usd", -10000], ["caisse_cdf", 280000]]);
  expect(totaux(lignes)).toEqual({ recettes: { USD: 0, CDF: 0, cents: 0 }, depenses: { USD: 0, CDF: 0, cents: 0 } });
  expect(soldes(lignes, comptes)).toMatchObject({ caisse_usd: -10000, caisse_cdf: 280000 });
});

test("les deux côtés d'un change annulé s'annulent", () => {
  expect(livre({ mouvements: [change], annulees: new Map([["c1", le("2027-04-02T10:00:00Z")]]) }).lignes).toEqual([]);
});

test("solde à une date, totaux et rubriques", () => {
  const { lignes } = livre({ ecritures: [recette(), depense({ date: "2027-05-01" }), recette({ id: "r3", devise: "CDF", montant: 14000, cents: 500, compte: "mobile_cdf" })] });
  expect(soldes(lignes, comptes, { date: "2027-04-30" }).caisse_usd).toBe(500);
  expect(totaux(lignes)).toEqual({ recettes: { USD: 500, CDF: 14000, cents: 1000 }, depenses: { USD: 200, CDF: 0, cents: 200 } });
  expect(parRubrique(lignes)).toEqual([
    { rubrique: "cotisation", sens: "recette", USD: 500, CDF: 14000, cents: 1000 },
    { rubrique: "loyer", sens: "depense", USD: 200, CDF: 0, cents: 200 },
  ]);
});

test("obstacles à la clôture", () => {
  const base = { annee: 2027, jour: "2028-01-10", exercices: [], anneesAvecLignes: [2027], depensesSansDecision: 0, depensesARegulariser: 0, saisiesEnAttente: 0 };
  expect(obstaclesALaCloture(base)).toEqual([]);
  expect(obstaclesALaCloture({ ...base, jour: "2027-12-31" })[0]).toMatch(/n'est pas terminée/);
  expect(obstaclesALaCloture({ ...base, exercices: [clos(2027)] })[0]).toMatch(/déjà close/);
  expect(obstaclesALaCloture({ ...base, anneesAvecLignes: [2026, 2027] })[0]).toMatch(/2026/);
  expect(obstaclesALaCloture({ ...base, depensesSansDecision: 1, depensesARegulariser: 2, saisiesEnAttente: 3 })).toHaveLength(3);
});
