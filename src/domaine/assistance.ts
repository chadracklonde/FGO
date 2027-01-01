import type { Compte } from "./administration";
import { LIBELLES, lireRole, type Utilisateur } from "./roles";

/** Action du super administrateur au nom d'une autre personne. Son auteur réel reste dans `par`. */
export interface Assistance {
  /** Identifiant de la ligne du journal. */
  id: string;
  par: string;
  pour: string;
  pourNom: string;
  motif: string;
  action: string;
  objet: string;
  /** Le super administrateur était déjà l'auteur de la saisie sur laquelle il décide. */
  propre: boolean;
  le: number;
}

/** Ajouté à un document écrit au nom d'une autre personne. */
export interface AuNomDe {
  pour?: string;
  assistance?: string;
}

export type Portee = "membres" | "finances" | "agents" | "projets" | "inventaire" | "admin";

/** Qui lit la trace : les mêmes personnes que l'objet. */
export function porteeDe(objet: string): Portee {
  if (/^(membres|versements)\//.test(objet)) return "membres";
  if (/^(depenses|ecritures|mouvements|comptages|budgets|exercices|dons|donateurs|comptes_speciaux|virements)\//.test(objet)) return "finances";
  if (/^(agents|paies|conges|remunerations)\//.test(objet)) return "agents";
  if (/^(biens|sorties|inventaires)\//.test(objet)) return "inventaire";
  return /^(projets|activites|demandes_financement|rapports)\//.test(objet) ? "projets" : "admin";
}

/** Comptes au nom desquels le super administrateur peut agir. `permis` : ceux dont le rôle permet l'action. */
export const assistables = (comptes: Compte[], permis: ((x: Utilisateur) => boolean) | null): Utilisateur[] =>
  comptes
    .flatMap((c): Utilisateur[] => (c.actif && c.role && c.role !== "superadmin" ? [{ uid: c.id, nom: c.nom, email: c.email, role: lireRole(c.role)!, actif: true, remplacantJusquau: c.remplacantJusquau }] : []))
    .filter((x) => !permis || permis(x))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

export const nomEtRole = (x: Utilisateur): string => `${x.nom}, ${LIBELLES[x.role]}`;
