import type { AuNomDe } from "./assistance";

interface Signe {
  par: string;
  parNom: string;
  le: number;
}
export type Reunion = "conseil" | "extraordinaire";
export const REUNIONS: Record<Reunion, string> = { conseil: "Conseil d'administration", extraordinaire: "Réunion extraordinaire du conseil" };
export interface ProcesVerbal extends Signe {
  /** « PV-2026-05 ». */
  id: string;
  reunion: Reunion;
  date: string;
  presents: string;
  /** Une décision par ligne. */
  decisions: string;
  /** La copie signée est jointe : le procès-verbal ne change plus. */
  signe: boolean;
}
export const listeDesDecisions = (p: Pick<ProcesVerbal, "decisions">): string[] => p.decisions.split("\n").map((x) => x.trim()).filter(Boolean);
export const controlerPv = (p: Pick<ProcesVerbal, "date" | "decisions">, jour: string): string[] => [
  ...(!p.date ? ["La date manque."] : p.date > jour ? ["La date est dans le futur."] : []),
  ...(p.decisions.trim() ? [] : ["Écrivez les décisions."]),
];

/** Premier numéro libre après le plus grand déjà pris. */
export const numeroSuivant = (prefixe: string, pris: string[], chiffres: number): string =>
  prefixe + String(Math.max(0, ...pris.filter((x) => x.startsWith(prefixe)).map((x) => Number(x.slice(prefixe.length)) || 0)) + 1).padStart(chiffres, "0");
export const prochainPv = (pris: string[], date: string): string => numeroSuivant(`PV-${date.slice(0, 4)}-`, pris, 2);

export interface Acte extends Signe {
  id: string;
  numero: string;
  titre: string;
  texte: string;
  date: string;
  /** Une décision stratégique attend la validation du Président. */
  strategique: boolean;
  pv: string | null;
}
export type ValidationActe = Signe & AuNomDe & { id: string; valide: boolean; motif: string; delegation?: string };
export type EtatActe = "pris" | "a_valider" | "valide" | "renvoye";
export const ETATS_ACTE: Record<EtatActe, string> = { pris: "Enregistré", a_valider: "Attend le Président", valide: "Validé", renvoye: "Renvoyé" };
export const etatActe = (a: Pick<Acte, "strategique">, v: Pick<ValidationActe, "valide"> | undefined): EtatActe =>
  !a.strategique ? "pris" : !v ? "a_valider" : v.valide ? "valide" : "renvoye";
