import type { AuNomDe } from "./assistance";
import { COMPTES, deviseDuCompte, estSpecial, lieuDuCompte, nomDuCompte, nomDuLieu, type CompteDeTresorerie, type CompteId } from "./comptes";
import { equivalentCents, formatMontant, formatUsd } from "./montants";
import { enTableurCsv } from "./tableur";
import type { Devise } from "./types";
import type { Caisse } from "./versement";

/** Compte ouvert en plus des six, par exemple à la demande d'un bailleur. Son type et sa devise se lisent dans son identifiant. */
export interface CompteSpecial extends AuNomDe {
  id: CompteId;
  nom: string;
  /** Nom simplifié : deux comptes n'ont jamais le même. */
  cle: string;
  /** Le compte ne paie alors que les dépenses de ce projet. */
  projetId: string | null;
  fermeLe: number | null;
  par: string;
  parNom: string;
  le: number;
}

/** Virement entre un compte général et un compte spécial : alimentation, ou reversement du reste. L'argent ne bouge qu'à l'approbation. */
export interface Virement extends AuNomDe {
  id: string;
  de: CompteId;
  vers: CompteId;
  montant: number;
  taux: number;
  /** Reversement seulement : pourquoi, et l'accord du bailleur si le compte est lié à un projet. */
  motif?: string;
  accord?: string;
  piece?: boolean;
  projetId?: string | null;
  par: string;
  parNom: string;
  le: number;
}
export const estReversement = (v: Pick<Virement, "de">): boolean => estSpecial(v.de);

type Decisions = { id: string; approuve: boolean }[];

/** Même calcul dans les règles d'accès. */
export const cleDuNom = (nom: string): string => nom.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
const RESERVEES = COMPTES.map((c) => cleDuNom(nomDuCompte(c)));

export type EtatDuCompte = "attente" | "ouvert" | "ferme" | "rejete";
export const ETATS_DU_COMPTE: Record<EtatDuCompte, string> = { attente: "En attente", ouvert: "Ouvert", ferme: "Fermé", rejete: "Rejeté" };

export function etatDuCompte(c: Pick<CompteSpecial, "id" | "fermeLe">, decisions: Decisions): EtatDuCompte {
  const d = decisions.find((x) => x.id === c.id);
  return !d ? "attente" : !d.approuve ? "rejete" : c.fermeLe !== null ? "ferme" : "ouvert";
}

/** `id` : compte qu'on renomme. Le nom d'un compte rejeté redevient libre. */
export function controlerNom(nom: string, comptes: CompteSpecial[], decisions: Decisions, id?: string): string[] {
  if (!nom.trim()) return ["Indiquez un nom."];
  const cle = cleDuNom(nom);
  const pris = RESERVEES.includes(cle) || comptes.some((c) => c.id !== id && c.cle === cle && etatDuCompte(c, decisions) !== "rejete");
  return pris ? ["Ce nom est déjà pris."] : [];
}

export const virementsEnAttente = (virements: Virement[], decisions: Decisions): Virement[] => virements.filter((v) => !decisions.some((d) => d.id === v.id));

/** Somme qui attend une décision, par compte d'origine : elle ne paie plus rien d'autre. */
export function sommesBloquees(virements: Virement[], decisions: Decisions): Map<CompteId, number> {
  const s = new Map<CompteId, number>();
  for (const v of virementsEnAttente(virements, decisions)) s.set(v.de, (s.get(v.de) ?? 0) + v.montant);
  return s;
}

/** Comptes qui peuvent payer : les comptes généraux utilisés, et les comptes spéciaux ouverts, sans projet ou de ce projet. */
export const comptesDePaiement = (comptes: CompteDeTresorerie[], speciaux: CompteSpecial[], devise: Devise, projetId?: string): CompteId[] =>
  comptes
    .filter((c) => c.actif && deviseDuCompte(c.id) === devise)
    .filter((c) => { const s = speciaux.find((x) => x.id === c.id); return !s?.projetId || s.projetId === projetId; })
    .map((c) => c.id);

export function controlerVirement(v: { de: string; vers: string; montant: number | null }, disponible: number): string[] {
  const motifs: string[] = [];
  if (!v.vers) motifs.push("Choisissez le compte spécial.");
  if (!v.de) motifs.push("Choisissez le compte d'origine.");
  if (!v.montant || v.montant < 0) motifs.push("Indiquez le montant.");
  else if (v.de && v.montant > disponible) motifs.push("Solde insuffisant sur le compte d'origine.");
  return motifs;
}

/** Reste d'un compte spécial rendu à un compte général. `projetId` : le compte est lié à un projet. */
export function controlerReversement(v: { de: string; vers: string; montant: number | null; motif: string; accord: string; piece: boolean; projetId: string | null }, disponible: number): string[] {
  const motifs: string[] = [];
  if (!v.de) motifs.push("Choisissez le compte spécial.");
  if (!v.vers) motifs.push("Choisissez le compte général.");
  if (!v.montant || v.montant < 0) motifs.push("Indiquez le montant.");
  else if (v.de && v.montant > disponible) motifs.push("Solde insuffisant sur le compte spécial.");
  if (!v.motif.trim()) motifs.push("Indiquez le motif.");
  if (v.projetId && !v.accord.trim() && !v.piece) motifs.push("Joignez l'accord du bailleur, ou indiquez sa référence.");
  return motifs;
}

/** Ce qui empêche de fermer un compte ; liste vide s'il peut l'être. `annulations` : demandes en attente sur ses opérations. */
export const obstaclesALaFermeture = (d: { solde: number; virements: number; annulations: number }): string[] => [
  ...(d.solde ? ["Le solde n'est pas à zéro."] : []),
  ...(d.virements ? ["Un virement attend une décision."] : []),
  ...(d.annulations ? ["Une annulation attend une décision."] : []),
];

interface ParDevise {
  USD: number;
  CDF: number;
}
export interface SituationGenerale {
  lieux: ({ lieu: Caisse; nom: string } & ParDevise)[];
  total: ParDevise;
  reserve: ParDevise;
  /** Alimentations en attente, sur les comptes généraux. */
  bloque: ParDevise;
  /** Reversements en attente : cette somme est déjà dans la part réservée. */
  aReverser: ParDevise;
  disponible: ParDevise;
  /** Dernier taux saisi, avec son jour. */
  taux: { taux: number; date: string } | null;
  /** En cents de dollar. Null si des francs attendent un premier taux. */
  totalCents: number | null;
  disponibleCents: number | null;
}

/** Tout l'argent, par type de compte et par devise. Rien n'est saisi deux fois : ce sont les soldes des comptes. */
export function situationGenerale(soldes: Record<CompteId, number>, bloquees: Map<CompteId, number>, taux: SituationGenerale["taux"]): SituationGenerale {
  const comptes = Object.entries(soldes) as [CompteId, number][];
  const parDevise = (f: (c: CompteId, solde: number) => number): ParDevise => {
    const de = (devise: Devise) => comptes.filter(([c]) => deviseDuCompte(c) === devise).reduce((t, [c, solde]) => t + f(c, solde), 0);
    return { USD: de("USD"), CDF: de("CDF") };
  };
  const total = parDevise((_, solde) => solde);
  const reserve = parDevise((c, solde) => (estSpecial(c) ? solde : 0));
  const bloque = parDevise((c) => (estSpecial(c) ? 0 : bloquees.get(c) ?? 0));
  const aReverser = parDevise((c) => (estSpecial(c) ? bloquees.get(c) ?? 0 : 0));
  const disponible = { USD: total.USD - reserve.USD - bloque.USD, CDF: total.CDF - reserve.CDF - bloque.CDF };
  const enCents = (x: ParDevise) => (!x.CDF ? x.USD : taux ? x.USD + Math.sign(x.CDF) * equivalentCents(Math.abs(x.CDF), "CDF", taux.taux) : null);
  return {
    lieux: (["caisse", "banque", "mobile"] as const).map((lieu) => ({ lieu, nom: nomDuLieu(lieu), ...parDevise((c, solde) => (lieuDuCompte(c) === lieu ? solde : 0)) })),
    total, reserve, bloque, aReverser, disponible, taux, totalCents: enCents(total), disponibleCents: enCents(disponible),
  };
}

export const lignesDeSituation = (s: SituationGenerale): [nom: string, somme: ParDevise][] => [
  ...s.lieux.map((l): [string, ParDevise] => [l.nom, l]),
  ["Total", s.total],
  ["dont comptes spéciaux (réservé)", s.reserve],
  ...(s.aReverser.USD || s.aReverser.CDF ? [["dont reversements en attente (bloqué, compris dans le réservé)", s.aReverser] as [string, ParDevise]] : []),
  ["dont virements en attente (bloqué)", s.bloque],
  ["Disponible, hors réservé et bloqué", s.disponible],
];
export const equivalentEstime = (cents: number | null): string => (cents === null ? "Aucun taux saisi" : formatUsd(cents));

export function situationEnTableur(s: SituationGenerale, comptes: { nom: string; id: CompteId; solde: number }[]): string {
  const unites = (x: ParDevise) => [x.USD / 100, x.CDF];
  return enTableurCsv(["Partie", "Libellé", "USD", "CDF"], [
    ...lignesDeSituation(s).map(([nom, x]) => ["Situation générale", nom, ...unites(x)]),
    ["Estimation", "Équivalent total en USD", s.totalCents === null ? "" : s.totalCents / 100, ""],
    ["Estimation", "Équivalent disponible en USD", s.disponibleCents === null ? "" : s.disponibleCents / 100, ""],
    ["Estimation", s.taux ? `Taux du ${s.taux.date.split("-").reverse().join("/")}` : "Taux", "", s.taux?.taux ?? ""],
    ...comptes.map((c) => ["Comptes", c.nom, ...(deviseDuCompte(c.id) === "USD" ? [c.solde / 100, ""] : ["", c.solde])]),
  ]);
}

export const texteDuVirement = (v: Pick<Virement, "de" | "vers" | "montant">): string => `${formatMontant(v.montant, deviseDuCompte(v.de))}, ${nomDuCompte(v.de)} vers ${nomDuCompte(v.vers)}`;
