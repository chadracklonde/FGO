import type { AuNomDe } from "./assistance";
import { equivalentCents, toleranceCents } from "./montants";
import { ordreDesApports, type Apport } from "./repartition";
import type { Devise } from "./types";

export type Nature = "adhesion" | "cotisation";
export type Caisse = "caisse" | "banque" | "mobile";
export const CAISSES: Record<Caisse, string> = { caisse: "Caisse (devise reçue)", banque: "Banque", mobile: "Monnaie mobile" };

export interface Versement extends AuNomDe {
  id: string;
  /** Identifiant du reçu : celui de son premier versement. Un surplus d'adhésion partage le reçu. */
  recuId: string;
  numero: string;
  membreId: string;
  type: Nature;
  montant: number;
  devise: Devise;
  taux: number;
  cents: number;
  /** Petit reste accepté au moment du versement. */
  toleranceCents: number;
  date: string;
  caisse: Caisse;
  recu: "electronique" | "manuel";
  numeroCarnet: string | null;
  encaissePar: string;
  encaisseParNom: string;
  codePublic: string;
  /** Instant d'enregistrement, en millisecondes. */
  creeLe?: number;
}

export interface SaisieVersement {
  nature: Nature;
  montant: number | null;
  devise: Devise;
  taux: number;
  tauxConfirme: boolean;
  date: string;
  caisse: Caisse;
  recu: "electronique" | "manuel";
  numeroCarnet: string | null;
}

/** Motifs de refus d'une saisie ; liste vide si elle peut être enregistrée. */
export function controler(s: SaisieVersement, aujourdhui: string, adhesionPayee: boolean): string[] {
  const motifs: string[] = [];
  if (!s.montant || s.montant < 0 || !(s.taux > 0) || !Number.isFinite(s.taux)) motifs.push("Saisissez la somme reçue et le taux.");
  else if (equivalentCents(s.montant, s.devise, s.taux) === 0) motifs.push("La somme est trop petite.");
  else if (!s.tauxConfirme) motifs.push("Cochez « Je confirme ce taux ».");
  if (!s.date) motifs.push("La date du versement manque.");
  else if (s.date > aujourdhui) motifs.push("La date du versement est dans le futur.");
  if (s.nature === "cotisation" && !adhesionPayee) motifs.push("L'adhésion de ce membre n'est pas encore payée.");
  if (s.nature === "adhesion" && adhesionPayee) motifs.push("L'adhésion de ce membre est déjà payée.");
  if (s.recu === "manuel" && !s.numeroCarnet?.trim()) motifs.push("Saisissez le numéro du reçu du carnet.");
  return motifs;
}

/** Date du versement qui solde l'adhésion, ou null. */
export function dateSoldeAdhesion(apports: Apport[], duCents: number): string | null {
  let verse = 0;
  for (const a of apports.filter((x) => !x.annule).sort(ordreDesApports)) {
    verse += a.cents;
    if (duCents - verse <= (a.toleranceCents ?? 0)) return a.date;
  }
  return null;
}

export const adhesionSoldee = (apports: Apport[], duCents: number): boolean => dateSoldeAdhesion(apports, duCents) !== null;

export interface Part {
  type: Nature;
  montant: number;
  cents: number;
}

/** Sépare une somme entre le reste de l'adhésion et les cotisations. Le total des parts est la somme reçue. */
export function partager(nature: Nature, montant: number, devise: Devise, taux: number, resteAdhesionCents: number): Part[] {
  const cents = equivalentCents(montant, devise, taux);
  if (nature === "cotisation" || cents <= resteAdhesionCents) return [{ type: nature, montant, cents }];
  const adhesion = devise === "USD" ? resteAdhesionCents : Math.min(montant, Math.round((resteAdhesionCents * taux) / 100));
  return [
    { type: "adhesion", montant: adhesion, cents: resteAdhesionCents },
    { type: "cotisation", montant: montant - adhesion, cents: cents - resteAdhesionCents },
  ];
}

/** Versements d'une saisie : un seul, ou deux si l'adhésion laisse un surplus. */
export function preparerVersements(
  s: SaisieVersement & { montant: number },
  membreId: string,
  resteAdhesionCents: number,
  seuilResteCdf: number,
  identite: Pick<Versement, "recuId" | "numero" | "encaissePar" | "encaisseParNom" | "codePublic">,
): Versement[] {
  return partager(s.nature, s.montant, s.devise, s.taux, resteAdhesionCents).map((p, i) => ({
    id: i ? `${identite.recuId}_cotisation` : identite.recuId,
    ...identite,
    membreId,
    ...p,
    devise: s.devise,
    taux: s.taux,
    toleranceCents: toleranceCents(seuilResteCdf, s.devise, s.taux),
    date: s.date,
    caisse: s.caisse,
    recu: s.recu,
    numeroCarnet: s.recu === "manuel" ? s.numeroCarnet!.trim() : null,
  }));
}

export interface Annulation extends AuNomDe {
  recuId: string;
  motif: string;
  demandeePar: string;
  demandeeParNom: string;
  le: number;
  /** 1 pour la première demande ; augmente quand elle est refaite après un refus. */
  rang: number;
}

export const controlerAnnulation = (motif: string): string[] => (motif.trim() ? [] : ["Indiquez le motif de l'annulation."]);

/** Reçus annulés : une demande ne compte qu'une fois approuvée. */
export function recusAnnules(demandes: Pick<Annulation, "recuId">[], approbations: { recuId: string; par?: string }[]): Set<string> {
  const approuves = new Set(approbations.map((a) => a.recuId));
  return new Set(demandes.filter((d) => approuves.has(d.recuId)).map((d) => d.recuId));
}

/** Dernier taux saisi, avec le jour de son opération. */
export function dernierTauxDate(operations: { taux: number; date: string; creeLe?: number | null }[]): { taux: number; date: string } | null {
  const d = operations.reduce<(typeof operations)[number] | null>((m, v) => (!m || (v.creeLe ?? 0) >= (m.creeLe ?? 0) ? v : m), null);
  return d && { taux: d.taux, date: d.date };
}

/** Taux du dernier versement enregistré, proposé à la saisie suivante. */
export function dernierTaux(versements: { taux: number; creeLe?: number | null }[]): number | null {
  let dernier: { taux: number; creeLe?: number | null } | null = null;
  for (const v of versements) if (!dernier || (v.creeLe ?? 0) >= (dernier.creeLe ?? 0)) dernier = v;
  return dernier?.taux ?? null;
}
