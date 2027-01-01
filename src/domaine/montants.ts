import type { Devise } from "./types";

/** Équivalent en cents de dollar. `montant` : cents pour USD, francs pour CDF. */
export function equivalentCents(montant: number, devise: Devise, taux: number): number {
  if (!Number.isFinite(taux) || taux <= 0) throw new Error("Taux invalide");
  if (!Number.isInteger(montant) || montant < 0) throw new Error("Montant invalide");
  return devise === "USD" ? montant : Math.round((montant * 100) / taux);
}

/** Vrai si le nouveau taux s'écarte de plus de 10 % du dernier. */
export function ecartDeTaux(nouveau: number, dernier: number | null): boolean {
  if (dernier === null) return false;
  return Math.abs(nouveau - dernier) * 10 > dernier;
}

/** Plus grand petit reste réglable, en francs. Les règles d'accès refusent un versement qui tolère davantage. */
export const SEUIL_RESTE_MAX_CDF = 5000;

/** Petit reste, en cents, qui compte comme payé quand la somme est versée en francs. */
export function toleranceCents(seuilCdf: number, devise: Devise, taux: number): number {
  if (devise !== "CDF" || !(taux > 0) || !(seuilCdf > 0)) return 0;
  return Math.floor((Math.min(seuilCdf, SEUIL_RESTE_MAX_CDF) * 100) / taux);
}

/** Lit une somme tapée en dollars ou en francs ; rend des cents ou des francs, ou null. */
export function lireMontant(texte: string, devise: Devise): number | null {
  const t = texte.replace(/\s/g, "").replace(",", ".");
  if (!(devise === "USD" ? /^\d{1,9}(\.\d{1,2})?$/ : /^\d{1,12}$/).test(t)) return null;
  return devise === "USD" ? Math.round(Number(t) * 100) : Number(t);
}

const groupe = (entier: string) => entier.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export function formatUsd(cents: number): string {
  const [e, d] = (cents / 100).toFixed(2).split(".");
  return `${groupe(e!)},${d} $`;
}

export function formatCdf(francs: number): string {
  return `${groupe(String(Math.round(francs)))} CDF`;
}

export function formatMontant(montant: number, devise: Devise): string {
  return devise === "USD" ? formatUsd(montant) : formatCdf(montant);
}
