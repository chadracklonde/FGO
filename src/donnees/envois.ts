import { doc, serverTimestamp } from "firebase/firestore";
import { CANAUX, type Envoi } from "../domaine/envois";
import type { Utilisateur } from "../domaine/roles";
import { auNom } from "./assistance";
import { envoyerLot } from "./envoi";
import { db } from "./firebase";

/** Note qu'un message est parti. L'envoi s'inscrit à la première confirmation. `deja` : personnes déjà confirmées. */
export function confirmerEnvoi(u: Utilisateur, e: Pick<Envoi, "id" | "genre" | "modele" | "texte" | "canal">, deja: string[], membreId: string): void {
  const { id, ...champs } = e;
  const confirmes = [...deja, membreId];
  void envoyerLot({ uid: u.uid, action: "message envoyé à un membre", objet: `envois/${id}`, resume: `${e.modele}, ${CANAUX[e.canal]}` }, (lot) => {
    const d = doc(db, "envois", id);
    if (deja.length) lot.update(d, { confirmes });
    else lot.set(d, { ...champs, confirmes, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });
  });
}
