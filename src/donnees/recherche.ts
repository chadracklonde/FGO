import { collection, getDocsFromCache, onSnapshot, type QuerySnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import type { Listes } from "../domaine/recherche-unique";
import { db } from "./firebase";
import { lireDoc } from "./magasin";

/** Au-delà, le serveur est tenu pour absent et la recherche se contente de l'appareil. */
export const ATTENTE = 10_000;

interface Etat {
  listes: Partial<Listes>;
  /** Listes confirmées par le serveur, ou refusées par lui. */
  recues: string[];
  refusees: string[];
}
const VIDE: Etat = { listes: {}, recues: [], refusees: [] };

/**
 * Écoute ces listes tant que les résultats sont affichés. Une liste qu'un autre écran ou l'accueil écoute déjà n'est pas relue,
 * et une liste quittée depuis moins de 30 minutes ne recharge que ses changements.
 */
export function useListesCherchees(noms: (keyof Listes)[], enLigne: boolean) {
  const [etat, setEtat] = useState(VIDE);
  const [lent, setLent] = useState(false);
  const cle = noms.join();
  useEffect(() => {
    if (!cle) return;
    let ouvert = true;
    const lire = (s: QuerySnapshot) => s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), id: d.id }));
    const avec = (liste: string[], nom: string) => (liste.includes(nom) ? liste : [...liste, nom]);
    const arrets = cle.split(",").map((nom) => {
      // Hors connexion, une liste jamais lue ne répondrait qu'après un long délai.
      if (!enLigne) void getDocsFromCache(collection(db, nom)).then((s) => ouvert && setEtat((x) => (nom in x.listes ? x : { ...x, listes: { ...x.listes, [nom]: lire(s) } })), () => {});
      return onSnapshot(collection(db, nom), { includeMetadataChanges: true },
        (s) => setEtat((x) => ({ ...x, listes: { ...x.listes, [nom]: lire(s) }, recues: s.metadata.fromCache ? x.recues : avec(x.recues, nom) })),
        () => setEtat((x) => ({ ...x, recues: avec(x.recues, nom), refusees: avec(x.refusees, nom) })));
    });
    const delai = setTimeout(() => setLent(true), ATTENTE);
    return () => {
      ouvert = false;
      clearTimeout(delai);
      arrets.forEach((f) => f());
      setEtat(VIDE);
      setLent(false);
    };
  }, [cle, enLigne]);
  const complet = noms.every((n) => etat.recues.includes(n));
  return { listes: etat.listes, incomplet: etat.refusees.length > 0, enCours: enLigne && !complet && !lent, sansReponse: enLigne && !complet && lent };
}
