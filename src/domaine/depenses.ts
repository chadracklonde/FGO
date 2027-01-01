import type { AuNomDe } from "./assistance";
import type { Avis, DecisionDuCircuit } from "./circuit";
import { deviseDuCompte, type CompteId } from "./comptes";
import { equivalentCents } from "./montants";
import { RUBRIQUES_RESERVEES } from "./rubriques";
import type { Devise } from "./types";

/** Demande de dépense. Le paiement est une écriture au même identifiant. */
export interface Depense extends AuNomDe {
  id: string;
  numero: string;
  rubrique: string;
  libelle: string;
  beneficiaire: string;
  date: string;
  montant: number;
  devise: Devise;
  taux: number;
  cents: number;
  projetId?: string;
  /** Aide à un bénéficiaire : elle porte le même identifiant. */
  aide?: boolean;
  /** Ancienne dépense payée d'avance sur un bon signé. Il ne s'en crée plus. */
  bon?: boolean;
  saisiPar: string;
  saisiParNom: string;
  creeLe?: number;
}

export type AvisDepense = Avis;
export type DecisionDepense = DecisionDuCircuit;

export type EtatDepense = "a_approuver" | "au_president" | "approuvee" | "rejetee" | "payee" | "a_regulariser" | "annulee";

export const ETATS_DEPENSE: Record<EtatDepense, string> = {
  a_approuver: "Chez le Directeur exécutif",
  au_president: "Chez le Président",
  approuvee: "Approuvée, à payer",
  rejetee: "Rejetée",
  payee: "Payée",
  a_regulariser: "Payée sans approbation, à régulariser",
  annulee: "Annulée",
};

export function etatDepense(d: Pick<Depense, "bon">, avis: unknown, decision: Pick<DecisionDepense, "approuve"> | undefined, payee: boolean, annulee: boolean): EtatDepense {
  if (annulee) return "annulee";
  if (payee || d.bon) return decision?.approuve ? "payee" : "a_regulariser";
  if (!decision) return avis ? "au_president" : "a_approuver";
  return decision.approuve ? "approuvee" : "rejetee";
}

/** Somme, taux et date d'une opération, tels qu'ils sont saisis. */
export interface SommeSaisie {
  montant: number | null;
  devise: Devise;
  taux: number;
  tauxConfirme: boolean;
  date: string;
}

const tauxValable = (taux: number) => Number.isFinite(taux) && taux > 0;

export function controlerTauxEtDate(s: Pick<SommeSaisie, "taux" | "tauxConfirme" | "date">, aujourdhui: string): string[] {
  const motifs: string[] = [];
  if (!tauxValable(s.taux)) motifs.push("Saisissez le taux.");
  else if (!s.tauxConfirme) motifs.push("Cochez « Je confirme ce taux ».");
  if (!s.date) motifs.push("La date manque.");
  else if (s.date > aujourdhui) motifs.push("La date est dans le futur.");
  return motifs;
}

export function controlerSomme(s: SommeSaisie, aujourdhui: string): string[] {
  const motifs: string[] = [];
  if (!s.montant || s.montant < 0) motifs.push("Saisissez la somme.");
  else if (tauxValable(s.taux) && equivalentCents(s.montant, s.devise, s.taux) === 0) motifs.push("La somme est trop petite.");
  return [...motifs, ...controlerTauxEtDate(s, aujourdhui)];
}

export const controlerCompte = (compte: CompteId, devise: Devise): string[] =>
  deviseDuCompte(compte) === devise ? [] : [`Choisissez un compte en ${devise === "USD" ? "dollars" : "francs"}.`];

export interface SaisieDepense extends SommeSaisie {
  rubrique: string;
  libelle: string;
  beneficiaire: string;
  projetId?: string;
}

/** `interne` : avance saisie depuis la fiche d'un agent, seule à porter une rubrique réservée. */
export function controlerDepense(s: SaisieDepense, aujourdhui: string, interne = false): string[] {
  const motifs: string[] = [];
  if (!s.rubrique || (!interne && RUBRIQUES_RESERVEES.includes(s.rubrique))) motifs.push("Choisissez une rubrique de dépense.");
  if (!s.libelle.trim()) motifs.push("Indiquez l'objet de la dépense.");
  motifs.push(...controlerSomme(s, aujourdhui));
  return motifs;
}

export interface SaisiePaiement extends Pick<SommeSaisie, "taux" | "tauxConfirme" | "date"> {
  compte: CompteId;
}

/** Le montant et la devise sont ceux de la dépense approuvée. */
export function controlerPaiement(s: SaisiePaiement, d: Pick<Depense, "devise">, etat: EtatDepense, aujourdhui: string): string[] {
  if (etat !== "approuvee") return [`Cette dépense ne peut pas être payée : ${ETATS_DEPENSE[etat].toLowerCase()}.`];
  return [...controlerCompte(s.compte, d.devise), ...controlerTauxEtDate(s, aujourdhui)];
}

/** Alerte seulement : un autre appareil a pu enregistrer une entrée qui n'est pas encore arrivée. */
export const decouvert = (solde: number, montant: number): boolean => montant > solde;
