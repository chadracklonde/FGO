import { COMPTES, deviseDuCompte, type CompteDeTresorerie, type CompteId } from "./comptes";
import { aujourdhui } from "./mois";
import { equivalentCents } from "./montants";
import type { Sens } from "./rubriques";
import type { Devise } from "./types";

/** Entrée ou sortie d'argent. Elle s'ajoute et ne se modifie pas. */
export interface Ecriture {
  id: string;
  type: Sens;
  rubrique: string;
  date: string;
  annee: number;
  montant: number;
  devise: Devise;
  taux: number;
  cents: number;
  compte: CompteId;
  libelle: string;
  saisiPar: string;
  /** Réception par le serveur. Les recettes des cotisations prennent celle de leur versement. */
  creeLe?: number;
  versementId?: string;
  recuId?: string;
  depenseId?: string;
  paieId?: string;
  avanceId?: string;
}

/** Argent qui change de compte : ni recette ni dépense. */
export interface Mouvement {
  id: string;
  type: "virement" | "change";
  de: CompteId;
  vers: CompteId;
  montantDe: number;
  montantVers: number;
  taux: number;
  date: string;
  annee: number;
  libelle: string;
  saisiPar: string;
  creeLe?: number;
}

/** Une année close. Son document n'existe pas tant qu'elle est ouverte. */
export interface Exercice {
  annee: number;
  soldes: Record<CompteId, number>;
  /** Taux du jour de clôture. */
  taux: number;
  par: string;
  parNom: string;
  le: number;
}

export interface LigneDuLivre {
  id: string;
  source: Sens | Mouvement["type"];
  rubrique: string | null;
  compte: CompteId;
  /** Date réelle de l'opération, ou jour de l'annulation. */
  date: string;
  /** Année où la ligne compte. */
  annee: number;
  /** Reçue après la clôture de son année. */
  tardive: boolean;
  annulation: boolean;
  /** Positif quand l'argent entre, dans la devise du compte. */
  montant: number;
  /** Équivalent en cents de dollar, au taux de l'opération. */
  cents: number;
  libelle: string;
}

/** Une opération reçue après la clôture de son année compte dans la première année encore ouverte à ce moment. */
export function exerciceDe(annee: number, creeLe: number | undefined, exercices: Exercice[]): number {
  if (creeLe === undefined) return annee;
  let a = annee;
  while (exercices.some((e) => e.annee === a && creeLe > e.le)) a++;
  return a;
}

const anneeDe = (date: string) => Number(date.slice(0, 4));

/** Met les opérations en lignes signées. `annulees` donne l'instant d'approbation de chaque annulation. */
export function tenirLivre(d: {
  ecritures: Ecriture[];
  mouvements: Mouvement[];
  exercices: Exercice[];
  annulees: Map<string, number>;
  comptes: CompteDeTresorerie[];
}): { lignes: LigneDuLivre[]; avantOuverture: LigneDuLivre[] } {
  const ouverture = new Map(d.comptes.map((c) => [c.id, c.ouvertLe]));
  const lignes: LigneDuLivre[] = [];
  const avantOuverture: LigneDuLivre[] = [];

  const inscrire = (o: { id: string; date: string; creeLe?: number; libelle: string }, source: LigneDuLivre["source"], rubrique: string | null, compte: CompteId, montant: number, cents: number) => {
    const annee = exerciceDe(anneeDe(o.date), o.creeLe, d.exercices);
    const ligne: LigneDuLivre = { id: o.id, source, rubrique, compte, date: o.date, annee, tardive: annee !== anneeDe(o.date), annulation: false, montant, cents, libelle: o.libelle };
    const annuleeLe = d.annulees.get(o.id);
    const close = d.exercices.find((e) => e.annee === annee);
    // Une année close garde l'opération ; l'annulation s'inscrit alors dans l'année ouverte.
    const inverser = annuleeLe !== undefined && close !== undefined && annuleeLe > close.le;
    if (annuleeLe !== undefined && !inverser) return;
    const debut = ouverture.get(compte);
    const liste = debut && o.date < debut ? avantOuverture : lignes;
    liste.push(ligne);
    if (inverser) {
      const jour = aujourdhui(new Date(annuleeLe));
      liste.push({ ...ligne, date: jour, annee: exerciceDe(anneeDe(jour), annuleeLe, d.exercices), tardive: false, annulation: true, montant: -montant, cents: -cents });
    }
  };

  for (const e of d.ecritures) {
    const signe = e.type === "recette" ? 1 : -1;
    inscrire(e, e.type, e.rubrique, e.compte, signe * e.montant, signe * e.cents);
  }
  for (const m of d.mouvements) {
    inscrire(m, m.type, null, m.de, -m.montantDe, -equivalentCents(m.montantDe, deviseDuCompte(m.de), m.taux));
    inscrire(m, m.type, null, m.vers, m.montantVers, equivalentCents(m.montantVers, deviseDuCompte(m.vers), m.taux));
  }
  // Le tri est stable : les deux côtés d'un mouvement restent ensemble.
  const parDate = (a: LigneDuLivre, b: LigneDuLivre) => a.date.localeCompare(b.date);
  return { lignes: lignes.sort(parDate), avantOuverture: avantOuverture.sort(parDate) };
}

/** Solde de chaque compte, à la fin d'une année ou d'un jour si l'un des deux est donné. */
export function soldes(lignes: LigneDuLivre[], comptes: CompteDeTresorerie[], jusqua: { annee?: number; date?: string } = {}): Record<CompteId, number> {
  const retenue = (annee: number, date: string) => (jusqua.annee === undefined || annee <= jusqua.annee) && (jusqua.date === undefined || date <= jusqua.date);
  const s = Object.fromEntries(COMPTES.map((c) => [c, 0])) as Record<CompteId, number>;
  for (const c of comptes) if (!c.ouvertLe || retenue(anneeDe(c.ouvertLe), c.ouvertLe)) s[c.id] += c.ouverture;
  for (const l of lignes) if (retenue(l.annee, l.date)) s[l.compte] += l.montant;
  return s;
}

export interface Totaux {
  USD: number;
  CDF: number;
  cents: number;
}

const zero = (): Totaux => ({ USD: 0, CDF: 0, cents: 0 });
const estSens = (s: LigneDuLivre["source"]): s is Sens => s === "recette" || s === "depense";

function ajouter(t: Totaux, l: LigneDuLivre) {
  const signe = l.source === "depense" ? -1 : 1;
  t[deviseDuCompte(l.compte)] += signe * l.montant;
  t.cents += signe * l.cents;
}

/** Recettes et dépenses en sommes positives. Une annulation d'une année close s'en retranche. */
export function totaux(lignes: LigneDuLivre[]): { recettes: Totaux; depenses: Totaux } {
  const t = { recettes: zero(), depenses: zero() };
  for (const l of lignes) if (estSens(l.source)) ajouter(l.source === "recette" ? t.recettes : t.depenses, l);
  return t;
}

export type TotalDeRubrique = Totaux & { rubrique: string; sens: Sens };

export function parRubrique(lignes: LigneDuLivre[]): TotalDeRubrique[] {
  const t = new Map<string, TotalDeRubrique>();
  for (const l of lignes) {
    if (!estSens(l.source) || l.rubrique === null) continue;
    const cle = `${l.source}/${l.rubrique}`;
    if (!t.has(cle)) t.set(cle, { rubrique: l.rubrique, sens: l.source, ...zero() });
    ajouter(t.get(cle)!, l);
  }
  return [...t.values()];
}

/** Ce qui empêche de clore une année ; liste vide si elle peut l'être. */
export function obstaclesALaCloture(d: {
  annee: number;
  jour: string;
  exercices: Pick<Exercice, "annee">[];
  anneesAvecLignes: number[];
  depensesSansDecision: number;
  depensesARegulariser: number;
  /** Sur cet appareil. Celles des autres appareils ne se voient pas : elles iront dans l'année ouverte. */
  saisiesEnAttente: number;
}): string[] {
  const close = (a: number) => d.exercices.some((e) => e.annee === a);
  const o: string[] = [];
  if (close(d.annee)) return [`L'année ${d.annee} est déjà close.`];
  if (anneeDe(d.jour) <= d.annee) o.push(`L'année ${d.annee} n'est pas terminée.`);
  const ouvertes = [...new Set(d.anneesAvecLignes)].filter((a) => a < d.annee && !close(a)).sort();
  if (ouvertes.length) o.push(`À clore d'abord : ${ouvertes.join(", ")}.`);
  if (d.depensesSansDecision) o.push(`Dépenses payées sans décision : ${d.depensesSansDecision}.`);
  if (d.depensesARegulariser) o.push(`Dépenses à régulariser : ${d.depensesARegulariser}.`);
  if (d.saisiesEnAttente) o.push(`Saisies en attente d'envoi sur cet appareil : ${d.saisiesEnAttente}.`);
  return o;
}
