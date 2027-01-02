import type { AppareilEnregistre } from "./administration";
import { COMPTES, estSpecial, nomDuCompte, type CompteDeTresorerie, type CompteId } from "./comptes";
import { soldes, type Exercice, type LigneDuLivre } from "./livre";
import type { Souche } from "./souches";

/** Rapprochement : argent compté en caisse, ou solde relevé à la banque ou chez l'opérateur, à la fin d'une journée. Un nouveau remplace le précédent. */
export interface Comptage {
  id: string;
  compte: CompteId;
  date: string;
  montant: number;
  /** Cause de l'écart avec les écritures. */
  explication?: string;
  /** Écritures absentes du relevé, encore à rapprocher. */
  nonPointees?: string[];
  par: string;
  parNom: string;
  le: number;
}

export type SaisieComptage = Pick<Comptage, "compte" | "date"> & { montant: number | null; explication: string; nonPointees: string[]; piece: string | null };

/** Solde que doit montrer la caisse ou le relevé : celui du livre, sans les écritures qui n'y sont pas encore. */
export const soldeAttendu = (compte: CompteId, date: string, nonPointees: string[], lignes: LigneDuLivre[], comptes: CompteDeTresorerie[]): number =>
  soldes(lignes, comptes, { date })[compte] - lignes.filter((l) => l.compte === compte && l.date <= date && nonPointees.includes(l.id)).reduce((t, l) => t + l.montant, 0);

export const ecartDuComptage = (c: Comptage, lignes: LigneDuLivre[], comptes: CompteDeTresorerie[]): number =>
  c.montant - soldeAttendu(c.compte, c.date, c.nonPointees ?? [], lignes, comptes);

/** `solde` : celui qui est attendu à cette date. */
export const controlerComptage = (s: SaisieComptage, aujourdhui: string, solde: number): string[] => [
  ...(s.montant === null || s.montant < 0 ? ["Saisissez la somme comptée ou relevée."] : []),
  ...(s.montant !== null && s.montant !== solde && !s.explication.trim() ? ["Expliquez l'écart."] : []),
  ...(!s.date ? ["La date manque."] : s.date > aujourdhui ? ["La date est dans le futur."] : []),
  ...(s.piece ? [] : ["Photographiez la pièce : comptage signé, ou relevé."]),
];

/** Comptes utilisés dont le dernier rapprochement, fait à la fin de l'année ou après, manque ou ne tombe pas juste. */
export function comptesARapprocher(d: { annee: number; lignes: LigneDuLivre[]; comptes: CompteDeTresorerie[]; comptages: Comptage[] }): CompteId[] {
  const fin = `${d.annee}-12-31`;
  return [...new Set([...COMPTES, ...d.comptes.map((c) => c.id)])].filter((compte) => {
    const c = d.comptes.find((x) => x.id === compte);
    // Un compte spécial fermé à zéro n'a plus de relevé.
    if (c && !c.actif && estSpecial(compte) && soldes(d.lignes, d.comptes)[compte] === 0) return false;
    const utilisee = (c?.ouverture && c.ouvertLe && c.ouvertLe <= fin) || d.lignes.some((l) => l.compte === compte && l.date <= fin);
    if (!utilisee) return false;
    const dernier = d.comptages.filter((x) => x.compte === compte && x.date >= fin).sort((a, b) => a.date.localeCompare(b.date) || a.le - b.le).at(-1);
    return !dernier || ecartDuComptage(dernier, d.lignes, d.comptes) !== 0;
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

/** Année à clore : la plus ancienne encore ouverte, sinon la dernière terminée. Jamais une année d'avant la mise en service, sauf si elle a des écritures. */
export function anneeAClore(annees: number[], close: (a: number) => boolean, courante: number, miseEnService: string): number {
  const ouverte = [...annees].sort((a, b) => a - b).find((a) => a < courante && !close(a));
  if (ouverte) return ouverte;
  return close(courante - 1) || (miseEnService && courante - 1 < Number(miseEnService.slice(0, 4))) ? courante : courante - 1;
}

/** Points qui bloquent la clôture ; liste vide si l'année peut être close. */
export function obstaclesALaCloture(d: {
  annee: number;
  jour: string;
  exercices: Pick<Exercice, "annee">[];
  anneesAvecLignes: number[];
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
  if (d.depensesARegulariser) o.push(`Dépenses à régulariser : ${d.depensesARegulariser}.`);
  if (d.saisiesEnAttente) o.push(`Saisies en attente d'envoi sur cet appareil : ${d.saisiesEnAttente}.`);
  if (d.appareils.length) o.push(`Appareils non synchronisés depuis la fin de ${d.annee} : ${d.appareils.join(", ")}.`);
  if (d.caisses.length) o.push(`À rapprocher, ou à refaire après correction de l'écart : ${d.caisses.map(nomDuCompte).join(" ; ")}.`);
  return o;
}
