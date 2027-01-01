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
  // Sans date de naissance, l'âge est inconnu : la personne est protégée comme un mineur.
  const protege = m.type === "personne" && (!m.dateNaissance || estMineur(m.dateNaissance, d.aujourdhui));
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

export const carteAProposer = (membreId: string, adhesionSoldee: boolean, cartes: Pick<CarteMembre, "membreId" | "active">[]): boolean =>
  adhesionSoldee && !cartes.some((c) => c.membreId === membreId && c.active);
