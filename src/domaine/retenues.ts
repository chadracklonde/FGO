import type { Mois } from "./types";

/** Taux en pour cent. Une valeur vide n'est pas connue : rien n'est alors proposé. */
export interface ReglagesRetenues {
  irpp: {
    /** Premier et dernier mois où ce barème s'applique. */
    de: Mois;
    a: Mois;
    /** Revenu annuel en francs. La dernière tranche n'a pas de limite. */
    tranches: { jusqua: number | null; taux: number }[];
    plafond: number;
    reduction: number;
    personnesMax: number;
    /** Nombre de tranches, à partir de la première, qui ouvrent droit à la réduction. */
    tranchesReduites: number;
  };
  cnssSalarie: number | null;
  /** À la charge de l'employeur, pour information. */
  patronales: { libelle: string; taux: number | null; confirme: boolean }[];
  /** Numéro de l'employeur à la sécurité sociale, imprimé sur le bulletin. */
  affiliation: string;
  /** Un comptable a confirmé ces taux. */
  valide: boolean;
}

/** Repris de docs/modeles-comptables.md (loi n° 23/053, décret n° 18/041). */
export const RETENUES_DE_DEPART: ReglagesRetenues = {
  irpp: {
    de: "2026-01", a: "2026-12",
    tranches: [{ jusqua: 1_944_000, taux: 3 }, { jusqua: 21_600_000, taux: 15 }, { jusqua: 43_200_000, taux: 30 }, { jusqua: null, taux: 40 }],
    plafond: 30, reduction: 2, personnesMax: 9, tranchesReduites: 3,
  },
  cnssSalarie: 5,
  patronales: [{ libelle: "CNSS", taux: 13, confirme: true }, { libelle: "ONEM", taux: 0.5, confirme: false }, { libelle: "INPP", taux: null, confirme: false }],
  affiliation: "",
  valide: false,
};

export const lireReglagesRetenues = (d: Partial<ReglagesRetenues>): ReglagesRetenues => ({ ...RETENUES_DE_DEPART, ...d, irpp: { ...RETENUES_DE_DEPART.irpp, ...d.irpp } });

/** Dans la devise de la base. */
export const calculerCnss = (base: number, r: ReglagesRetenues): number | null => (r.cnssSalarie === null ? null : Math.round((base * r.cnssSalarie) / 100));

/**
 * IRPP du mois en francs, à faire vérifier. `base` : revenu imposable du mois, cotisation du salarié déjà déduite.
 * Le mois est ramené à l'année puis divisé par douze : cette méthode reste à confirmer par un comptable.
 * Rend null quand le barème ne couvre pas ce mois.
 */
export function calculerIrpp(base: number, personnes: number, mois: Mois, { irpp: b }: ReglagesRetenues): number | null {
  if (!b.tranches.length || mois < b.de || mois > b.a) return null;
  const revenu = Math.floor((base * 12) / 1000) * 1000;
  let bas = 0;
  let impot = 0;
  let reductible = 0;
  b.tranches.forEach((t, i) => {
    const part = (Math.max(0, Math.min(revenu, t.jusqua ?? Infinity) - bas) * t.taux) / 100;
    impot += part;
    if (i < b.tranchesReduites) reductible += part;
    bas = t.jusqua ?? Infinity;
  });
  impot -= (reductible * b.reduction * Math.min(personnes, b.personnesMax)) / 100;
  return Math.floor((Math.min(impot, (revenu * b.plafond) / 100) / 12 + 50) / 100) * 100;
}

export function controlerRetenues(r: ReglagesRetenues): string[] {
  const motifs: string[] = [];
  const taux = (t: number | null) => t === null || (Number.isFinite(t) && t >= 0 && t <= 100);
  const limites = r.irpp.tranches.map((t) => t.jusqua ?? Infinity);
  if (r.irpp.tranches.length && (limites.at(-1) !== Infinity || limites.some((l, i) => l <= (limites[i - 1] ?? 0)))) motifs.push("Les limites des tranches doivent augmenter, et la dernière rester vide.");
  if (![...r.irpp.tranches.map((t) => t.taux), r.irpp.plafond, r.irpp.reduction, r.cnssSalarie, ...r.patronales.map((p) => p.taux)].every(taux)) motifs.push("Un taux va de 0 à 100.");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.irpp.de) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.irpp.a) || r.irpp.a < r.irpp.de) motifs.push("Indiquez le premier et le dernier mois du barème.");
  if (![r.irpp.personnesMax, r.irpp.tranchesReduites].every((n) => Number.isInteger(n) && n >= 0)) motifs.push("Le nombre de personnes et celui des tranches sont des nombres entiers.");
  return motifs;
}
