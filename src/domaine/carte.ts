import type { Association } from "./association";
import { estMineur, nomComplet, type Membre } from "./membre";

/** Ce que voit la personne qui scanne une carte. La situation n'y figure jamais. */
export interface CartePublique {
  numero: string;
  nom?: string;
  photo?: string;
  dateAdhesion?: string;
  categorie?: string;
  historique?: { date: string; cents: number }[];
  resteCents?: number;
  /** Jour du calcul du reste, qui n'est pas mis à jour entre deux versements. */
  resteAu?: string;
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
  historique: { date: string; cents: number }[];
  resteCents: number;
  photo: string | null;
  aujourdhui: string;
}): CartePublique {
  const { membre: m, association: { publique: p } } = d;
  const protege = estProtege(m, d.aujourdhui);
  return {
    numero: m.numero,
    ...(p.nom && { nom: nomComplet(m) }),
    ...(p.photo && !protege && d.photo && { photo: d.photo }),
    ...(p.date && d.dateAdhesion && { dateAdhesion: d.dateAdhesion }),
    ...(p.categorie && { categorie: d.categorie }),
    ...(p.historique && !protege && { historique: d.historique }),
    ...(p.reste && !protege && { resteCents: d.resteCents, resteAu: d.aujourdhui }),
    active: m.statut === "actif",
  };
}

/** Partie de la copie publique que chaque versement met à jour. */
export function partVivante(c: CartePublique): Pick<CartePublique, "historique" | "resteCents" | "resteAu"> {
  return {
    ...(c.historique && { historique: c.historique }),
    ...(c.resteCents !== undefined && { resteCents: c.resteCents, resteAu: c.resteAu }),
  };
}

export type EtatDeCarte = "avalider" | "aimprimer" | "imprimee";

export const etatDeCarte = (code: string, d: { validations_cartes: { code: string }[]; impressions_cartes: { code: string }[] }): EtatDeCarte =>
  !d.validations_cartes.some((v) => v.code === code) ? "avalider" : d.impressions_cartes.some((i) => i.code === code) ? "imprimee" : "aimprimer";

export const carteAProposer = (membreId: string, adhesionSoldee: boolean, cartes: Pick<CarteMembre, "membreId" | "active">[]): boolean =>
  adhesionSoldee && !cartes.some((c) => c.membreId === membreId && c.active);
