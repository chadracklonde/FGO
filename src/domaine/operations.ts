import type { AuNomDe } from "./assistance";
import { deviseDuCompte, type CompteId } from "./comptes";
import { controlerCompte, controlerSomme, type DecisionDepense, type SommeSaisie } from "./depenses";
import type { Ecriture } from "./livre";
import { RUBRIQUES_RESERVEES } from "./rubriques";

export interface SaisieRecette extends SommeSaisie {
  rubrique: string;
  libelle: string;
  compte: CompteId;
  /** Avance remboursée en espèces par l'agent. */
  avanceId?: string;
}

export function controlerRecette(s: SaisieRecette, aujourdhui: string): string[] {
  const motifs: string[] = [];
  if (!s.rubrique || RUBRIQUES_RESERVEES.includes(s.rubrique)) motifs.push("Choisissez une rubrique de recette.");
  if (!s.libelle.trim()) motifs.push("Indiquez l'origine de la somme.");
  return [...motifs, ...controlerCompte(s.compte, s.devise), ...controlerSomme(s, aujourdhui)];
}

export interface SaisieMouvement {
  de: CompteId;
  vers: CompteId;
  montantDe: number | null;
  /** Pour un virement : la même somme. Pour un change : la somme reçue. */
  montantVers: number | null;
  /** Pour un virement : le taux du jour. Pour un change, il se calcule. */
  taux: number;
  date: string;
  libelle: string;
}

export const estUnChange = (m: Pick<SaisieMouvement, "de" | "vers">): boolean => deviseDuCompte(m.de) !== deviseDuCompte(m.vers);

/** Francs reçus ou donnés pour un dollar. */
export const tauxDuChange = (cents: number, francs: number): number => (francs * 100) / cents;

export function controlerMouvement(m: SaisieMouvement, aujourdhui: string): string[] {
  const motifs: string[] = [];
  if (m.de === m.vers) motifs.push("Choisissez deux comptes différents.");
  if (!m.montantDe || !m.montantVers || m.montantDe < 0 || m.montantVers < 0) motifs.push("Saisissez les sommes.");
  else if (!estUnChange(m) && m.montantDe !== m.montantVers) motifs.push("Un virement garde la même somme. Saisissez les frais en dépense.");
  if (!estUnChange(m) && !(m.taux > 0)) motifs.push("Saisissez le taux.");
  if (!m.date) motifs.push("La date manque.");
  else if (m.date > aujourdhui) motifs.push("La date est dans le futur.");
  return motifs;
}

/** Ce qu'une annulation vise. Une recette de cotisation s'annule par son reçu. */
export type Cible = "ecritures" | "mouvements" | "depenses" | "dons";

export interface DemandeFinance extends AuNomDe {
  id: string;
  cible: Cible;
  motif: string;
  demandeePar: string;
  demandeeParNom: string;
  le: number;
  rang: number;
}

export interface DecisionFinance extends AuNomDe, Pick<DecisionDepense, "id" | "approuve" | "par" | "le"> {
  rang: number;
  absenceDirecteur: boolean;
}

/** L'opération compte tant que son annulation n'est pas approuvée. */
export function etatDemande(demande: Pick<DemandeFinance, "rang"> | undefined, decision: Pick<DecisionFinance, "rang" | "approuve"> | undefined): "demande" | "refus" | "annule" | null {
  if (!demande) return null;
  if (!decision || decision.rang !== demande.rang) return "demande";
  return decision.approuve ? "annule" : "refus";
}

/** Instant d'annulation de chaque opération : reçus du premier lot et opérations des finances. */
export function datesDAnnulation(
  ecritures: Pick<Ecriture, "id" | "recuId">[],
  approbations: { recuId: string; le: number }[],
  decisions: Pick<DecisionFinance, "id" | "approuve" | "le">[],
): Map<string, number> {
  const recus = new Map(approbations.map((a) => [a.recuId, a.le]));
  const dates = new Map<string, number>();
  for (const e of ecritures) if (e.recuId && recus.has(e.recuId)) dates.set(e.id, recus.get(e.recuId)!);
  // Une dépense et son paiement ont le même identifiant.
  // Une cotisation ne s'annule que par son reçu, même si une autre opération porte son identifiant.
  const cotisations = new Set(ecritures.filter((e) => e.recuId).map((e) => e.id));
  for (const d of decisions) if (d.approuve && !cotisations.has(d.id)) dates.set(d.id, d.le);
  return dates;
}

/** Les recettes des cotisations ne portent pas leur instant d'enregistrement : il vient du versement. */
export function avecInstants(ecritures: Ecriture[], versements: { id: string; creeLe?: number }[]): Ecriture[] {
  const instants = new Map(versements.map((v) => [v.id, v.creeLe]));
  return ecritures.map((e) => (e.versementId ? { ...e, creeLe: instants.get(e.versementId) } : e));
}
