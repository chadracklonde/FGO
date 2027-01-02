import type { Agent } from "./agents";
import { nomComplet } from "./membre";
import { ajouterMois, finDuMois, moisDe } from "./mois";

export type EtatPublic = "a_valider" | "valable" | "suspendue" | "perdue" | "annulee";

/** Ce que voit la personne qui scanne une carte de service. Suspendue, elle garde la photo et le nom ; perdue ou annulée, son seul numéro. */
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

export const lireReglagesAgents = (d: Partial<ReglagesAgents> | undefined): ReglagesAgents => ({ actif: true, validiteMois: 12, telephonePerte: "", ...d });

/** Même jour, `mois` mois plus tard, sans dépasser la fin de l'engagement. */
export function finDeValidite(delivreeLe: string, mois: number, finEngagement: string | null): string {
  const arrivee = ajouterMois(moisDe(delivreeLe), mois);
  const dernier = finDuMois(arrivee);
  const fin = `${arrivee}-${delivreeLe.slice(8)}`;
  const validite = fin > dernier ? dernier : fin;
  return finEngagement && finEngagement < validite ? finEngagement : validite;
}

/** Numéro affiché d'une carte de service. La carte et sa copie publique gardent « A-000001 ». */
export const numeroDeService = (numero: string): string => `CS-${numero}`;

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

/** Copie publique d'une carte qui n'est plus active. */
export const copieRetiree = ({ numero, nom, photo }: CopieService, etat: "suspendue" | "perdue" | "annulee"): CopieService =>
  etat === "suspendue" ? { numero, nom, photo, etat } : { numero, etat };

/** Ce que la page publique affiche. Une carte expirée se réduit comme une carte suspendue. */
export function contenuPublic(c: CopieService | null, jour: string): { verdict: Verdict } & Partial<CopieService> {
  const v = verdict(c, jour);
  if (!c) return { verdict: v };
  return { verdict: v, ...(v === "expiree" ? { ...copieRetiree(c, "suspendue"), etat: c.etat } : v === "suspendue" || v === "perdue" || v === "annulee" ? copieRetiree(c, v) : c) };
}

/** Coché par la personne qui imprime. */
export type Support = "pvc" | "epson" | "a4";
/** L'impression directe sur Epson s'enregistre comme une carte PVC par Epson : seule la façon d'imprimer change. */
export type ChoixSupport = Support | "direct";
export const SUPPORTS: Record<ChoixSupport, string> = {
  pvc: "Carte PVC (imprimante à cartes, par exemple Evolis)",
  epson: "Epson Photo+ (images recto et verso), recommandé pour une Epson",
  direct: "Impression directe sur Epson L8050, à régler avec votre imprimante",
  a4: "Feuille A4 à découper",
};
export const supportEnregistre = (c: ChoixSupport): Support => (c === "direct" ? "epson" : c);
/** Dans le suivi de la carte. */
export const SUPPORTS_IMPRIMES: Record<Support, string> = { pvc: "carte PVC", epson: "carte PVC par Epson", a4: "feuille A4" };
export const controlerImpression = (support: ChoixSupport | null): string[] => (support ? [] : ["Cochez le support d'impression."]);

export type EtatService = "sans" | "a_valider" | "validee" | "imprimee" | "suspendue" | "perdue" | "annulee";

export const ETATS_SERVICE: Record<EtatService, [texte: string, cls: string]> = {
  sans: ["Pas de carte", ""], a_valider: ["À valider", "warn"], validee: ["Validée", "ok"], imprimee: ["Imprimée", "ok"],
  suspendue: ["Suspendue", "warn"], perdue: ["Perdue", "bad"], annulee: ["Annulée", "bad"],
};

/** Carte en cours d'un agent, sinon la dernière. `le` : instant de sa préparation. */
export const carteDeLAgent = <T extends CarteDeService>(agentId: string, cartes: (T & { le?: number })[]): (T & { le?: number }) | null =>
  cartes.filter((c) => c.agentId === agentId).sort((a, b) => Number(enCours(b)) - Number(enCours(a)) || (b.le ?? Infinity) - (a.le ?? Infinity))[0] ?? null;

export const enCours = (c: Pick<CarteDeService, "etat">): boolean => c.etat === "active" || c.etat === "suspendue";

export const etatService = (c: CarteDeService | null, validees: Set<string>, imprimees: Set<string>): EtatService =>
  !c ? "sans" : c.etat !== "active" ? c.etat : !validees.has(c.code) ? "a_valider" : imprimees.has(c.code) ? "imprimee" : "validee";

/** Lien /s/CODE. Rend un texte vide pour un code mal formé, null pour un autre lien. */
export function codeDeService(chemin: string): string | null {
  const m = /^\/s\/([^/]*)\/?$/.exec(chemin);
  return m && (/^[0-9a-f]{32}$/.test(m[1]!) ? m[1]! : "");
}
