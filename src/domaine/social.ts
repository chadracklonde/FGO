import { etatActivite, type ValidationActivite } from "./projets";
import type { Devise } from "./types";

interface Signe {
  id: string;
  par: string;
  parNom: string;
  le: number;
}
export interface Beneficiaire {
  id: string;
  numero: string;
  nom: string;
  situation: string;
  dateNaissance: string | null;
  sexe: "" | "F" | "M";
  adresse: string;
  telephone: string;
  associationId: string | null;
  membreId: string | null;
  besoins: string;
  creePar: string;
  creeLe: number;
}
/** Les deux registres comptent chacun depuis 1 sur chaque appareil : le préfixe les distingue, sans changer les fiches déjà créées. */
export const numeroDeBeneficiaire = (b: { numero: string }): string => `BEN-${b.numero}`;
export const numeroDeDossier = (d: { numero: string }): string => `DOS-${d.numero}`;
export const SITUATIONS = ["Veuve ou veuf", "Orphelin", "Femme chef de ménage", "Autre"];
export type Suivi = Signe & { beneficiaireId: string; date: string; note: string };
export interface AssociationFeminine extends Signe {
  nom: string;
  membres: number;
  activite: string;
  referente: string;
  telephone: string;
  active: boolean;
}

export type Nature = "vivres" | "argent" | "scolarite" | "soins" | "autre";
export const NATURES: Record<Nature, string> = { vivres: "Vivres", argent: "Argent", scolarite: "Frais scolaires", soins: "Soins", autre: "Autre" };
/** Porte le numéro du bénéficiaire, jamais son nom : le comptable la lit. */
export interface Aide extends Signe {
  beneficiaireId: string;
  numero: string;
  date: string;
  nature: Nature;
  detail: string;
  montant: number;
  devise: Devise;
  projetId: string | null;
  /** Tirée d'un don en nature : aucune dépense. */
  enDon: boolean;
  remiseLe: string | null;
}
export type SaisieAide = Pick<Aide, "beneficiaireId" | "date" | "nature" | "enDon"> & { montant: number | null };
export const controlerAide = (s: SaisieAide): string[] => [
  ...(s.beneficiaireId ? [] : ["Choisissez le bénéficiaire."]),
  ...(s.date ? [] : ["La date manque."]),
  ...(s.montant ? [] : ["Indiquez la valeur."]),
  ...(s.enDon && s.nature === "argent" ? ["Un don en nature ne se remet pas en argent."] : []),
];

export type EtatAide = "a_demander" | "en_circuit" | "rejetee" | "a_remettre" | "remise";
export const ETATS_AIDE: Record<EtatAide, string> = {
  a_demander: "Attend la demande du comptable", en_circuit: "Attend son approbation", rejetee: "Dépense rejetée", a_remettre: "Approuvée, à remettre", remise: "Remise",
};
/** `demandee` : le comptable a enregistré la dépense, au même identifiant. */
export function etatAide(a: Pick<Aide, "enDon" | "remiseLe">, demandee: boolean, decision: { approuve: boolean } | undefined): EtatAide {
  if (a.remiseLe) return "remise";
  if (a.enDon) return "a_remettre";
  return decision ? (decision.approuve ? "a_remettre" : "rejetee") : demandee ? "en_circuit" : "a_demander";
}

export type TypeAccompagnement = "activite" | "ecoute" | "famille" | "reunion";
export const TYPES_ACCOMPAGNEMENT: Record<TypeAccompagnement, string> = { activite: "Appui à une activité", ecoute: "Écoute et orientation", famille: "Accompagnement de famille", reunion: "Réunion" };
export type Accompagnement = Signe & { associationId: string | null; type: TypeAccompagnement; date: string; participantes: number; compteRendu: string; rang: number };
export type TypeFormation = "formation" | "sensibilisation";
export const TYPES_FORMATION: Record<TypeFormation, string> = { formation: "Formation", sensibilisation: "Sensibilisation" };
export type Formation = Signe & { theme: string; type: TypeFormation; date: string; lieu: string; femmes: number; hommes: number; rang: number };

/** Le Directeur exécutif valide les accompagnements et les formations. Les dossiers sensibles n'entrent pas dans ce circuit. */
export type ActiviteSociale = "accompagnements" | "formations";
export type ValidationSociale = ValidationActivite & { genre: ActiviteSociale };
/** Une activité renvoyée ne compte pas tant qu'elle n'est pas corrigée. */
export const sansLesRenvoyees = <T extends { id: string; rang: number }>(liste: T[], validations: Pick<ValidationSociale, "id" | "valide" | "rang">[]): T[] =>
  liste.filter((x) => etatActivite(x, validations.find((v) => v.id === x.id)) !== "renvoyee");

export interface DossierSensible {
  id: string;
  numero: string;
  type: "enfant" | "famille";
  nom: string;
  motif: string;
  tuteur: string;
  ouvertLe: string;
  closLe: string | null;
  notes: { date: string; texte: string; parNom: string }[];
  creePar: string;
  creeLe: number;
}

/** Ce qui s'affiche d'un dossier avant son ouverture : ni nom, ni motif. */
export type DossierInscrit = Pick<DossierSensible, "id" | "numero" | "type" | "ouvertLe" | "closLe">;

/** Nombre entier saisi, vide compris comme zéro. */
export const lireEntier = (t: string): number | null => (/^\d{0,6}$/.test(t.trim()) ? Number(t.trim()) : null);

export interface StatistiquesSociales {
  annee: number;
  personnes: number;
  associations: number;
  aides: number;
  enfants: number;
  familles: number;
  dossiersOuverts: number;
  femmesAccompagnees: number;
  femmesFormees: number;
  hommesFormes: number;
}
export interface DonneesSociales {
  beneficiaires: { id: string }[];
  associations: { active: boolean }[];
  aides: { remiseLe: string | null }[];
  accompagnements: { date: string; participantes: number }[];
  formations: { date: string; femmes: number; hommes: number }[];
  dossiers: Pick<DossierSensible, "type" | "ouvertLe" | "closLe">[];
}

const somme = <T,>(liste: T[], f: (x: T) => number) => liste.reduce((t, x) => t + f(x), 0);

/** Chiffres que le Président lit : aucun nom, aucun motif. */
export function statistiquesSociales(d: DonneesSociales, annee: number): StatistiquesSociales {
  const de = (date: string | null) => !!date?.startsWith(`${annee}-`);
  const enCours = d.dossiers.filter((x) => !x.closLe);
  const formations = d.formations.filter((x) => de(x.date));
  return {
    annee,
    personnes: d.beneficiaires.length,
    associations: d.associations.filter((x) => x.active).length,
    aides: d.aides.filter((x) => de(x.remiseLe)).length,
    enfants: enCours.filter((x) => x.type === "enfant").length,
    familles: enCours.filter((x) => x.type === "famille").length,
    dossiersOuverts: d.dossiers.filter((x) => de(x.ouvertLe)).length,
    femmesAccompagnees: somme(d.accompagnements.filter((x) => de(x.date)), (x) => x.participantes),
    femmesFormees: somme(formations, (x) => x.femmes),
    hommesFormes: somme(formations, (x) => x.hommes),
  };
}

/** Indicateurs de genre et de protection d'une période. Une personne venue deux fois compte deux fois. */
export function indicateursSociaux(d: DonneesSociales, de: string, a: string): Record<string, number> {
  const dans = (date: string) => date >= de && date <= a;
  return {
    "Femmes accompagnées": somme(d.accompagnements.filter((x) => dans(x.date)), (x) => x.participantes),
    "Associations actives": d.associations.filter((x) => x.active).length,
    "Participants aux formations": somme(d.formations.filter((x) => dans(x.date)), (x) => x.femmes + x.hommes),
    "Dont femmes": somme(d.formations.filter((x) => dans(x.date)), (x) => x.femmes),
    "Dossiers de protection suivis": d.dossiers.filter((x) => x.ouvertLe <= a && (!x.closLe || x.closLe >= de)).length,
  };
}
