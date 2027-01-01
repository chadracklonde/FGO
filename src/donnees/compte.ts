import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, signOut, updatePassword } from "firebase/auth";
import { aller } from "../composants/Route";
import { exigerConnexion } from "./envoi";
import { auth } from "./firebase";

const code = (e: unknown) => (e as { code?: string }).code ?? "";

/** Le lien part si le compte existe. Un compte absent n'est pas signalé. */
export async function envoyerLien(mail: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, mail);
  } catch (e) {
    if (code(e) === "auth/user-not-found") return;
    if (code(e) === "auth/network-request-failed") throw new Error("Pas de connexion. Réessayez quand le réseau revient.");
    if (code(e) === "auth/too-many-requests") throw new Error("Trop d'essais. Attendez quelques minutes avant de recommencer.");
    throw new Error("Le lien n'a pas pu être envoyé. Réessayez plus tard.");
  }
}

export async function changerMotDePasse(actuel: string, nouveau: string): Promise<void> {
  exigerConnexion();
  const u = auth.currentUser!;
  try {
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, actuel));
    await updatePassword(u, nouveau);
  } catch (e) {
    if (["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"].includes(code(e))) throw new Error("Le mot de passe actuel est incorrect.");
    if (code(e) === "auth/weak-password") throw new Error("Le nouveau mot de passe est trop simple.");
    if (code(e) === "auth/too-many-requests") throw new Error("Trop d'essais. Attendez quelques minutes avant de recommencer.");
    throw new Error("Le mot de passe n'a pas pu être changé. Vérifiez la connexion et réessayez.");
  }
}

export async function seDeconnecter(): Promise<void> {
  await signOut(auth);
  aller("/");
}
