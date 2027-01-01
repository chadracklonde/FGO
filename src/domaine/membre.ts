import type { AuNomDe } from "./assistance";
import { ajouterMois, formatDate, moisDe } from "./mois";
import { lireMontant } from "./montants";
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

/** `pour`, `assistance` : dernière exemption décidée au nom du Directeur exécutif. */
export interface Membre extends AuNomDe {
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
  /** Suspension ou sortie : suit le statut. */
  sansCotisation: Periode[];
  /** Mois exemptés par le Directeur exécutif. */
  exemptions?: Periode[];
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
  /** Déjà enregistré avant la mise en service : seul cas où l'adhésion peut différer du tarif. */
  ancien: boolean;
  /** Adhésion payée par un ancien membre, en dollars, telle qu'elle est tapée. */
  adhesionPayee: string;
}

export const FICHE_VIDE: SaisieFiche = {
  type: "personne", nom: "", postnom: "", prenom: "", lieuNaissance: "", dateNaissance: "", sexe: "", etatCivil: "", profession: "", etudes: "",
  adresse: "", telephone: "", email: "", province: "", nationalite: "Congolaise", qualite: "", categorieId: "", statut: "actif", situations: [],
  dateAdhesion: "", premierMoisDu: "", declarationLue: false, dateSignature: "", ancien: false, adhesionPayee: "",
};

/**
 * Montant d'adhésion porté par une nouvelle fiche, en cents. Un nouveau membre paie le tarif de sa catégorie ;
 * un autre montant n'est accepté que pour un membre déjà enregistré avant la mise en service.
 */
export function adhesionALInscription(f: Pick<SaisieFiche, "ancien" | "adhesionPayee">, tarifCents: number): number {
  if (!f.ancien) return tarifCents;
  const cents = lireMontant(f.adhesionPayee, "USD");
  if (cents === null) throw new Error("Montant d'adhésion illisible");
  return cents;
}

export const premierMoisApresAdhesion = (dateSolde: string): Mois => ajouterMois(moisDe(dateSolde), 1);

export function estMineur(dateNaissance: string, aLaDate: string): boolean {
  const majorite = `${Number(dateNaissance.slice(0, 4)) + 18}${dateNaissance.slice(4)}`;
  return aLaDate < majorite;
}

export function manquesDIdentite(f: Pick<SaisieFiche, "type" | "nom" | "prenom" | "dateNaissance">, aujourdhui: string): string[] {
  const manque: string[] = [];
  if (!f.nom.trim()) manque.push("le nom");
  if (!f.prenom.trim() && f.type === "personne") manque.push("le prénom");
  if (f.dateNaissance > aujourdhui) manque.push("une date de naissance passée");
  return manque;
}

export function manquesDeLaFiche(f: SaisieFiche, aujourdhui: string, miseEnService: string): string[] {
  const manque = manquesDIdentite(f, aujourdhui);
  if (!f.categorieId) manque.push("la catégorie");
  if (!f.declarationLue) manque.push("la déclaration");
  if (f.ancien && !miseEnService) manque.push("la date de mise en service, à régler par l'administrateur technique");
  else if (f.ancien) {
    if (lireMontant(f.adhesionPayee, "USD") === null) manque.push("le montant d'adhésion déjà payé");
    if (!f.dateAdhesion) manque.push("la date d'adhésion");
    else if (f.dateAdhesion > aujourdhui) manque.push("une date d'adhésion passée");
    else if (f.dateAdhesion >= miseEnService) manque.push(`une date d'adhésion antérieure au ${formatDate(miseEnService)}`);
  }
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
