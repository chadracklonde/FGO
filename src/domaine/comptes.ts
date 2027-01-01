import type { Devise } from "./types";
import type { Caisse } from "./versement";

/** Un compte par lieu et par devise. Les recettes des cotisations portent déjà ces identifiants. */
export type CompteId = `${Caisse}_${"usd" | "cdf"}`;

export const COMPTES: CompteId[] = ["caisse_usd", "caisse_cdf", "banque_usd", "banque_cdf", "mobile_usd", "mobile_cdf"];

const LIEUX: Record<Caisse, string> = { caisse: "Caisse", banque: "Banque", mobile: "Monnaie mobile" };

export const compteDe = (caisse: Caisse, devise: Devise): CompteId => `${caisse}_${devise === "USD" ? "usd" : "cdf"}`;
export const deviseDuCompte = (id: CompteId): Devise => (id.endsWith("_usd") ? "USD" : "CDF");
export const nomDuCompte = (id: CompteId): string => `${LIEUX[id.split("_")[0] as Caisse]}, ${deviseDuCompte(id) === "USD" ? "dollars" : "francs"}`;

export interface CompteDeTresorerie {
  id: CompteId;
  actif: boolean;
  /** Somme comptée au début du jour `ouvertLe`, dans la devise du compte. */
  ouverture: number;
  /** Vide : aucune somme d'ouverture, toutes les opérations comptent. */
  ouvertLe: string | null;
  /** Taux du jour d'ouverture, pour un compte en francs. */
  taux: number | null;
}

/** Rend toujours les six comptes, même si la base n'en a aucun. */
export const lireComptes = (docs: (Partial<CompteDeTresorerie> & { id: string })[]): CompteDeTresorerie[] =>
  COMPTES.map((id) => ({ actif: true, ouverture: 0, ouvertLe: null, taux: null, ...docs.find((d) => d.id === id), id }));
