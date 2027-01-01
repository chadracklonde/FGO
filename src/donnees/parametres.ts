import { doc, runTransaction } from "firebase/firestore";
import { ELEMENTS_PUBLICS, ASSOCIATION_DE_DEPART, type Association } from "../domaine/association";
import type { CartePublique } from "../domaine/carte";
import { CATEGORIES_DE_DEPART } from "../domaine/tarifs";
import type { Utilisateur } from "../domaine/roles";
import type { Categorie } from "../domaine/types";
import { ecrireEnLigne, inscrire, nouvelId } from "./envoi";
import { db } from "./firebase";

/** Crée l'identité à compléter et les cinq catégories si la base est vide. Administration, en ligne. */
export async function initialiserParametres(u: Pick<Utilisateur, "uid" | "role">): Promise<void> {
  const association = doc(db, "parametres", "association");
  await runTransaction(db, async (t) => {
    if ((await t.get(association)).exists()) return;
    t.set(association, ASSOCIATION_DE_DEPART);
    for (const { id, ...c } of CATEGORIES_DE_DEPART) t.set(doc(db, "categories", id), c);
    inscrire(t, nouvelId(), { uid: u.uid, action: "paramètres de départ créés", objet: "parametres/association" }, u.role === "superadmin" ? "Première ouverture de l'application" : "");
  });
}

/** Enregistre seulement les champs changés. Le journal garde les anciennes valeurs, sauf l'image du logo. */
export async function enregistrerAssociation(uid: string, avant: Association, champs: Partial<Association>): Promise<void> {
  const change = (Object.keys(champs) as (keyof Association)[]).filter((k) => JSON.stringify(champs[k]) !== JSON.stringify(avant[k]));
  if (!change.length) return;
  await ecrireEnLigne(
    {
      uid,
      action: "paramètres modifiés",
      objet: "parametres/association",
      avant: Object.fromEntries(change.filter((k) => k !== "logo").map((k) => [k, avant[k] ?? null])),
    },
    (lot) => lot.set(doc(db, "parametres", "association"), Object.fromEntries(change.map((k) => [k, champs[k]])), { merge: true }),
  );
}

/** Une catégorie se désactive, elle ne se supprime pas. */
export const enregistrerCategorie = (uid: string, avant: Categorie | null, { id, ...c }: Categorie): Promise<void> =>
  ecrireEnLigne(
    { uid, action: avant ? "catégorie modifiée" : "catégorie créée", objet: `categories/${id}`, detail: c.nom, ...(avant && { avant: { nom: avant.nom, active: avant.active, tarifs: avant.tarifs } }) },
    (lot) => lot.set(doc(db, "categories", id), c),
  );

/** Les règles d'accès lisent au plus vingt documents par lot : cinq cartes à la fois. */
const CARTES_PAR_LOT = 5;

/**
 * Enregistre ce que la page publique montre, puis réécrit la copie de chaque carte.
 * Une coupure laisse `copiesARefaire` : il suffit d'enregistrer à nouveau.
 */
export async function enregistrerPublique(uid: string, publique: Association["publique"], copies: { code: string; copie: CartePublique }[], avant: Association): Promise<void> {
  const association = doc(db, "parametres", "association");
  await ecrireEnLigne(
    { uid, action: "page publique réglée", objet: "parametres/association", avant: { publique: avant.publique }, detail: `Masqué : ${Object.entries(publique).filter(([, v]) => !v).map(([k]) => ELEMENTS_PUBLICS[k as keyof Association["publique"]].toLowerCase()).join(", ") || "rien"}` },
    (lot) => lot.set(association, { publique, copiesARefaire: true }, { merge: true }),
  );
  for (let i = 0; i < copies.length; i += CARTES_PAR_LOT)
    await ecrireEnLigne({ uid, action: "copies publiques des cartes en cours", objet: "parametres/association" }, (lot) => {
      for (const { code, copie } of copies.slice(i, i + CARTES_PAR_LOT)) lot.set(doc(db, "cartes", code), copie);
    });
  await ecrireEnLigne({ uid, action: "copies publiques des cartes refaites", objet: "parametres/association" }, (lot) => lot.update(association, { copiesARefaire: false }));
}
