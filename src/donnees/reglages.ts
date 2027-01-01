import { doc, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { ecrireEnLigne } from "./envoi";
import { db } from "./firebase";

export type Reglage = "etats" | "retenues" | "agents" | "seuils" | "etiquettes" | "aide";

/** Suit un réglage de `parametres`. Un document absent donne les valeurs de départ ; null tant que rien n'est arrivé. */
export function useParametre<T>(id: Reglage, lire: (d: Record<string, unknown>) => T, actif = true): T | null {
  const [d, setD] = useState<Record<string, unknown> | null>(null);
  useEffect(() => (actif ? onSnapshot(doc(db, "parametres", id), (s) => setD(s.data() ?? {})) : undefined), [id, actif]);
  return d && lire(d);
}

/** Administration technique, Président pour le seuil, ou secrétaire administratif pour les étiquettes, avec internet. Le journal garde les anciennes valeurs. */
export const enregistrerParametre = (uid: string, id: Reglage, avant: object, apres: object): Promise<void> =>
  ecrireEnLigne({ uid, action: "paramètres modifiés", objet: `parametres/${id}`, avant: { ...avant } }, (lot) => lot.set(doc(db, "parametres", id), { ...apres }));
