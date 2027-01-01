import type { Mois } from "./types";

const LONGS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const COURTS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

const indice = (m: Mois) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
const depuisIndice = (i: number): Mois => `${String(Math.floor(i / 12)).padStart(4, "0")}-${String((i % 12) + 1).padStart(2, "0")}`;

export const ajouterMois = (m: Mois, n: number): Mois => depuisIndice(indice(m) + n);

export function suiteDeMois(de: Mois, a: Mois): Mois[] {
  const liste: Mois[] = [];
  for (let i = indice(de); i <= indice(a); i++) liste.push(depuisIndice(i));
  return liste;
}

export const moisDe = (date: string): Mois => date.slice(0, 7);

export function finDuMois(m: Mois): string {
  const jour = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
  return `${m}-${String(jour).padStart(2, "0")}`;
}

/** Date du jour à Kindu (UTC+2), quel que soit le réglage de l'appareil. */
export const aujourdhui = (maintenant: Date = new Date()): string =>
  new Date(maintenant.getTime() + 2 * 3600_000).toISOString().slice(0, 10);

export const formatDate = (date: string): string => date.split("-").reverse().join("/");
export const nomLong = (m: Mois): string => `${LONGS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const nomCourt = (m: Mois): string => COURTS[Number(m.slice(5, 7)) - 1]!;

/** « 31/12/2026 à 09:42 », à l'heure de Kindu. */
export const formatInstant = (t: string | number): string => {
  const d = new Date(new Date(t).getTime() + 2 * 3600_000).toISOString();
  return `${formatDate(d.slice(0, 10))} à ${d.slice(11, 16)}`;
};
