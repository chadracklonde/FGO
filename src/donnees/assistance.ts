import { useSyncExternalStore } from "react";
import type { Utilisateur } from "../domaine/roles";

export interface AssistanceEnCours {
  pour: Utilisateur;
  motif: string;
}
type Permis = (x: Utilisateur) => boolean;

interface Etat {
  uid: string;
  enCours: AssistanceEnCours | null;
  /** Droit qu'une action vient de demander, sans personne choisie qui l'ait. */
  attendu: Permis | null;
}

// Gardé en mémoire seulement : un rechargement ou un autre compte repart sans personne choisie.
let etat: Etat = { uid: "", enCours: null, attendu: null };
const abonnes = new Set<() => void>();
function poser(e: Etat) {
  etat = e;
  abonnes.forEach((f) => f());
}

export const definirAssistance = (uid: string, enCours: AssistanceEnCours | null): void => poser({ uid, enCours, attendu: null });

export const assistanceDe = (uid: string): AssistanceEnCours | null => (etat.uid === uid ? etat.enCours : null);

export function useAssistance(uid: string): Omit<Etat, "uid"> {
  const e = useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => etat);
  return e.uid === uid ? e : { enCours: null, attendu: null };
}

/** Personne dont le nom et le titre vont sur les documents. Celui du super admin n'y va jamais. */
export function auNom(u: Utilisateur): Utilisateur {
  return u.role === "superadmin" ? assistanceDe(u.uid)?.pour ?? { ...u, nom: "Assistance technique" } : u;
}

/** Lance une décision ou un acte qui porte un nom. Le super admin doit d'abord choisir une personne qui en a le droit. */
export function agir(u: Utilisateur, permis: Permis, action: () => void): void {
  const a = assistanceDe(u.uid);
  if (u.role !== "superadmin" || (a && permis(a.pour))) return action();
  poser({ uid: u.uid, enCours: a, attendu: permis });
}
