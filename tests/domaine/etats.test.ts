import { expect, test } from "vitest";
import { lireComptes } from "../../src/domaine/comptes";
import { etatAnnuel, etatsEnTableur, lignesDesEtats, lireReglagesEtats, manquesDesEtats, PROPOSITIONS } from "../../src/domaine/etats";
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

test("les lignes imprimées portent le poste du modèle, ou le nom de la rubrique à défaut, et leurs totaux sont ceux de l'état", () => {
  const ecritures = [e({}), e({ rubrique: "adhesion", cents: 200, montant: 200 }), e({ rubrique: "don", cents: 50, montant: 50 }), e({ type: "depense", rubrique: "loyer", montant: 300, cents: 300 }), e({ annee: 2026, date: "2026-02-01" })];
  const { lignes } = tenirLivre({ comptes: [], exercices: [], mouvements: [], annulees: new Map(), ecritures });
  const rubriques = [{ id: "adhesion", nom: "Adhésions" }, { id: "cotisation", nom: "Cotisations" }, { id: "don", nom: "Dons" }, { id: "loyer", nom: "Loyer" }];
  const l = lignesDesEtats(lignes, 2027, rubriques, lireReglagesEtats({ correspondance: { cotisation: "KA", adhesion: "KA" } }));
  expect(l).toEqual({ recettes: [{ ref: "KA", nom: "Revenus encaissés", cents: 1200 }, { ref: "", nom: "Dons", cents: 50 }], depenses: [{ ref: "", nom: "Loyer", cents: 300 }] });
  const s = calcul({ ecritures })(2027);
  expect(l.recettes.reduce((t, x) => t + x.cents, 0)).toBe(s.recettes.cents);
  expect(etatsEnTableur(s, l)).toContain("Recettes;KA;Revenus encaissés;12");
});

test("les états restent un modèle provisoire tant qu'il manque quelque chose ; rien n'est classé d'avance", () => {
  const r = lireReglagesEtats({});
  expect(r).toMatchObject({ valide: false, signataires: ["Le Comptable", "Le Directeur Exécutif", "Pour le Conseil d'Administration"], correspondance: {} });
  expect(PROPOSITIONS.loyer).toBe("JB");
  expect(manquesDesEtats({ clos: false, verifie: false, sansPoste: ["Dons"], reglages: r })).toEqual(["L'année n'est pas close.", "Rubriques sans poste officiel : Dons.", "Le modèle n'est pas encore validé par un comptable.", "Les états ne sont pas encore vérifiés par le Trésorier général."]);
  expect(manquesDesEtats({ clos: true, verifie: true, sansPoste: [], reglages: { ...r, valide: true } })).toEqual([]);
  expect(lireReglagesEtats({ titres: { recettes: "X" } }).titres).toEqual({ recettes: "X", tresorerie: "Situation de trésorerie" });
  expect(lireReglagesEtats({ postes: { KA: "Revenus" } }).postes).toMatchObject({ KA: "Revenus", JB: "Dépenses sur loyers" });
});

test("sans aucun taux connu, l'état s'affiche : les dollars comptent, les francs attendent un taux", () => {
  const e = etatAnnuel({ annee: 2026, lignes: [], comptes: [], exercices: [], correspondance: {}, tauxCloture: null });
  expect(e.tresorerie).toHaveLength(6);
});
