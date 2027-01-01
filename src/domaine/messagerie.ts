import type { Compte } from "./administration";
import type { Role } from "./roles";

/** À montrer dans la messagerie : le cahier des charges demande d'en informer les utilisateurs. */
export const AVERTISSEMENT = "Les messages ne sont pas chiffrés de bout en bout : la personne qui administre la base de données peut les lire.";

/** Fiche de l'annuaire interne. Les comptes eux-mêmes ne se lisent que par le super administrateur. */
export interface Personne {
  uid: string;
  nom: string;
  email: string;
  role: Role | null;
  actif: boolean;
}

/** Fiches à écrire pour que l'annuaire suive les comptes. */
export function ecartsDAnnuaire(comptes: Compte[], annuaire: Personne[]): Personne[] {
  const connues = new Map(annuaire.map((p) => [p.uid, p]));
  return comptes
    .map((c): Personne => ({ uid: c.id, nom: c.nom, email: c.email, role: c.role, actif: c.actif && c.role !== null }))
    .filter((p) => {
      const a = connues.get(p.uid);
      return !a || a.nom !== p.nom || a.email !== p.email || a.role !== p.role || a.actif !== p.actif;
    });
}

export interface Conversation {
  id: string;
  type: "duo" | "groupe";
  /** Vide pour une conversation à deux. */
  titre: string;
  membres: string[];
  creePar?: string;
  dernierLe: number;
  dernierPar: string;
}

export interface Message {
  id: string;
  texte: string;
  par: string;
  le: number;
}

export interface Sujet {
  id: string;
  titre: string;
  texte: string;
  par: string;
  creeLe: number;
  dernierLe: number;
  dernierPar: string;
}

export type Reponse = Message;

/** Instant de la dernière lecture de chaque conversation et de chaque sujet. */
export type Lectures = Record<string, number>;

export const idDuo = (a: string, b: string): string => [a, b].sort().join("_");

export const nonLu = (x: { id: string; dernierLe: number; dernierPar: string }, lectures: Lectures, uid: string): boolean =>
  x.dernierPar !== uid && x.dernierLe > (lectures[x.id] ?? 0);

export const LONGUEUR_MAXIMALE = 4000;

export const controlerMessage = (texte: string): string[] =>
  !texte.trim() ? ["Écrivez un message."] : texte.length > LONGUEUR_MAXIMALE ? ["Le message dépasse 4 000 caractères."] : [];

export const controlerSujet = (titre: string, texte: string): string[] => [...(titre.trim() ? [] : ["Donnez un titre au sujet."]), ...controlerMessage(texte)];

export const controlerGroupe = (titre: string, membres: string[]): string[] => [
  ...(titre.trim() ? [] : ["Donnez un nom au groupe."]),
  ...(new Set(membres).size >= 2 ? [] : ["Choisissez au moins une autre personne."]),
];
