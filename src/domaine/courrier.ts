import { numeroSuivant } from "./conseil";

interface Signe {
  par: string;
  parNom: string;
  le: number;
}
export type SensCourrier = "recu" | "envoye";
export type Suite = "a_traiter" | "traite" | "envoye" | "archive";
export const SUITES: Record<Suite, string> = { a_traiter: "À traiter", traite: "Traité", envoye: "Envoyé", archive: "Archivé" };
export interface Courrier extends Signe {
  /** « A-2026-041 » reçu, « D-2026-027 » envoyé. */
  id: string;
  sens: SensCourrier;
  date: string;
  correspondant: string;
  objet: string;
  oriente: string;
  suite: Suite;
}
export const ORIENTATIONS = ["Directeur exécutif", "Président du conseil", "Secrétaire général", "Comptable", "Chargé des projets", "Chargée Genre"];
export const prochainCourrier = (sens: SensCourrier, pris: string[], date: string): string => numeroSuivant(`${sens === "recu" ? "A" : "D"}-${date.slice(0, 4)}-`, pris, 3);
export const suiteSuivante = (s: Suite): Suite | null => (s === "a_traiter" ? "traite" : s === "archive" ? null : "archive");

const controlerDate = (date: string, jour: string) => (!date ? ["La date manque."] : date > jour ? ["La date est dans le futur."] : []);
export const controlerCourrier = (c: Pick<Courrier, "date" | "correspondant" | "objet">, jour: string): string[] => [
  ...controlerDate(c.date, jour),
  ...(c.correspondant.trim() && c.objet.trim() ? [] : ["Indiquez le correspondant et l'objet."]),
];

export type Classe = "administration" | "conseil" | "courrier" | "projets";
export const CLASSES: Record<Classe, string> = { administration: "Administration", conseil: "Conseil", courrier: "Courrier", projets: "Projets" };
const COTES: Record<Classe, string> = { administration: "ADM-", conseil: "CON-", courrier: "COU-", projets: "PRJ-" };
export interface Archive extends Signe {
  /** Cote, « ADM-001 ». */
  id: string;
  titre: string;
  classe: Classe;
  date: string;
  /** Où se trouve l'original. */
  lieu: string;
  courrier: string | null;
}
export const prochaineCote = (classe: Classe, pris: string[]): string => numeroSuivant(COTES[classe], pris, 3);
export const controlerArchive = (a: Pick<Archive, "titre" | "date">, jour: string): string[] => [...(a.titre.trim() ? [] : ["Indiquez le titre."]), ...controlerDate(a.date, jour)];
