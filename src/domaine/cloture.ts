import type { AppareilEnregistre } from "./administration";
import { nomDuCompte, type CompteDeTresorerie, type CompteId } from "./comptes";
import { soldes, type Exercice, type LigneDuLivre } from "./livre";
import type { Souche } from "./souches";

/** Argent compté à la main dans une caisse, à la fin d'une journée. Un nouveau comptage remplace le précédent. */
export interface Comptage {
  id: string;
  compte: CompteId;
  date: string;
  montant: number;
  par: string;
  parNom: string;
  le: number;
}

export type SaisieComptage = Pick<Comptage, "compte" | "date"> & { montant: number | null };

export const controlerComptage = (s: SaisieComptage, aujourdhui: string): string[] => [
  ...(s.montant === null || s.montant < 0 ? ["Saisissez la somme comptée."] : []),
  ...(!s.date ? ["La date manque."] : s.date > aujourdhui ? ["La date est dans le futur."] : []),
];

/** Caisses utilisées dont le dernier comptage, fait à la fin de l'année ou après, manque ou ne tombe pas juste. */
export function caissesACompter(d: { annee: number; lignes: LigneDuLivre[]; comptes: CompteDeTresorerie[]; comptages: Comptage[] }): CompteId[] {
  const fin = `${d.annee}-12-31`;
  return (["caisse_usd", "caisse_cdf"] as const).filter((compte) => {
    const c = d.comptes.find((x) => x.id === compte);
    const utilisee = (c?.ouverture && c.ouvertLe && c.ouvertLe <= fin) || d.lignes.some((l) => l.compte === compte && l.date <= fin);
    if (!utilisee) return false;
    const dernier = d.comptages.filter((x) => x.compte === compte && x.date >= fin).sort((a, b) => a.date.localeCompare(b.date) || a.le - b.le).at(-1);
    return !dernier || dernier.montant !== soldes(d.lignes, d.comptes, { date: dernier.date })[compte];
  });
}

/** Souches de l'année ou d'avant qui ne sont pas vérifiées : photo manquante, à vérifier ou en écart. */
export const souchesARegler = (souches: Pick<Souche, "date" | "etat">[], annee: number): number =>
  souches.filter((s) => s.date <= `${annee}-12-31` && s.etat !== "verifie").length;

/**
 * Appareils qui n'ont pas joint le serveur depuis la fin de l'année : ils peuvent garder des saisies.
 * Un appareil perdu se retire dans les paramètres.
 */
export function appareilsNonSynchronises(appareils: AppareilEnregistre[], annee: number): string[] {
  const finDAnnee = Date.parse(`${annee + 1}-01-01T00:00:00+02:00`);
  return appareils.filter((a) => !a.retire && Math.max(a.vu ?? 0, a.creeLe) < finDAnnee).map((a) => `${a.nom ?? "Appareil"} (${a.id})`);
}

/** Points qui bloquent la clôture ; liste vide si l'année peut être close. */
export function obstaclesALaCloture(d: {
  annee: number;
  jour: string;
  exercices: Pick<Exercice, "annee">[];
  anneesAvecLignes: number[];
  depensesSansDecision: number;
  depensesARegulariser: number;
  /** Sur cet appareil. */
  saisiesEnAttente: number;
  souches: number;
  appareils: string[];
  caisses: CompteId[];
}): string[] {
  const close = (a: number) => d.exercices.some((e) => e.annee === a);
  const o: string[] = [];
  if (close(d.annee)) return [`L'année ${d.annee} est déjà close.`];
  if (Number(d.jour.slice(0, 4)) <= d.annee) o.push(`L'année ${d.annee} n'est pas terminée.`);
  const ouvertes = [...new Set(d.anneesAvecLignes)].filter((a) => a < d.annee && !close(a)).sort();
  if (ouvertes.length) o.push(`À clore d'abord : ${ouvertes.join(", ")}.`);
  if (d.souches) o.push(`Souches à régler : ${d.souches}.`);
  if (d.depensesSansDecision) o.push(`Dépenses payées sans décision : ${d.depensesSansDecision}.`);
  if (d.depensesARegulariser) o.push(`Dépenses à régulariser : ${d.depensesARegulariser}.`);
  if (d.saisiesEnAttente) o.push(`Saisies en attente d'envoi sur cet appareil : ${d.saisiesEnAttente}.`);
  if (d.appareils.length) o.push(`Appareils non synchronisés depuis la fin de ${d.annee} : ${d.appareils.join(", ")}.`);
  if (d.caisses.length) o.push(`À compter, ou à recompter après correction de l'écart : ${d.caisses.map(nomDuCompte).join(" ; ")}.`);
  return o;
}
