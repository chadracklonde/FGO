import type { AuNomDe } from "./assistance";
import type { Avis, DecisionDuCircuit } from "./circuit";
import { LIEU_MANQUANT } from "./dons";
import { aujourdhui, formatDate } from "./mois";
import { simplifier } from "./recherche";

/** L'identifiant est celui de la dépense ou du don d'où vient le bien : une même origine ne s'inscrit qu'une fois. */
export interface Bien extends AuNomDe {
  id: string;
  numero: string;
  designation: string;
  mode: "achat" | "don";
  /** Numéro de la dépense ou du don. */
  origine: string;
  date: string;
  /** Valeur d'acquisition, en cents de dollar. */
  cents: number;
  emplacement: string;
  detenteur: string;
  etat: string;
  par: string;
  parNom: string;
  creeLe: number;
}

/** Dépense payée qui peut entrer à l'inventaire. Le secrétaire administratif ne lit pas les dépenses. */
export interface Achat {
  id: string;
  numero: string;
  libelle: string;
  date: string;
  cents: number;
}

export const ETATS_DE_BIEN = ["Neuf", "Bon", "Usagé", "À réparer", "En panne"];
export const EMPLACEMENTS = ["Bureau", "Salle de réunion", "Dépôt"];

export type MotifDeSortie = "rebut" | "vente" | "perte" | "don";
export const MOTIFS_DE_SORTIE: Record<MotifDeSortie, string> = { rebut: "Mise au rebut (panne, usure)", vente: "Vente", perte: "Perte ou vol", don: "Don à un tiers" };

/** Demande de sortie. Après un refus, une nouvelle demande prend le rang suivant. */
export interface Sortie extends AuNomDe {
  id: string;
  bienId: string;
  rang: number;
  motif: MotifDeSortie;
  datePrevue: string;
  /** Prix de vente prévu, en cents de dollar. */
  prix: number | null;
  explication: string;
  /** Valeur d'acquisition du bien : elle dit qui approuve. */
  cents: number;
  par: string;
  parNom: string;
  le: number;
}

export interface Situation {
  etat: "service" | "demandee" | "sorti" | "annule";
  /** Dernière demande de sortie. */
  sortie?: Sortie;
  avis?: Avis;
  decision?: DecisionDuCircuit;
  sortiLe?: number;
}
export const ETATS_DE_SITUATION: Record<Situation["etat"], string> = { service: "En service", demandee: "Sortie demandée", sorti: "Sorti", annule: "Annulé" };

export const numeroDeBien = (b: Pick<Bien, "numero">): string => `INV-${b.numero}`;

/** `annules` : dépenses et dons annulés. Le bien qui en venait ne compte plus. */
export function situationDuBien(b: Pick<Bien, "id">, d: { sorties: Sortie[]; avis: Avis[]; decisions: DecisionDuCircuit[]; annules: Set<string> }): Situation {
  if (d.annules.has(b.id)) return { etat: "annule" };
  const sortie = d.sorties.filter((s) => s.bienId === b.id).sort((x, y) => y.rang - x.rang)[0];
  if (!sortie) return { etat: "service" };
  const avis = d.avis.find((x) => x.id === sortie.id);
  const decision = d.decisions.find((x) => x.id === sortie.id);
  return { etat: !decision ? "demandee" : decision.approuve ? "sorti" : "service", sortie, ...(avis ? { avis } : {}), ...(decision ? { decision } : {}), ...(decision?.approuve ? { sortiLe: decision.le } : {}) };
}

export interface SaisieAchat {
  depenseId: string;
  designation: string;
  emplacement: string;
  detenteur: string;
  etat: string;
}
export const controlerLieu = (s: { emplacement: string; detenteur: string }): string[] => (s.emplacement.trim() && s.detenteur.trim() ? [] : [LIEU_MANQUANT]);
export const controlerAchat = (s: SaisieAchat): string[] => [
  ...(s.depenseId ? [] : ["Choisissez la dépense."]),
  ...(s.designation.trim() ? [] : ["Indiquez la désignation."]),
  ...controlerLieu(s),
];

export type SaisieSortie = Pick<Sortie, "motif" | "datePrevue" | "prix" | "explication">;
export const controlerSortie = (s: SaisieSortie): string[] => [
  ...(s.datePrevue ? [] : ["Indiquez la date prévue."]),
  ...(s.motif === "vente" && !(s.prix && s.prix > 0) ? ["Indiquez le prix de vente prévu."] : []),
  ...(s.explication.trim() ? [] : ["Expliquez la raison de la sortie."]),
];

/** Inventaire d'une année, ouvert puis terminé. */
export interface Inventaire {
  id: string;
  annee: number;
  ouvertLe: number;
  closLe: number | null;
  closParNom: string;
}
export interface Pointage {
  id: string;
  annee: number;
  bienId: string;
  vu: boolean;
  par: string;
  parNom: string;
  le: number;
}

/** Biens encore inscrits à la clôture et que personne n'a cochés. */
export function nonRetrouves(i: Pick<Inventaire, "annee" | "closLe">, biens: Bien[], situations: Map<string, Situation>, pointages: Pointage[]): Bien[] {
  const fin = i.closLe ?? Infinity;
  const vus = new Set(pointages.filter((p) => p.annee === i.annee && p.vu).map((p) => p.bienId));
  return biens.filter((b) => {
    const s = situations.get(b.id);
    return b.creeLe <= fin && !vus.has(b.id) && s?.etat !== "annule" && !(s?.etat === "sorti" && s.sortiLe! <= fin);
  });
}

export function dernierInventaire(b: Pick<Bien, "id" | "creeLe"> & { sortiLe?: number }, inventaires: Pick<Inventaire, "annee" | "closLe">[], pointages: Pointage[]): string {
  const vu = pointages.filter((p) => p.bienId === b.id && p.vu).sort((x, y) => y.annee - x.annee)[0];
  const manque = Math.max(0, ...inventaires.filter((i) => i.closLe !== null && i.closLe >= b.creeLe && i.closLe <= (b.sortiLe ?? Infinity) && i.annee > (vu?.annee ?? 0)).map((i) => i.annee));
  return manque ? `Non retrouvé en ${manque}` : vu ? `Vu le ${formatDate(aujourdhui(new Date(vu.le)))}` : "Pas encore inventorié";
}

export function filtrerBiens(biens: Bien[], situations: Map<string, Situation>, etat: "service" | "demandee" | "sorti" | "", texte: string): Bien[] {
  const q = simplifier(texte.trim());
  return biens
    .filter((b) => (!etat || (situations.get(b.id)?.etat ?? "service") === etat) && (!q || simplifier(`${b.designation} ${numeroDeBien(b)}`).includes(q)))
    .sort((a, b) => a.designation.localeCompare(b.designation, "fr") || a.numero.localeCompare(b.numero));
}

// --- Étiquettes

/** Feuille A4 : 4 colonnes et 10 rangées de 52,5 × 29,7 mm. */
export const CASES_PAR_FEUILLE = 40;

/** Étiquette du rouleau de l'imprimante, en millimètres. */
export interface Taille {
  largeur: number;
  hauteur: number;
}
export const TAILLE_DE_DEPART: Taille = { largeur: 50, hauteur: 30 };
export const lireTaille = (d: Record<string, unknown>): Taille => ({
  largeur: typeof d.largeur === "number" ? d.largeur : TAILLE_DE_DEPART.largeur,
  hauteur: typeof d.hauteur === "number" ? d.hauteur : TAILLE_DE_DEPART.hauteur,
});
export const controlerTaille = (t: Taille): string[] =>
  t.largeur >= 30 && t.largeur <= 100 && t.hauteur >= 20 && t.hauteur <= 80 ? [] : ["La largeur va de 30 à 100 mm, la hauteur de 20 à 80 mm."];

/** Feuilles de 40 cases. Les cases avant `premiere`, et celles de la fin, restent vides. */
export function pagesDEtiquettes<T>(liste: T[], premiere: number): (T | null)[][] {
  if (!liste.length) return [];
  const cases: (T | null)[] = [...Array.from({ length: premiere - 1 }, () => null), ...liste];
  while (cases.length % CASES_PAR_FEUILLE) cases.push(null);
  return Array.from({ length: cases.length / CASES_PAR_FEUILLE }, (_, i) => cases.slice(i * CASES_PAR_FEUILLE, (i + 1) * CASES_PAR_FEUILLE));
}
