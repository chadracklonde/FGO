import { useSyncExternalStore } from "react";
import type { Utilisateur } from "../domaine/roles";

export interface AssistanceEnCours {
  pour: Utilisateur;
  motif: string;
}
type Permis = (x: Utilisateur) => boolean;

interface Etat {
  uid: string;
  /** Le compte ouvert est celui du super administrateur : chacune de ses écritures demande un motif. */
  secours: boolean;
  /** Pourquoi il intervient. */
  motif: string;
  enCours: AssistanceEnCours | null;
  /** Droit qu'une action vient de demander, sans personne choisie qui l'ait. */
  attendu: Permis | null;
  /** Une écriture vient d'être arrêtée faute de motif. */
  motifManque: boolean;
}

const VIDE: Etat = { uid: "", secours: false, motif: "", enCours: null, attendu: null, motifManque: false };

// Gardé en mémoire seulement : un rechargement ou un autre compte repart sans motif ni personne choisie.
let etat = VIDE;
const abonnes = new Set<() => void>();
function poser(e: Etat) {
  etat = e;
  abonnes.forEach((f) => f());
}
const de = (uid: string) => (etat.uid === uid ? etat : { ...VIDE, uid });

/** À l'ouverture d'un compte. */
export const ouvrirSession = (u: Pick<Utilisateur, "uid" | "role"> | null): void => poser(u ? { ...de(u.uid), secours: u.role === "superadmin" } : VIDE);

export const definirAssistance = (uid: string, enCours: AssistanceEnCours | null): void => {
  const e = de(uid);
  poser({ ...e, motif: enCours?.motif ?? e.motif, enCours, attendu: null, motifManque: false });
};

export const definirMotif = (uid: string, motif: string): void => poser({ ...de(uid), motif: motif.trim(), motifManque: false });

export const assistanceDe = (uid: string): AssistanceEnCours | null => (etat.uid === uid ? etat.enCours : null);

/** Motif à écrire au journal. Vide pour tout autre compte ; sans motif, l'écriture du super administrateur s'arrête ici. `automatique` : mise à jour que l'application fait d'elle-même. */
export function motifDIntervention(uid: string, automatique?: string): string | undefined {
  const e = de(uid);
  if (!e.secours) return undefined;
  const motif = automatique || e.enCours?.motif || e.motif;
  if (motif) return motif;
  poser({ ...e, motifManque: true });
  throw new Error("Écrivez d'abord pourquoi vous intervenez, en haut de l'écran, puis recommencez.");
}

export function useAssistance(uid: string): Omit<Etat, "uid"> {
  const e = useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => etat);
  return e.uid === uid ? e : VIDE;
}

/** Personne dont le nom et le titre vont sur les documents. Celui du super administrateur n'y va jamais. */
export function auNom(u: Utilisateur): Utilisateur {
  return u.role === "superadmin" ? assistanceDe(u.uid)?.pour ?? { ...u, nom: "Assistance technique" } : u;
}

/** Lance une décision ou un acte qui porte un nom. Le super administrateur doit d'abord choisir une personne qui en a le droit. */
export function agir(u: Utilisateur, permis: Permis, action: () => void): void {
  const a = assistanceDe(u.uid);
  if (u.role !== "superadmin" || (a && permis(a.pour))) return action();
  poser({ ...de(u.uid), enCours: a, attendu: permis });
}
