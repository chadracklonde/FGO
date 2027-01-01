import { doc, getDocFromServer } from "firebase/firestore";
import { db } from "./firebase";

/** Lit une copie publique sur le serveur, jamais dans le cache : une carte a pu être désactivée depuis. */
export async function lirePublic<T>(collection: "cartes" | "recus_publics", code: string): Promise<T | null> {
  const s = await getDocFromServer(doc(db, collection, code));
  return s.exists() ? (s.data() as T) : null;
}
