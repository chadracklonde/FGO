import type { AuNomDe } from "./assistance";
import type { CompteId } from "./comptes";
import { controlerCompte } from "./depenses";
import type { Ecriture } from "./livre";
import { equivalentCents, formatMontant, formatUsd } from "./montants";
import { simplifier } from "./recherche";
import type { Devise } from "./types";

export interface Donateur {
  id: string;
  nom: string;
  /** Personne de contact d'une organisation. */
  contact: string;
  telephone: string;
  email: string;
  adresse: string;
  par: string;
  parNom: string;
  le: number;
}

export type NatureDeDon = "argent" | "nature";

/** Un don s'ajoute et ne se modifie pas. Sa recette, son bien et son annulation portent son identifiant. */
export interface Don extends AuNomDe {
  id: string;
  numero: string;
  date: string;
  nature: NatureDeDon;
  /** Null pour un donateur anonyme. */
  donateurId: string | null;
  donateurNom: string;
  /** Somme reçue, ou valeur estimée d'un don en nature. */
  montant: number;
  devise: Devise;
  taux: number;
  cents: number;
  compte: CompteId | null;
  description: string;
  /** Un bien durable est à l'inventaire. */
  durable: boolean;
  projetId?: string;
  codePublic: string;
  piece: boolean;
  par: string;
  parNom: string;
  creeLe: number;
}

export const MERCI = "La Fondation Georges Okanda atteste avoir reçu ce don et vous en remercie.";
export const ANONYME = "Donateur anonyme";
export const nomDuDonateur = (d: Pick<Don, "donateurNom">): string => d.donateurNom || ANONYME;
export const numeroDeDon = (d: { numero: string; date: string }): string => `DON-${d.numero}/${d.date.slice(0, 4)}`;

const somme = (d: Pick<Don, "montant" | "devise" | "cents">) => formatMontant(d.montant, d.devise) + (d.devise === "CDF" ? ` (${formatUsd(d.cents)})` : "");
export const texteDuDon = (d: Pick<Don, "nature" | "description" | "montant" | "devise" | "cents">): string =>
  d.nature === "argent" ? somme(d) : `${d.description}, valeur ${somme(d)}`;

export interface SaisieDon {
  donateur: "enregistre" | "nouveau" | "anonyme";
  donateurId: string;
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  nature: NatureDeDon;
  date: string;
  projetId: string;
  montant: number | null;
  devise: Devise;
  taux: number;
  tauxConfirme: boolean;
  compte: CompteId;
  description: string;
  durable: boolean;
  emplacement: string;
  detenteur: string;
  etat: string;
}

export const LIEU_MANQUANT = "Indiquez l'emplacement et le détenteur du bien.";

export function controlerDon(s: SaisieDon, aujourdhui: string): string[] {
  const motifs: string[] = [];
  const argent = s.nature === "argent";
  if (s.donateur === "nouveau" && !s.nom.trim()) motifs.push("Indiquez le nom du donateur.");
  if (s.donateur === "enregistre" && !s.donateurId) motifs.push("Choisissez le donateur.");
  const somme = !!s.montant && s.montant > 0;
  if (argent && !somme) motifs.push("Indiquez le montant.");
  if (!argent && (!somme || !s.description.trim())) motifs.push("Décrivez le don et indiquez sa valeur estimée.");
  if (!(s.taux > 0)) motifs.push("Indiquez le taux du jour.");
  else if (s.devise === "CDF" && somme && !s.tauxConfirme) motifs.push("Confirmez le taux du jour.");
  else if (somme && equivalentCents(s.montant!, s.devise, s.taux) === 0) motifs.push("La somme est trop petite.");
  if (argent) motifs.push(...controlerCompte(s.compte, s.devise));
  if (!argent && s.durable && !(s.emplacement.trim() && s.detenteur.trim())) motifs.push(LIEU_MANQUANT);
  if (!s.date) motifs.push("La date manque.");
  else if (s.date > aujourdhui) motifs.push("La date est dans le futur.");
  return motifs;
}

export interface Emploi {
  depense: number;
  reste: number;
}

/** Les dépenses payées d'un projet s'imputent aux dons en argent qui lui sont réservés, du plus ancien au plus récent. `annulees` : écritures annulées. */
export function emploiDesDons(dons: Don[], annules: Set<string>, ecritures: Pick<Ecriture, "id" | "type" | "projetId" | "cents">[], annulees: Set<string>): Map<string, Emploi> {
  const aImputer = new Map<string, number>();
  for (const e of ecritures) if (e.type === "depense" && e.projetId && !annulees.has(e.id)) aImputer.set(e.projetId, (aImputer.get(e.projetId) ?? 0) + e.cents);
  const emplois = new Map<string, Emploi>();
  for (const d of [...dons].sort((a, b) => a.date.localeCompare(b.date) || a.creeLe - b.creeLe)) {
    if (!d.projetId || d.nature !== "argent" || annules.has(d.id)) continue;
    const libre = aImputer.get(d.projetId) ?? 0;
    const depense = Math.min(libre, d.cents);
    aImputer.set(d.projetId, libre - depense);
    emplois.set(d.id, { depense, reste: d.cents - depense });
  }
  return emplois;
}

/** `annee` vide : toutes les années. */
export function bilanDesDons(dons: Don[], annules: Set<string>, emplois: Map<string, Emploi>, annee: string) {
  const valables = dons.filter((d) => !annules.has(d.id));
  const comptes = valables.filter((d) => d.date.startsWith(annee));
  const total = (nature: NatureDeDon) => comptes.filter((d) => d.nature === nature).reduce((t, d) => t + d.cents, 0);
  return { nombre: comptes.length, argent: total("argent"), nature: total("nature"), reserve: valables.reduce((t, d) => t + (emplois.get(d.id)?.reste ?? 0), 0) };
}

export function filtrerDons(dons: Don[], nature: NatureDeDon | "", texte: string): Don[] {
  const q = simplifier(texte.trim());
  return dons
    .filter((d) => (!nature || d.nature === nature) && (!q || simplifier(`${nomDuDonateur(d)} ${numeroDeDon(d)}`).includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.creeLe - a.creeLe);
}
