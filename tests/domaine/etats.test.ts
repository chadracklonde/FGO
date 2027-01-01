import { expect, test } from "vitest";
import { lireComptes } from "../../src/domaine/comptes";
import { etatAnnuel } from "../../src/domaine/etats";
import { tenirLivre, type Ecriture, type Exercice, type Mouvement } from "../../src/domaine/livre";

const e = (o: Partial<Ecriture>): Ecriture => ({
  id: Math.random().toString(), type: "recette", rubrique: "cotisation", date: "2027-03-01", annee: 2027, montant: 1000, devise: "USD", taux: 2800, cents: 1000, compte: "caisse_usd", libelle: "", saisiPar: "u", creeLe: 1, ...o,
});
const change: Mouvement = { id: "c", type: "change", de: "caisse_usd", vers: "caisse_cdf", montantDe: 500, montantVers: 14000, taux: 2800, date: "2027-04-01", annee: 2027, libelle: "", saisiPar: "u", creeLe: 1 };

const calcul = (o: { exercices?: Exercice[]; ecritures?: Ecriture[] } = {}) => {
  const comptes = lireComptes([{ id: "caisse_usd", ouverture: 2000, ouvertLe: "2027-01-01" }, { id: "caisse_cdf", ouverture: 28000, ouvertLe: "2027-01-01", taux: 2800 }]);
  const exercices = o.exercices ?? [];
  const { lignes } = tenirLivre({ comptes, exercices, mouvements: [change], annulees: new Map(), ecritures: o.ecritures ?? [e({}), e({ type: "depense", rubrique: "loyer", montant: 300, cents: 300 }), e({ devise: "CDF", compte: "caisse_cdf", montant: 2800, cents: 100, rubrique: "don" })] });
  return (annee: number) => etatAnnuel({ annee, lignes, comptes, exercices, correspondance: { cotisation: "R1", loyer: "D1" }, tauxCloture: 2000 });
};

test("trésorerie : ouverture, entrées, sorties, mouvements internes et clôture de chaque compte", () => {
  const { tresorerie } = calcul()(2027);
  expect(tresorerie.find((t) => t.compte === "caisse_usd")).toEqual({ compte: "caisse_usd", ouverture: 2000, entrees: 1000, sorties: 300, internes: -500, cloture: 2200 });
  expect(tresorerie.find((t) => t.compte === "caisse_cdf")).toEqual({ compte: "caisse_cdf", ouverture: 28000, entrees: 2800, sorties: 0, internes: 14000, cloture: 44800 });
  for (const t of tresorerie) expect(t.ouverture + t.entrees - t.sorties + t.internes).toBe(t.cloture);
});

test("résultat et écart de change expliquent la variation en équivalent", () => {
  const s = calcul()(2027);
  // Ouverture : 20 $ et 28 000 CDF à 2 800. Clôture : 22 $ et 44 800 CDF à 2 000.
  expect(s).toMatchObject({ ouvertureCents: 3000, resultatCents: 800, clotureCents: 4440, ecartDeChangeCents: 640 });
});

test("les rubriques sans poste officiel sont listées, les autres regroupées", () => {
  const s = calcul()(2027);
  expect(s.postes).toEqual([
    { poste: "R1", sens: "recette", USD: 1000, CDF: 0, cents: 1000 },
    { poste: "D1", sens: "depense", USD: 300, CDF: 0, cents: 300 },
  ]);
  expect(s.sansPoste).toEqual(["don"]);
});

test("l'année suivante s'ouvre sur les soldes de clôture", () => {
  const exercices: Exercice[] = [{ annee: 2027, soldes: {} as never, taux: 2000, par: "a", parNom: "A", le: 10 }];
  const suivante = calcul({ exercices })(2028);
  expect(suivante.tresorerie.find((t) => t.compte === "caisse_cdf")).toMatchObject({ ouverture: 44800, cloture: 44800 });
  expect(suivante).toMatchObject({ ouvertureCents: 4440, resultatCents: 0, ecartDeChangeCents: 0 });
});
