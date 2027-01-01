import type { Agent } from "./agents";
import { nomComplet } from "./membre";
import { ajouterMois, finDuMois, moisDe } from "./mois";

export type EtatPublic = "a_valider" | "valable" | "suspendue" | "perdue" | "annulee";

/** Ce que voit la personne qui scanne une carte de service. Une carte retirée ne montre que son numéro. */
export interface CopieService {
  numero: string;
  nom?: string;
  photo?: string;
  fonction?: string;
  service?: string;
  matricule?: string;
  delivreeLe?: string;
  /** Dernier jour de validité. */
  expireLe?: string;
  etat: EtatPublic;
}

/** Document réservé. `copie` garde le contenu imprimé, qui ne change plus. */
export interface CarteDeService {
  code: string;
  agentId: string;
  numero: string;
  etat: "active" | "suspendue" | "perdue" | "annulee";
  delivreeLe: string;
  expireLe: string;
  copie: CopieService;
}

/** Réglages du module, dans `parametres/agents`. */
export interface ReglagesAgents {
  actif: boolean;
  validiteMois: number;
  /** Numéro imprimé au verso, à appeler si la carte est retrouvée. */
  telephonePerte: string;
}

export const lireReglagesAgents = (d: Partial<ReglagesAgents> | undefined): ReglagesAgents => ({ actif: false, validiteMois: 12, telephonePerte: "", ...d });

/** Même jour, `mois` mois plus tard, sans dépasser la fin de l'engagement. */
export function finDeValidite(delivreeLe: string, mois: number, finEngagement: string | null): string {
  const arrivee = ajouterMois(moisDe(delivreeLe), mois);
  const dernier = finDuMois(arrivee);
  const fin = `${arrivee}-${delivreeLe.slice(8)}`;
  const validite = fin > dernier ? dernier : fin;
  return finEngagement && finEngagement < validite ? finEngagement : validite;
}

export const copieService = (a: Agent, numero: string, photo: string, delivreeLe: string, expireLe: string): CopieService => ({
  numero, nom: nomComplet(a), photo, fonction: a.fonction, service: a.service, matricule: a.matricule, delivreeLe, expireLe, etat: "a_valider",
});

export const manquesDeLaCarte = (a: Agent, photo: string | null): string[] =>
  ([[photo, "la photo"], [a.service, "le service"], [a.dateNaissance, "la date de naissance"], [a.lieuNaissance, "le lieu de naissance"], [a.adresse, "l'adresse"]] as const)
    .filter(([v]) => !v)
    .map(([, nom]) => nom);

export type Verdict = EtatPublic | "expiree" | "inconnue";

export const VERDICTS: Record<Verdict, string> = {
  valable: "Carte valable",
  a_valider: "Carte non validée",
  expiree: "Carte expirée",
  suspendue: "Carte suspendue",
  perdue: "Carte déclarée perdue",
  annulee: "Carte annulée",
  inconnue: "Carte inconnue",
};

export function verdict(c: CopieService | null, jour: string): Verdict {
  if (!c) return "inconnue";
  return c.etat === "valable" && (!c.expireLe || jour > c.expireLe) ? "expiree" : c.etat;
}

/** Lien /s/CODE. Rend un texte vide pour un code mal formé, null pour un autre lien. */
export function codeDeService(chemin: string): string | null {
  const m = /^\/s\/([^/]*)\/?$/.exec(chemin);
  return m && (/^[0-9a-f]{32}$/.test(m[1]!) ? m[1]! : "");
}
