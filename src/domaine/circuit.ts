import type { AuNomDe } from "./assistance";
import { ecartDeTaux, equivalentCents } from "./montants";
import type { Utilisateur } from "./roles";
import type { Devise } from "./types";
import { dernierTaux } from "./versement";

/** Limite au-dessus de laquelle le Président approuve, en cents de dollar. Une somme en francs s'y compare au taux du jour. */
export interface Seuils {
  usd: number;
}

export const SEUILS_DE_DEPART: Seuils = { usd: 30000 };
export const lireSeuils = (d: Record<string, unknown>): Seuils => ({ usd: typeof d.usd === "number" ? d.usd : SEUILS_DE_DEPART.usd });

export const controlerSeuils = (s: { usd: number | null }): string[] => (s.usd && s.usd > 0 ? [] : ["Saisissez une somme en dollars."]);

/** Le seuil exact reste au Directeur exécutif. */
export const auDessus = (cents: number, s: Seuils): boolean => cents > s.usd;

/** Équivalent de plusieurs sommes, en cents de dollar. Null si des francs attendent leur taux. */
export function totalEnCents(sommes: { montant: number; devise: Devise }[], taux: number | null): number | null {
  if (!(taux && taux > 0) && sommes.some((x) => x.devise === "CDF" && x.montant > 0)) return null;
  return sommes.reduce((t, x) => t + (x.devise === "USD" ? x.montant : x.montant ? equivalentCents(x.montant, "CDF", taux!) : 0), 0);
}

/** Dernier taux saisi avant la demande, si le sien s'en écarte de plus de 10 %. */
export function tauxEcarte(d: { taux: number | null; creeLe?: number | null }, operations: { taux: number; creeLe?: number | null }[]): number | null {
  const avant = dernierTaux(operations.filter((o) => !d.creeLe || (o.creeLe ?? 0) < d.creeLe));
  return d.taux && ecartDeTaux(d.taux, avant) ? avant : null;
}

/** À quel titre la personne agit : pour elle-même, en l'absence du Directeur exécutif, ou par délégation du Président. */
export type Qualite = "directeur" | "absence" | "president" | "delegation";

interface Acte extends AuNomDe {
  id: string;
  motif: string;
  qualite?: Qualite;
  par: string;
  parNom: string;
  le: number;
}
/** Avis du Directeur exécutif avant la décision du Président. */
export interface Avis extends Acte {
  favorable: boolean;
}
export interface DecisionDuCircuit extends Acte {
  approuve: boolean;
  delegation?: string;
}

export type Prerogative = "depenses" | "budgets" | "decisions";
export const PREROGATIVES: Record<Prerogative, string> = {
  depenses: "Approuver les dépenses au-dessus du seuil",
  budgets: "Approuver le budget annuel",
  decisions: "Valider les décisions stratégiques",
};

export interface Delegation {
  id: string;
  /** Personne qui reçoit la délégation. */
  pour: string;
  pourNom: string;
  prerogatives: Prerogative[];
  /** Plafond par dépense, en cents de dollar. Facultatif. */
  plafondCents: number | null;
  de: string;
  a: string;
  motif: string;
  par: string;
  parNom: string;
  /** Président qui délègue. */
  president: string;
  assistance?: string;
  le: number;
  retireeLe: number | null;
}

export type EtatDelegation = "a_venir" | "en_cours" | "echue" | "retiree";
export const ETATS_DELEGATION: Record<EtatDelegation, string> = { a_venir: "À venir", en_cours: "En cours", echue: "Échue", retiree: "Retirée" };
export const etatDelegation = (d: Pick<Delegation, "de" | "a" | "retireeLe">, jour: string): EtatDelegation =>
  d.retireeLe !== null ? "retiree" : jour < d.de ? "a_venir" : jour > d.a ? "echue" : "en_cours";

export const delegationPour = (delegations: Delegation[], uid: string, prerogative: Prerogative, cents: number, jour: string): Delegation | undefined =>
  delegations.find((d) => d.pour === uid && d.prerogatives.includes(prerogative) && etatDelegation(d, jour) === "en_cours" && (d.plafondCents === null || cents <= d.plafondCents));

export type SaisieDelegation = Pick<Delegation, "prerogatives" | "plafondCents" | "de" | "a" | "motif"> & { pour: string; confirme: boolean };
export const controlerDelegation = (s: SaisieDelegation, jour: string): string[] => [
  ...(s.pour ? [] : ["Aucun secrétaire général n'a de compte actif."]),
  ...(s.prerogatives.length ? [] : ["Cochez au moins une prérogative."]),
  ...(!s.de || !s.a ? ["Les dates manquent."] : s.de > s.a ? ["La fin est avant le début."] : s.a < jour ? ["La période est déjà passée."] : []),
  ...(s.plafondCents !== null && s.plafondCents <= 0 ? ["Le plafond doit être plus grand que zéro."] : []),
  ...(s.motif.trim() ? [] : ["Écrivez le motif."]),
  ...(s.confirme ? [] : ["Cochez « Je délègue expressément ces prérogatives »."]),
];

/** Où en est la demande. */
export type Etape = "directeur" | "president" | "approuvee" | "rejetee";
export const etapeDuCircuit = (avis: unknown, decision: { approuve: boolean } | undefined): Etape =>
  decision ? (decision.approuve ? "approuvee" : "rejetee") : avis ? "president" : "directeur";

/** Ce que cette personne peut faire de la demande, et à quel titre. */
export interface ActionPermise {
  /** « avis » : le Directeur exécutif transmet au Président. « decision » : approuver ou rejeter. */
  action: "avis" | "decision";
  qualite: Qualite;
  delegation?: string;
  /** Dans le seuil, le Directeur exécutif peut préférer transmettre au Président. */
  peutTransmettre: boolean;
}

/** `auteurs` : qui a saisi, et au nom de qui. Nul ne décide de sa saisie ni après son propre avis. */
export function actionPermise(
  x: Utilisateur,
  d: { haut: boolean; avis: Pick<Avis, "par" | "pour"> | undefined; decision: { approuve: boolean } | undefined; auteurs: (string | undefined)[]; delegations: Delegation[]; cents: number; jour: string },
): ActionPermise | null {
  if (!x.actif || d.decision || d.auteurs.includes(x.uid)) return null;
  if (!d.avis) {
    const qualite = x.role === "directeur" ? "directeur" : x.role === "secretaire_general" ? "absence" : null;
    return qualite && { action: d.haut ? "avis" : "decision", qualite, peutTransmettre: !d.haut };
  }
  if ((d.avis.pour ?? d.avis.par) === x.uid) return null;
  const q = qualiteDePresidence(x, "depenses", d.cents, d.delegations, d.jour);
  return q && { action: "decision", ...q, peutTransmettre: false };
}

/** Président, ou secrétaire général avec une délégation en cours. */
export function qualiteDePresidence(x: Utilisateur, prerogative: Prerogative, cents: number, delegations: Delegation[], jour: string): { qualite: Qualite; delegation?: string } | null {
  if (x.actif && x.role === "president") return { qualite: "president" };
  const g = x.actif && x.role === "secretaire_general" ? delegationPour(delegations, x.uid, prerogative, cents, jour) : undefined;
  return g ? { qualite: "delegation", delegation: g.id } : null;
}

const TITRES: Record<Qualite, string> = {
  directeur: "Directeur exécutif",
  absence: "Secrétaire général, en l'absence du Directeur exécutif",
  president: "Président du conseil d'administration",
  delegation: "Secrétaire général, par délégation du Président",
};
export const titreDuCircuit = (a: Pick<Acte, "qualite" | "parNom">): string => (a.qualite ? `${a.parNom}, ${TITRES[a.qualite]}` : a.parNom);

export const controlerMotif = (oui: boolean, motif: string): string[] => (oui || motif.trim() ? [] : ["Écrivez le motif."]);
