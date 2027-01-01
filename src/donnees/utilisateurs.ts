import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, getAuth, inMemoryPersistence, setPersistence } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import type { Compte } from "../domaine/administration";
import { lireRole, type Role, type Utilisateur } from "../domaine/roles";
import { envoyerLien } from "./compte";
import { ecrireEnLigne, exigerConnexion } from "./envoi";
import { configuration, db, emulateurs } from "./firebase";

/** Suit le compte connecté. Rend null si aucun rôle n'est enregistré pour lui. */
export function suivreUtilisateur(uid: string, suite: (u: Utilisateur | null) => void, erreur: () => void): () => void {
  return onSnapshot(
    doc(db, "utilisateurs", uid),
    (s) => {
      if (s.exists()) suite({ uid, ...(s.data() as Omit<Utilisateur, "uid">), role: lireRole(s.data().role) as Role });
      else if (!s.metadata.fromCache) suite(null);
      else erreur();
    },
    () => suite(null),
  );
}

/**
 * Crée un compte sans rôle et sans déconnecter le super administrateur (seconde instance Firebase),
 * puis envoie à la personne le lien qui lui permet de choisir son mot de passe.
 */
export async function creerCompte(par: string, email: string, nom: string): Promise<void> {
  exigerConnexion();
  const seconde = initializeApp(configuration, "creation-" + Date.now());
  try {
    const a = getAuth(seconde);
    if (emulateurs) connectAuthEmulator(a, "http://127.0.0.1:9099", { disableWarnings: true });
    await setPersistence(a, inMemoryPersistence);
    const provisoire = Array.from(crypto.getRandomValues(new Uint8Array(24)), (o) => o.toString(16).padStart(2, "0")).join("");
    const { user } = await createUserWithEmailAndPassword(a, email, provisoire).catch((e) => {
      if (e.code === "auth/email-already-in-use") throw new Error("Un compte existe déjà pour cette adresse.");
      if (e.code === "auth/invalid-email") throw new Error("Cette adresse n'est pas valable.");
      throw e;
    });
    try {
      await ecrireEnLigne({ uid: par, action: "compte créé", objet: `utilisateurs/${user.uid}`, detail: email }, (lot) =>
        lot.set(doc(db, "utilisateurs", user.uid), { nom, email, role: null, actif: true, remplacantJusquau: null }));
    } catch (e) {
      // Sans fiche, l'adresse resterait prise par un compte que personne ne voit.
      await deleteUser(user).catch(() => {});
      throw e;
    }
  } finally {
    await deleteApp(seconde);
  }
  await envoyerLien(email).catch(() => { throw new Error("Le compte est créé, mais le lien de mot de passe n'est pas parti. Renvoyez-le depuis le compte."); });
}

type Champs = Partial<Pick<Utilisateur, "actif" | "remplacantJusquau">> & { role?: Role | null };

export const modifierCompte = (par: string, avant: Compte, champs: Champs): Promise<void> =>
  ecrireEnLigne(
    {
      uid: par,
      action: champs.actif === false ? "compte désactivé" : champs.actif ? "compte réactivé" : "compte modifié",
      objet: `utilisateurs/${avant.id}`,
      detail: avant.email,
      avant: Object.fromEntries(Object.keys(champs).map((k) => [k, avant[k as keyof Champs] ?? null])),
    },
    (lot) => lot.update(doc(db, "utilisateurs", avant.id), champs),
  );
