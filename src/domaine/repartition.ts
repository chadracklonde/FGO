import { ajouterMois, suiteDeMois } from "./mois";
import { tarifDuMois } from "./tarifs";
import type { Mois, Tarif } from "./types";

export interface Periode {
  de: Mois;
  a: Mois | null;
}

export interface SituationCotisant {
  premierMoisDu: Mois;
  categories: { categorieId: string; depuis: Mois }[];
  /** Mois sans cotisation : suspension, sortie ou exemption. */
  sansCotisation: Periode[];
}

export interface MoisDu {
  mois: Mois;
  duCents: number;
}

export interface Apport {
  id: string;
  date: string;
  numero: string;
  cents: number;
  annule: boolean;
  /** Petit reste accepté pour ce versement ; sinon la valeur générale s'applique. */
  toleranceCents?: number;
}

export interface MoisReparti extends MoisDu {
  payeCents: number;
  etat: "paye" | "partiel" | "du";
}

/** Nombre de mois payables d'avance, pour borner le calcul. */
const AVANCE_MAX = 600;

export function categorieDuMois(categories: SituationCotisant["categories"], mois: Mois): string {
  const tries = [...categories].sort((a, b) => a.depuis.localeCompare(b.depuis));
  const c = tries.filter((x) => x.depuis <= mois).at(-1) ?? tries[0];
  if (!c) throw new Error("Membre sans catégorie");
  return c.categorieId;
}

function duPour(s: SituationCotisant, tarifs: Record<string, Tarif[]>, mois: Mois): number {
  if (s.sansCotisation.some((p) => p.de <= mois && (p.a === null || mois <= p.a))) return 0;
  return tarifDuMois(tarifs[categorieDuMois(s.categories, mois)] ?? [], mois).cotisationCents;
}

export function moisDus(s: SituationCotisant, tarifs: Record<string, Tarif[]>, jusqua: Mois): MoisDu[] {
  return suiteDeMois(s.premierMoisDu, jusqua)
    .map((mois) => ({ mois, duCents: duPour(s, tarifs, mois) }))
    .filter((m) => m.duCents > 0);
}

export const ordreDesApports = (a: Apport, b: Apport) =>
  a.date.localeCompare(b.date) || a.numero.localeCompare(b.numero) || a.id.localeCompare(b.id);

/** Répartit les versements du mois dû le plus ancien au plus récent, puis sur les mois à venir. */
export function repartirEnDetail(
  s: SituationCotisant,
  tarifs: Record<string, Tarif[]>,
  apports: Apport[],
  moisCourant: Mois,
  toleranceCents: number,
): { mois: MoisReparti[]; nonAffecteCents: number } {
  const lignes = moisDus(s, tarifs, moisCourant).map((m): MoisReparti => ({ ...m, payeCents: 0, etat: "du" }));
  let prochain = s.premierMoisDu > moisCourant ? s.premierMoisDu : ajouterMois(moisCourant, 1);
  const limite = ajouterMois(prochain, AVANCE_MAX);
  let i = 0;

  const ligneOuverte = (): MoisReparti | null => {
    while (i >= lignes.length && prochain < limite) {
      const duCents = duPour(s, tarifs, prochain);
      if (duCents > 0) lignes.push({ mois: prochain, duCents, payeCents: 0, etat: "du" });
      prochain = ajouterMois(prochain, 1);
    }
    return lignes[i] ?? null;
  };

  let nonAffecteCents = 0;
  for (const a of apports.filter((x) => !x.annule).sort(ordreDesApports)) {
    let reste = a.cents;
    while (reste > 0) {
      const l = ligneOuverte();
      if (!l) break;
      const pris = Math.min(reste, l.duCents - l.payeCents);
      l.payeCents += pris;
      reste -= pris;
      const manque = l.duCents - l.payeCents;
      if (manque === 0 || (reste === 0 && manque <= (a.toleranceCents ?? toleranceCents))) {
        l.etat = "paye";
        i++;
      } else {
        l.etat = "partiel";
      }
    }
    nonAffecteCents += reste;
  }
  return { mois: lignes, nonAffecteCents };
}

export const repartir = (...args: Parameters<typeof repartirEnDetail>): MoisReparti[] => repartirEnDetail(...args).mois;

export const resteDuMois = (m: MoisReparti): number => (m.etat === "paye" ? 0 : m.duCents - m.payeCents);

/** Total dû jusqu'au mois donné, inclus. */
export const resteDu = (mois: MoisReparti[], jusqua: Mois): number =>
  mois.filter((m) => m.mois <= jusqua).reduce((t, m) => t + resteDuMois(m), 0);

export interface PartDeMois {
  mois: Mois;
  verseCents: number;
  resteCents: number;
  tolere: boolean;
}

/** Ce qu'un versement ajoute à chaque mois, par différence entre deux répartitions. */
export function partDuVersement(avant: MoisReparti[], apres: MoisReparti[]): PartDeMois[] {
  const deja = new Map(avant.map((m) => [m.mois, m.payeCents]));
  return apres
    .map((m) => ({
      mois: m.mois,
      verseCents: m.payeCents - (deja.get(m.mois) ?? 0),
      resteCents: resteDuMois(m),
      tolere: m.etat === "paye" && m.payeCents < m.duCents,
    }))
    .filter((m) => m.verseCents > 0);
}
