import type { AuNomDe } from "./assistance";
import type { Association } from "./association";
import type { EtatDuMembre } from "./cotisant";
import { estMineur, nomComplet, type Membre } from "./membre";
import { memePersonne } from "./recherche";
import type { Mois } from "./types";

/** État d'un mois de cotisation, sans montant. */
export interface MoisPublic {
  mois: Mois;
  etat: "paye" | "partiel" | "du";
}

/** Ce que voit la personne qui scanne une carte. La situation n'y figure jamais. */
export interface CartePublique {
  numero?: string;
  nom?: string;
  photo?: string;
  dateAdhesion?: string;
  categorie?: string;
  historique?: MoisPublic[];
  resteCents?: number;
  /** Jour du calcul de l'historique et du reste, qui ne changent pas entre deux versements. */
  resteAu?: string;
  /** Absente, ou fausse si la mention « Carte valable » est masquée. */
  mention?: false;
  active: boolean;
}

export interface CarteMembre {
  code: string;
  membreId: string;
  active: boolean;
  delivreeLe: string;
}

/** Sans date de naissance, l'âge est inconnu : la personne est protégée comme un mineur. */
export const estProtege = (m: Pick<Membre, "type" | "dateNaissance">, jour: string): boolean =>
  m.type === "personne" && (!m.dateNaissance || estMineur(m.dateNaissance, jour));

const CHAMPS_PROTEGES = ["photo", "historique", "resteCents", "resteAu"] as const;

/** Champs à retirer de la copie publique quand la correction d'une fiche fait d'un membre une personne protégée. */
export function champsARetirer(avant: Pick<Membre, "type" | "dateNaissance">, apres: Pick<Membre, "type" | "dateNaissance">, jour: string): readonly (keyof CartePublique)[] {
  const change = avant.type !== apres.type || avant.dateNaissance !== apres.dateNaissance;
  return change && estProtege(apres, jour) ? CHAMPS_PROTEGES : [];
}

export function copiePublique(d: {
  membre: Membre;
  association: Association;
  categorie: string;
  dateAdhesion: string | null;
  historique: MoisPublic[];
  resteCents: number;
  photo: string | null;
  aujourdhui: string;
}): CartePublique {
  const { membre: m, association: { publique: p } } = d;
  const protege = estProtege(m, d.aujourdhui);
  return {
    ...(p.numero && { numero: m.numero }),
    ...(p.nom && { nom: nomComplet(m) }),
    ...(p.photo && !protege && d.photo && { photo: d.photo }),
    ...(p.date && d.dateAdhesion && { dateAdhesion: d.dateAdhesion }),
    ...(p.categorie && { categorie: d.categorie }),
    ...(p.historique && !protege && { historique: d.historique }),
    ...(p.reste && !protege && { resteCents: d.resteCents }),
    ...((p.reste || p.historique) && !protege && { resteAu: d.aujourdhui }),
    ...(!p.valable && { mention: false as const }),
    active: m.statut === "actif",
  };
}

/**
 * Ce qu'une modification de la fiche change dans la copie publique. Seules les différences sont écrites :
 * un appareil hors ligne n'y remet pas une information masquée entre-temps.
 */
export function copieModifiee(avant: CartePublique, apres: CartePublique, m: Membre, modifie: Membre, jour: string): { ecrire: Partial<CartePublique>; retirer: (keyof CartePublique)[] } {
  const ecrire = Object.fromEntries(Object.entries(apres).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(avant[k as keyof CartePublique]))) as Partial<CartePublique>;
  if (apres.resteAu && (ecrire.historique || ecrire.resteCents !== undefined)) ecrire.resteAu = apres.resteAu;
  const disparus = (Object.keys(avant) as (keyof CartePublique)[]).filter((k) => !(k in apres));
  return { ecrire, retirer: [...new Set([...champsARetirer(m, modifie, jour), ...disparus])] };
}

/** Mois de l'année en cours, payés d'avance compris. */
export const historiquePublic = (e: Pick<EtatDuMembre, "mois">, moisCourant: Mois): MoisPublic[] =>
  e.mois.filter((m) => m.mois.slice(0, 4) === moisCourant.slice(0, 4)).map(({ mois, etat }) => ({ mois, etat }));

/** Partie de la copie publique que chaque versement met à jour. */
export function partVivante(c: CartePublique): Pick<CartePublique, "categorie" | "historique" | "resteCents" | "resteAu"> {
  return {
    // Un changement de catégorie prévu pour un mois à venir arrive ainsi sur la page publique.
    ...(c.categorie && { categorie: c.categorie }),
    ...(c.historique && { historique: c.historique }),
    ...(c.resteCents !== undefined && { resteCents: c.resteCents }),
    ...(c.resteAu && { resteAu: c.resteAu }),
  };
}

/** Qui a validé la carte. Le nom et le titre manquent sur les validations les plus anciennes. */
export interface Validation extends AuNomDe {
  par?: string;
  le?: number;
  absenceDirecteur?: boolean;
  nom?: string;
  fonction?: string;
}

/** Image de signature ou de sceau, avec la personne qui signe. */
export interface ImageSignee {
  image: string;
  signataire?: string;
  fonction?: string;
  parNom?: string;
  le?: number;
}

/**
 * `propre` : signature enregistrée par la personne qui a validé. `ancienne` : image unique du Directeur exécutif,
 * d'avant les signatures personnelles ; elle ne sert pas sous le nom d'une autre personne.
 */
export function choisirSignature(v: Validation, propre: ImageSignee | null, ancienne: ImageSignee | null): ImageSignee | null {
  if (propre || !ancienne || v.absenceDirecteur || /^secr/i.test(ancienne.fonction ?? "")) return propre;
  return !v.nom || !ancienne.signataire || memePersonne(v.nom, ancienne.signataire) ? ancienne : null;
}

/** Nom et titre imprimés sur la carte. Une carte non validée garde la ligne à signer, sans nom. */
export function signataireDeLaCarte(v: Validation | undefined, image?: ImageSignee | null): { nom?: string; fonction?: string } {
  const nom = v?.nom ?? image?.signataire;
  const fonction = v?.fonction ?? image?.fonction ?? (v?.absenceDirecteur ? "Secrétaire général" : undefined);
  return { ...(nom && { nom }), ...(fonction && { fonction }) };
}

export type EtatDeCarte = "avalider" | "aimprimer" | "imprimee";

export const etatDeCarte = (code: string, d: { validations_cartes: { code: string }[]; impressions_cartes: { code: string }[] }): EtatDeCarte =>
  !d.validations_cartes.some((v) => v.code === code) ? "avalider" : d.impressions_cartes.some((i) => i.code === code) ? "imprimee" : "aimprimer";

export const carteAProposer = (membreId: string, adhesionSoldee: boolean, cartes: Pick<CarteMembre, "membreId" | "active">[]): boolean =>
  adhesionSoldee && !cartes.some((c) => c.membreId === membreId && c.active);
