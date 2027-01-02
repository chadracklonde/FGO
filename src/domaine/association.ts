import { LIBELLES, type Utilisateur } from "./roles";
import { memePersonne } from "./recherche";

export interface Association {
  nom: string;
  sousTitre: string;
  /** Lieu où les documents sont établis. */
  lieu: string;
  adresse: string;
  telephone: string;
  email: string;
  /** Image du logo, ou vide pour le logo de l'application. */
  logo: string;
  /** AAAA-MM-JJ, ou vide tant que le super administrateur ne l'a pas réglée. */
  miseEnService: string;
  signataires: { nom: string; fonction: string; interim: boolean }[];
  /** Petit reste en francs qui compte comme payé. */
  seuilResteCdf: number;
  /** Ce que la page publique d'une carte montre. */
  publique: { nom: boolean; photo: boolean; date: boolean; historique: boolean; categorie: boolean; reste: boolean; numero: boolean; valable: boolean };
  /** Vrai tant que les copies publiques des cartes n'ont pas toutes suivi le dernier réglage. */
  copiesARefaire?: boolean;
}

export const ELEMENTS_PUBLICS: Record<keyof Association["publique"], string> = {
  nom: "Nom", photo: "Photo", date: "Date d'adhésion", historique: "Historique des cotisations", numero: "Numéro de carte",
  categorie: "Catégorie", valable: "Mention « Carte valable »", reste: "Reste à payer",
};

export const ASSOCIATION_DE_DEPART: Association = {
  nom: "Fondation Georges Okanda",
  sousTitre: "FGO asbl, Direction Exécutive",
  lieu: "Kindu",
  adresse: "",
  telephone: "",
  email: "",
  logo: "",
  miseEnService: "",
  signataires: [],
  seuilResteCdf: 500,
  publique: { nom: true, photo: true, date: true, historique: true, categorie: true, reste: true, numero: true, valable: true },
};

/** Complète des paramètres enregistrés avant l'ajout d'une option. */
export const lireAssociation = (d: Record<string, unknown>): Association => {
  const a = d as unknown as Partial<Association>;
  return { ...ASSOCIATION_DE_DEPART, ...a, publique: { ...ASSOCIATION_DE_DEPART.publique, ...a.publique } };
};

/** Texte imprimé au-dessus de la signature d'une carte. */
export const titreDuSignataire = (fonction: string | undefined): string =>
  !fonction || /^(le )?directeur ex[ée]cutif$/i.test(fonction.trim()) ? "Le Directeur Exécutif" : /^secrétaire général$/i.test(fonction.trim()) ? "Le Secrétaire Général" : fonction;

const TITRES = {
  directeur: { usuel: "Directeur exécutif", permis: /^Direct(eur|rice) [Ee]xécuti(f|ve)( a\.i\.)?$/ },
  secretaire_general: { usuel: "Secrétaire général", permis: /^Secrétaire [Gg]énérale?( a\.i\.)?$/ },
};

/** Titre sous lequel cette personne valide et signe. Les signataires de l'onglet Identité y ajoutent l'intérim ou le féminin, jamais le titre d'un autre rôle. */
export function titreDe(u: Pick<Utilisateur, "nom" | "role">, signataires: Association["signataires"]): string {
  const t = TITRES[u.role as keyof typeof TITRES];
  if (!t) return LIBELLES[u.role];
  const titres = signataires.filter((s) => memePersonne(s.nom, u.nom)).map(fonctionComplete);
  return titres.find((x) => t.permis.test(x)) ?? t.usuel;
}

export const fonctionComplete = (s: { fonction: string; interim: boolean }): string => s.fonction + (s.interim ? " a.i." : "");

/** Dès ce jour, plus de remise à zéro ni de suppression de masse, et la date ne change plus. Les règles font le même contrôle. */
export const estEnService = (a: Pick<Association, "miseEnService">, jour: string): boolean => !!dateDeMiseEnService(a) && dateDeMiseEnService(a) <= jour;

/** Date de mise en service, ou vide si elle manque ou si elle est mal saisie dans la console. */
export function dateDeMiseEnService(a: Pick<Association, "miseEnService">): string {
  const d: unknown = a.miseEnService;
  return typeof d === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d) ? d : "";
}
