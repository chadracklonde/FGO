import { doc, getDocFromServer, updateDoc } from "firebase/firestore";
import type { DetailDeDon, DetailDeVersement } from "../domaine/publique";
import { db } from "./firebase";

/** Lit une copie publique sur le serveur, jamais dans le cache : une carte a pu être désactivée depuis. */
export async function lirePublic<T>(collection: "cartes" | "recus_publics", code: string): Promise<T | null> {
  const s = await getDocFromServer(doc(db, collection, code));
  return s.exists() ? (s.data() as T) : null;
}

/**
 * Ajoute le détail à la copie publique d'un reçu, dans un envoi à part, juste après le sien. Les règles le comparent aux données réelles.
 * S'il est refusé, par exemple parce que la fiche a été corrigée ailleurs, le reçu reste valable et garde la page courte.
 */
export function publierDetail(code: string, detail: DetailDeVersement | DetailDeDon): void {
  void updateDoc(doc(db, "recus_publics", code), { detail: { ...detail } }).catch(() => {});
}
