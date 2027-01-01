import { doc, runTransaction, setDoc } from "firebase/firestore";
import { ASSOCIATION_DE_DEPART, type Association } from "../domaine/association";
import { CATEGORIES_DE_DEPART } from "../domaine/tarifs";
import type { Categorie } from "../domaine/types";
import { exigerConnexion } from "./envoi";
import { db } from "./firebase";

/** Crée l'identité à compléter et les cinq catégories si la base est vide. Super admin, en ligne. */
export async function initialiserParametres(): Promise<void> {
  const association = doc(db, "parametres", "association");
  await runTransaction(db, async (t) => {
    if ((await t.get(association)).exists()) return;
    t.set(association, ASSOCIATION_DE_DEPART);
    for (const { id, ...c } of CATEGORIES_DE_DEPART) t.set(doc(db, "categories", id), c);
  });
}

export async function enregistrerAssociation(a: Association): Promise<void> {
  exigerConnexion();
  await setDoc(doc(db, "parametres", "association"), a);
}

/** Une catégorie se désactive, elle ne se supprime pas. */
export async function enregistrerCategorie({ id, ...c }: Categorie): Promise<void> {
  exigerConnexion();
  await setDoc(doc(db, "categories", id), c);
}
