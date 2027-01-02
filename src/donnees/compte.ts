import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, signOut, updatePassword } from "firebase/auth";
import { clearIndexedDbPersistence, terminate } from "firebase/firestore";
import { aller } from "../composants/Route";
import { exigerConnexion } from "./envoi";
import { auth, db } from "./firebase";
import { lireSaisies, resteAEnvoyer, retirerSaisie } from "./rejets";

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

const A_EFFACER = "fgo:effacer";

/** Attend l'envoi des saisies, quelques secondes au plus, et rend le nombre de celles qui restent sur l'appareil. */
export async function envoyerAvantDeSortir(uid: string): Promise<number> {
  const reste = () => lireSaisies(uid).filter((s) => s.etat === "attente").length;
  for (let i = 0; i < 40 && reste() && navigator.onLine; i++) await new Promise((r) => setTimeout(r, 200));
  return reste();
}

/** `effacer` : compte dont la copie locale disparaît avec la session, pour qui suit les enfants et les familles. */
export async function seDeconnecter(effacer?: string): Promise<void> {
  if (!effacer) {
    await signOut(auth);
    return aller("/");
  }
  // Écrit avant tout : si l'effacement échoue ou si la page se ferme, il reprend au prochain démarrage.
  localStorage.setItem(A_EFFACER, "1");
  localStorage.removeItem(`fgo:synchro:${effacer}`);
  lireSaisies(effacer).filter((s) => s.etat === "attente").forEach((s) => retirerSaisie(s.id));
  await signOut(auth);
  await terminate(db).catch(() => {});
  await effacerLaCopie();
  location.assign("/");
}

async function effacerLaCopie(): Promise<void> {
  // Un autre compte de cet appareil a des saisies à envoyer : l'effacement attend qu'elles soient parties.
  if (resteAEnvoyer()) return;
  try {
    await Promise.race([clearIndexedDbPersistence(db), new Promise((_, non) => setTimeout(non, 3000))]);
    localStorage.removeItem(A_EFFACER);
  } catch {
    // Un autre onglet garde la base ouverte : il se recharge, et le prochain démarrage reprend.
  }
}

/** Au démarrage, avant toute lecture. Les autres onglets se rechargent quand l'un d'eux efface la copie commune. */
export async function reprendreLEffacement(): Promise<void> {
  addEventListener("storage", (e) => { if (e.key === A_EFFACER && e.newValue) setTimeout(() => location.assign("/"), 1000); });
  if (localStorage.getItem(A_EFFACER)) await effacerLaCopie();
}
