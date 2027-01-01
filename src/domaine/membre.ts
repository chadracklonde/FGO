import { ajouterMois, moisDe } from "./mois";
import type { Periode } from "./repartition";
import type { Mois } from "./types";

export type Statut = "actif" | "suspendu" | "sorti";
export const SITUATIONS = ["Orphelin", "Veuf ou veuve", "Commerçant", "Autre"];
export const STATUTS: Record<Statut, string> = { actif: "Actif", suspendu: "Suspendu", sorti: "Sorti" };

/** Somme reçue avant la mise en service : notée sur la fiche, sans recette ni reçu. */
export interface Reprise {
  type: "adhesion" | "cotisation";
  cents: number;
  date: string;
}

export interface Membre {
  id: string;
  numero: string;
  annee: number;
  type: "personne" | "groupe";
  nom: string;
  postnom: string;
  prenom: string;
  lieuNaissance: string;
  dateNaissance: string | null;
  sexe: string;
  etatCivil: string;
  profession: string;
  etudes: string;
  adresse: string;
  telephone: string;
  email: string;
  province: string;
  nationalite: string;
  qualite: string;
  statut: Statut;
  situations: string[];
  categories: { categorieId: string; depuis: Mois }[];
  /** Montant de l'adhésion au moment de l'inscription. */
  adhesionCents: number;
  dateAdhesion: string | null;
  /** Vide : mois qui suit le solde de l'adhésion. */
  premierMoisDu: Mois | null;
  sansCotisation: Periode[];
  declarationLe: string | null;
  /** Repris de l'ancienne liste : son adhésion est considérée comme payée. */
  ancien: boolean;
  reprises: Reprise[];
  creePar: string;
}

export interface SaisieFiche {
  type: Membre["type"];
  nom: string;
  postnom: string;
  prenom: string;
  lieuNaissance: string;
  dateNaissance: string;
  sexe: string;
  etatCivil: string;
  profession: string;
  etudes: string;
  adresse: string;
  telephone: string;
  email: string;
  province: string;
  nationalite: string;
  qualite: string;
  categorieId: string;
  statut: Statut;
  situations: string[];
  dateAdhesion: string;
  premierMoisDu: string;
  declarationLue: boolean;
  dateSignature: string;
}

export const FICHE_VIDE: SaisieFiche = {
  type: "personne", nom: "", postnom: "", prenom: "", lieuNaissance: "", dateNaissance: "", sexe: "", etatCivil: "", profession: "", etudes: "",
  adresse: "", telephone: "", email: "", province: "", nationalite: "Congolaise", qualite: "", categorieId: "", statut: "actif", situations: [],
  dateAdhesion: "", premierMoisDu: "", declarationLue: false, dateSignature: "",
};

export const premierMoisApresAdhesion = (dateSolde: string): Mois => ajouterMois(moisDe(dateSolde), 1);

export function estMineur(dateNaissance: string, aLaDate: string): boolean {
  const majorite = `${Number(dateNaissance.slice(0, 4)) + 18}${dateNaissance.slice(4)}`;
  return aLaDate < majorite;
}

export function manquesDeLaFiche(f: SaisieFiche, aujourdhui: string): string[] {
  const manque: string[] = [];
  if (!f.nom.trim()) manque.push("le nom");
  if (!f.prenom.trim() && f.type === "personne") manque.push("le prénom");
  if (f.dateNaissance && f.dateNaissance > aujourdhui) manque.push("une date de naissance passée");
  if (!f.categorieId) manque.push("la catégorie");
  if (!f.declarationLue) manque.push("la déclaration");
  return manque;
}

type Noms = Pick<Membre, "nom" | "postnom" | "prenom">;

export const nomComplet = (m: Noms): string => [m.nom.toUpperCase(), m.postnom, m.prenom].map((x) => x.trim()).filter(Boolean).join(" ");

export const initiales = (m: Noms): string => nomComplet(m).split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

export const civilite = (m: Pick<Membre, "sexe" | "type">): string =>
  m.type === "groupe" ? "" : m.sexe === "Féminin" ? "Mme " : m.sexe === "Masculin" ? "M. " : "";

export const numeroDeFiche = (m: Pick<Membre, "numero" | "annee">): string => `${m.numero}/${m.annee}`;

/** Un membre suspendu ou sorti ne doit pas de cotisation à partir du mois donné. */
export function changerStatut(m: Pick<Membre, "statut" | "sansCotisation">, statut: Statut, mois: Mois): Pick<Membre, "statut" | "sansCotisation"> {
  const ouverte = m.statut !== "actif";
  if (statut === "actif")
    return {
      statut,
      sansCotisation: !ouverte ? m.sansCotisation : m.sansCotisation.flatMap((p) => (p.a !== null ? [p] : p.de >= mois ? [] : [{ de: p.de, a: ajouterMois(mois, -1) }])),
    };
  return { statut, sansCotisation: ouverte ? m.sansCotisation : [...m.sansCotisation, { de: mois, a: null }] };
}
