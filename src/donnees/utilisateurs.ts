import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, inMemoryPersistence, sendPasswordResetEmail, setPersistence } from "firebase/auth";
import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import type { Role, Utilisateur } from "../domaine/roles";
import { auth, configuration, db, emulateurs } from "./firebase";

/** Suit le compte connecté. Rend null si aucun rôle n'est enregistré pour lui. */
export function suivreUtilisateur(uid: string, suite: (u: Utilisateur | null) => void, erreur: () => void): () => void {
  return onSnapshot(
    doc(db, "utilisateurs", uid),
    (s) => {
      if (s.exists()) suite({ uid, ...(s.data() as Omit<Utilisateur, "uid">) });
      else if (!s.metadata.fromCache) suite(null);
      else erreur();
    },
    () => suite(null),
  );
}

/**
 * Crée un compte sans déconnecter le super admin (seconde instance Firebase),
 * puis envoie à la personne le lien qui lui permet de choisir son mot de passe.
 */
export async function creerCompte(email: string, nom: string, role: Role): Promise<void> {
  const seconde = initializeApp(configuration, "creation-" + Date.now());
  try {
    const a = getAuth(seconde);
    if (emulateurs) connectAuthEmulator(a, "http://127.0.0.1:9099", { disableWarnings: true });
    await setPersistence(a, inMemoryPersistence);
    const provisoire = Array.from(crypto.getRandomValues(new Uint8Array(24)), (o) => o.toString(16).padStart(2, "0")).join("");
    const { user } = await createUserWithEmailAndPassword(a, email, provisoire);
    await setDoc(doc(db, "utilisateurs", user.uid), { nom, email, role, actif: true, remplacantJusquau: null });
  } finally {
    await deleteApp(seconde);
  }
  await sendPasswordResetEmail(auth, email);
}

export const modifierCompte = (uid: string, champs: Partial<Pick<Utilisateur, "nom" | "role" | "actif" | "remplacantJusquau">>): Promise<void> =>
  updateDoc(doc(db, "utilisateurs", uid), champs);
