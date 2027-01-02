import { ajouterMois, formatDate, nomLong } from "./mois";
import { formatUsd } from "./montants";
import type { Periode } from "./repartition";
import { ETATS_PROJET, type EtatProjet } from "./projets";
import { LIBELLES, type Role } from "./roles";

/** Compte tel que l'administration technique le voit : il peut ne pas encore avoir de rôle. */
export interface Compte {
  id: string;
  nom: string;
  email: string;
  role: Role | null;
  actif: boolean;
  remplacantJusquau: string | null;
}

export interface AppareilEnregistre {
  id: string;
  uid: string;
  creeLe: number;
  nom?: string;
  /** Dernière fois que l'appareil a joint le serveur, à une heure près. */
  vu?: number;
  retire?: boolean;
}

export interface LigneDeJournal {
  id: string;
  auteur: string;
  action: string;
  objet: string;
  date: number;
  avant?: Record<string, unknown>;
  detail?: string;
  /** Pourquoi le super administrateur est intervenu. */
  motif?: string;
  /** Documents qu'il a supprimés. */
  supprime?: string[];
}

export interface SauvegardeFaite {
  id: string;
  par: string;
  parNom: string;
  le: number;
  documents: number;
}

const COLLECTIONS_DU_LOT_1 = [
  "parametres", "categories", "membres", "photos", "versements", "ecritures", "carnets", "justificatifs", "annulations", "approbations", "refus_annulations",
  "verifications", "ecarts", "cartes_membres", "validations_cartes", "impressions_cartes", "assistances", "utilisateurs", "appareils", "journal",
] as const;

/** Les conversations et les lectures n'y sont pas : le super administrateur n'y a pas accès. Les réponses du forum suivent chaque sujet. */
export const COLLECTIONS_DU_LOT_2 = [
  "comptes", "rubriques", "exercices", "comptages", "budgets", "depenses", "decisions_depenses", "pieces", "mouvements", "demandes_finances", "decisions_finances", "etats_annuels",
  "agents", "remunerations", "photos_agents", "contrats", "conges", "agents_comptes", "avances", "paies", "approbations_paies", "refus_paies",
  "cartes_service", "validations_service", "impressions_service", "annuaire", "sujets",
] as const;

export const COLLECTIONS_DES_ORIENTATIONS = [
  "copies_comptages", "controles", "delegations", "avis_depenses", "avis_paies", "transmissions_budgets", "avis_budgets", "decisions_budgets",
  "projets", "activites", "validations_activites", "indicateurs", "mesures", "rapports", "depenses_rapports", "receptions_rapports", "demandes_financement", "avis_financements", "decisions_financements",
  "beneficiaires", "suivis", "associations_feminines", "aides", "pieces_aides", "decharges", "accompagnements", "formations", "validations_sociales", "statistiques_sociales",
  "proces_verbaux", "copies_conseil", "actes", "validations_actes", "courriers", "copies_courriers", "archives", "copies_archives",
  "donateurs", "dons", "pieces_dons", "achats", "biens", "sorties", "avis_sorties", "decisions_sorties", "inventaires", "pointages", "envois",
  "comptes_speciaux", "noms_comptes", "decisions_comptes", "virements", "decisions_virements", "pieces_virements", "pieces_recettes",
] as const;

/** Dossiers d'enfants et de familles : seuls la chargée genre et le Directeur exécutif les lisent. Ils ne vont dans aucune sauvegarde. */
export const COLLECTION_SENSIBLE = "dossiers_sensibles";

/** Les signatures, les copies publiques et les réservations de numéros n'y sont pas : elles se refont. */
export const COLLECTIONS_SAUVEGARDEES: readonly string[] = [...COLLECTIONS_DU_LOT_1, ...COLLECTIONS_DU_LOT_2, ...COLLECTIONS_DES_ORIENTATIONS];

export const TYPES_DACTION = ["Versements", "Fiches", "Cartes", "Finances", "Agents", "Projets", "Bénéficiaires", "Conseil", "Courrier", "Dons", "Inventaire", "Communication", "Messages", "Suppressions", "Paramètres"] as const;
export type TypeDAction = (typeof TYPES_DACTION)[number];

const TYPE_DE_LA_COLLECTION: Record<string, TypeDAction> = {
  versements: "Versements", membres: "Fiches",
  ecritures: "Finances", depenses: "Finances", mouvements: "Finances", comptes: "Finances", rubriques: "Finances", exercices: "Finances", comptages: "Finances", budgets: "Finances", comptes_speciaux: "Finances", virements: "Finances",
  projets: "Projets", activites: "Projets", indicateurs: "Projets", mesures: "Projets", rapports: "Projets", demandes_financement: "Projets",
  beneficiaires: "Bénéficiaires", suivis: "Bénéficiaires", associations_feminines: "Bénéficiaires", aides: "Bénéficiaires", accompagnements: "Bénéficiaires", formations: "Bénéficiaires", dossiers_sensibles: "Bénéficiaires",
  delegations: "Conseil", proces_verbaux: "Conseil", actes: "Conseil", courriers: "Courrier", archives: "Courrier",
  dons: "Dons", donateurs: "Dons", biens: "Inventaire", sorties: "Inventaire", inventaires: "Inventaire", envois: "Communication",
  agents: "Agents", conges: "Agents", avances: "Agents", paies: "Agents", cartes_service: "Cartes", messagerie: "Messages",
};

export function typeDAction(l: Pick<LigneDeJournal, "action" | "objet" | "supprime">): TypeDAction {
  if (l.supprime?.length) return "Suppressions";
  if (l.action.startsWith("carte")) return "Cartes";
  return TYPE_DE_LA_COLLECTION[l.objet.split("/")[0]!] ?? "Paramètres";
}

const CHAMPS: Record<string, string> = {
  nom: "nom", postnom: "postnom", prenom: "prénom", sexe: "sexe", lieuNaissance: "lieu de naissance", dateNaissance: "date de naissance", etatCivil: "état civil", profession: "profession",
  etudes: "études", province: "province", nationalite: "nationalité", qualite: "qualité", adresse: "adresse", telephone: "téléphone", email: "e-mail", declarationLe: "date de déclaration",
  statut: "statut", categories: "catégories", situations: "situations", sansCotisation: "mois sans cotisation", exemptions: "exemption", adhesionCents: "montant d'adhésion", dateAdhesion: "date d'adhésion", reprises: "sommes d'avant la mise en service", sousTitre: "sigle", lieu: "ville", miseEnService: "mise en service",
  signataires: "signataires", seuilResteCdf: "petit reste toléré", publique: "page publique", active: "catégorie active", tarifs: "tarifs", actif: "compte actif", role: "rôle", remplacantJusquau: "remplaçant jusqu'au",
  etat: "état", budget: "budget", lignes: "lignes du budget", ouverture: "solde de départ", ouvertLe: "ouvert le", taux: "taux", debut: "début", fin: "fin d'engagement", membreId: "fiche de membre liée",
};

const LISTES_LISIBLES = ["situations", "exemptions", "sansCotisation"];

function valeur(champ: string, v: unknown): string {
  if (v === null || v === "") return "vide";
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (champ === "adhesionCents") return formatUsd(Number(v));
  if (champ === "situations") return (v as string[]).join(", ") || "vide";
  if (champ === "exemptions" || champ === "sansCotisation") return (v as Periode[]).map((p) => `${nomLong(p.de).toLowerCase()}${p.a ? ` à ${nomLong(p.a).toLowerCase()}` : " sans date de fin"}`).join(", ") || "vide";
  if (champ === "role") return v === "ca_ecriture" ? "Conseil d'administration, modification (rôle supprimé)" : LIBELLES[v as Role] ?? String(v);
  if (champ === "etat") return ETATS_PROJET[v as EtatProjet]?.toLowerCase() ?? String(v).replaceAll("_", " ");
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDate(v) : String(v);
}

/** Champ sans libellé prévu : « seuilCents » devient « seuil cents ». */
const enMots = (champ: string): string => champ.replace(/([A-Z])/g, " $1").replaceAll("_", " ").toLowerCase();

export const decrireAvant = (avant: Record<string, unknown> | undefined): string =>
  Object.entries(avant ?? {})
    .map(([k, v]) => (CHAMPS[k] ?? enMots(k)) + (typeof v === "object" && v !== null && !LISTES_LISIBLES.includes(k) ? "" : `, ancienne valeur : ${valeur(k, v)}`))
    .join(" ; ");

export function dernierNumero(numeros: string[], serie: string): string | null {
  const rang = (n: string) => Number(n.split("-")[1]);
  return numeros.filter((n) => n.split("-")[0] === serie).reduce<string | null>((max, n) => (!max || rang(n) > rang(max) ? n : max), null);
}

export function nomDAppareil(agent: string): string {
  if (/iPhone/.test(agent)) return "iPhone";
  if (/iPad/.test(agent)) return "iPad";
  if (/Android/.test(agent)) return /Mobile/.test(agent) ? "Téléphone Android" : "Tablette Android";
  if (/Windows/.test(agent)) return "Ordinateur Windows";
  if (/Macintosh/.test(agent)) return "Ordinateur Mac";
  return /Linux|CrOS/.test(agent) ? "Ordinateur Linux" : "Navigateur";
}

/** Une sauvegarde par mois au moins. */
export const sauvegardeEnRetard = (derniere: string | null, jour: string): boolean => !derniere || ajouterMois(derniere.slice(0, 7), 1) + derniere.slice(7) < jour;
