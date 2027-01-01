import type { Devise } from "./types";
import type { Caisse } from "./versement";

/**
 * Un compte par lieu et par devise. Les recettes des cotisations portent déjà ces identifiants.
 * Un compte spécial garde la même forme, suivie d'un code : « banque_usd_x7… ». Il passe partout où un compte est attendu.
 */
export type CompteId = `${Caisse}_${"usd" | "cdf"}`;

export const COMPTES: CompteId[] = ["caisse_usd", "caisse_cdf", "banque_usd", "banque_cdf", "mobile_usd", "mobile_cdf"];

const LIEUX: Record<Caisse, string> = { caisse: "Caisse", banque: "Banque", mobile: "Monnaie mobile" };

export const compteDe = (caisse: Caisse, devise: Devise): CompteId => `${caisse}_${devise === "USD" ? "usd" : "cdf"}`;
export const deviseDuCompte = (id: CompteId): Devise => (id.split("_")[1] === "usd" ? "USD" : "CDF");
export const lieuDuCompte = (id: CompteId): Caisse => id.split("_")[0] as Caisse;
export const nomDuLieu = (c: Caisse): string => LIEUX[c];
export const estSpecial = (id: CompteId): boolean => !COMPTES.includes(id);

// Les noms choisis arrivent avec les finances. Les garder ici évite de les passer à chaque écran, export et impression.
const noms = new Map<string, string>();
export const nommerComptes = (speciaux: { id: string; nom: string }[]): void => speciaux.forEach((c) => noms.set(c.id, c.nom));

export const nomDuCompte = (id: CompteId): string =>
  noms.get(id) ?? `${LIEUX[lieuDuCompte(id)]}, ${deviseDuCompte(id) === "USD" ? "dollars" : "francs"}${estSpecial(id) ? " (compte spécial)" : ""}`;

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

const VIDE = { ouverture: 0, ouvertLe: null, taux: null };

/** Rend toujours les six comptes, même si la base n'en a aucun, puis les comptes spéciaux approuvés. Un compte spécial commence à zéro. */
export const lireComptes = (docs: (Partial<CompteDeTresorerie> & { id: string })[], speciaux: { id: CompteId; ferme: boolean }[] = []): CompteDeTresorerie[] => [
  ...COMPTES.map((id) => ({ actif: true, ...VIDE, ...docs.find((d) => d.id === id), id })),
  ...speciaux.map(({ id, ferme }) => ({ id, actif: !ferme, ...VIDE })),
];
