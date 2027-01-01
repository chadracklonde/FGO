import { collection, doc, documentId, getDocsFromServer, limit, onSnapshot, orderBy, query, serverTimestamp, startAfter, Timestamp, where, type WhereFilterOp, type QuerySnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import { COLLECTIONS_SAUVEGARDEES } from "../domaine/administration";
import { aujourdhui } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { ecrireEnLigne, exigerConnexion, nouvelId } from "./envoi";
import { db } from "./firebase";

/** Parts de collections que les règles ouvrent au chargé des projets et à la chargée genre. */
export const PARTS: Record<"projets" | "aides" | "rapports", [champ: string, op: WhereFilterOp, valeur: unknown]> = { projets: ["projetId", ">", ""], aides: ["aide", "==", true], rapports: ["cible", "==", "rapports"] };

/**
 * Suit une collection. `tri` : champ d'instant, du plus récent au plus ancien. Sans nom, rien n'est lu.
 * `part` : ne lit que ces documents, quand le rôle n'a pas droit à toute la collection.
 */
export function useListe<T>(nom: string | null, tri?: string, nombre?: number, part?: keyof typeof PARTS): { liste: T[] | undefined; erreur: boolean } {
  const [etat, setEtat] = useState<{ liste: T[] | undefined; erreur: boolean }>({ liste: undefined, erreur: false });
  useEffect(
    () =>
      nom === null ? undefined : onSnapshot(
        query(collection(db, nom), ...(part ? [where(...PARTS[part])] : []), ...(tri ? [orderBy(tri, "desc")] : []), ...(nombre ? [limit(nombre)] : [])),
        (s) => setEtat({ liste: s.docs.map((d) => ({ ...Object.fromEntries(Object.entries(d.data({ serverTimestamps: "estimate" })).map(([k, v]) => [k, v instanceof Timestamp ? v.toMillis() : v])), id: d.id }) as T), erreur: false }),
        () => setEtat((e) => ({ ...e, erreur: true })),
      ),
    [nom, tri, nombre, part],
  );
  return etat;
}

/** La série d'un appareil retiré n'est plus acceptée par le serveur, ni jamais réattribuée. */
export const retirerAppareil = (uid: string, serie: string): Promise<void> =>
  ecrireEnLigne({ uid, action: "appareil retiré", objet: `appareils/${serie}`, detail: `Série ${serie}` }, (lot) => lot.update(doc(db, "appareils", serie), { retire: true }));

const PAR_PAGE = 200;

/** Lit toutes les données sur le serveur. Une seule lecture qui échoue annule la sauvegarde : pas de fichier incomplet. */
export async function sauvegarder(u: Utilisateur, avancer: (texte: string) => void): Promise<{ nom: string; contenu: string[] }> {
  exigerConnexion();
  const jour = aujourdhui();
  const contenu = [`{"format":"sauvegarde-fgo","version":1,"faiteLe":${JSON.stringify(new Date().toISOString())},"donnees":{`];
  let documents = 0;
  const aLire = [...COLLECTIONS_SAUVEGARDEES];
  for (let i = 0; i < aLire.length; i++) {
    const nom = aLire[i]!;
    contenu.push(`${i ? "," : ""}\n${JSON.stringify(nom)}:{`);
    let dernier: string | null = null;
    let premier = true;
    for (;;) {
      avancer(`Lecture des données : ${documents} éléments`);
      const s: QuerySnapshot = await getDocsFromServer(query(collection(db, nom), orderBy(documentId()), ...(dernier ? [startAfter(dernier)] : []), limit(PAR_PAGE)));
      for (const d of s.docs) {
        contenu.push(`${premier ? "" : ","}\n${JSON.stringify(d.id)}:${JSON.stringify(d.data(), (_, v) => (v && typeof v === "object" && "seconds" in v && "nanoseconds" in v ? new Date(v.seconds * 1000 + v.nanoseconds / 1e6).toISOString() : v))}`);
        premier = false;
      }
      documents += s.size;
      if (nom === "sujets") aLire.push(...s.docs.map((d) => `sujets/${d.id}/reponses`));
      if (s.size < PAR_PAGE) break;
      dernier = s.docs.at(-1)!.id;
    }
    contenu.push("}");
  }
  contenu.push("}}\n");
  const id = nouvelId();
  await ecrireEnLigne({ uid: u.uid, action: "sauvegarde téléchargée", objet: `sauvegardes/${id}`, detail: `${documents} éléments` }, (lot) =>
    lot.set(doc(db, "sauvegardes", id), { par: u.uid, parNom: u.nom, le: serverTimestamp(), documents }));
  return { nom: `sauvegarde-fgo-${jour}.json`, contenu };
}
