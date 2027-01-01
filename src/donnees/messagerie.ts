import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { idDuo, type Conversation, type Personne, type Sujet } from "../domaine/messagerie";
import type { Utilisateur } from "../domaine/roles";
import { ecrireEnLigne, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

/** Le journal dit qu'une personne a écrit, sans dire à qui. */
const trace = (u: Utilisateur, action: string, resume: string, donnees: unknown) => ({ uid: u.uid, action, objet: "messagerie", resume, donnees });

const dernier = (u: Utilisateur) => ({ dernierLe: serverTimestamp(), dernierPar: u.uid });

/** Ne rien écrire ici : la conversation à deux naît avec son premier message, même si les deux personnes commencent hors ligne. */
export const ouvrirDuo = (u: Utilisateur, autre: string): Conversation => ({ id: idDuo(u.uid, autre), type: "duo", titre: "", membres: [u.uid, autre].sort(), dernierLe: 0, dernierPar: "" });

export function creerGroupe(u: Utilisateur, titre: string, autres: string[]): string {
  const id = nouvelId();
  const membres = [...new Set([u.uid, ...autres])];
  void envoyerLot(trace(u, "groupe créé", `Groupe ${titre.trim()}`, { titre, membres }), (lot) =>
    lot.set(doc(db, "conversations", id), { type: "groupe", titre: titre.trim(), membres, creePar: u.uid, ...dernier(u) }));
  return id;
}

/** Réservé à la personne qui a créé le groupe. Une personne ajoutée lit tout l'historique. */
export function modifierGroupe(u: Utilisateur, c: Conversation, titre: string, autres: string[]): void {
  const membres = [...new Set([u.uid, ...autres])];
  void envoyerLot(trace(u, "groupe modifié", `Groupe ${titre.trim()}`, { titre, membres }), (lot) => lot.update(doc(db, "conversations", c.id), { titre: titre.trim(), membres }));
}

/** Rend l'identifiant du message. */
export function envoyerMessage(u: Utilisateur, c: Conversation, texte: string): string {
  const id = nouvelId();
  void envoyerLot(trace(u, "message envoyé", "Message", { conversation: c.id, message: id, texte }), (lot) => {
    const conversation = doc(db, "conversations", c.id);
    if (c.type === "duo") lot.set(conversation, { type: "duo", titre: "", membres: c.membres, ...dernier(u) }, { merge: true });
    else lot.update(conversation, dernier(u));
    lot.set(doc(conversation, "messages", id), { texte: texte.trim(), par: u.uid, le: serverTimestamp() });
  });
  signaler(u.uid, "message", c.id);
  return id;
}

export function creerSujet(u: Utilisateur, titre: string, texte: string): string {
  const id = nouvelId();
  void envoyerLot(trace(u, "sujet créé", `Sujet ${titre.trim()}`, { sujet: id, message: id, texte }), (lot) =>
    lot.set(doc(db, "sujets", id), { titre: titre.trim(), texte: texte.trim(), par: u.uid, creeLe: serverTimestamp(), ...dernier(u) }));
  signaler(u.uid, "sujet", id);
  return id;
}

export function repondre(u: Utilisateur, s: Pick<Sujet, "id" | "titre">, texte: string): string {
  const id = nouvelId();
  void envoyerLot(trace(u, "réponse au forum", `Réponse : ${s.titre}`, { sujet: s.id, message: id, texte }), (lot) => {
    const sujet = doc(db, "sujets", s.id);
    lot.update(sujet, dernier(u));
    lot.set(doc(sujet, "reponses", id), { texte: texte.trim(), par: u.uid, le: serverTimestamp() });
  });
  signaler(u.uid, "sujet", s.id);
  return id;
}

/** `id` : conversation ou sujet. Sans ligne au journal. */
export const marquerLu = (uid: string, id: string): Promise<void> =>
  setDoc(doc(db, "lectures", uid), { vus: { [id]: serverTimestamp() } }, { merge: true }).catch(() => {});

/** Super admin, après un changement de compte. `ecarts` vient de `ecartsDAnnuaire`. */
export async function actualiserAnnuaire(uid: string, ecarts: Personne[]): Promise<void> {
  // Par dix : les règles relisent chaque compte, et un lot ne peut en relire que vingt.
  for (let i = 0; i < ecarts.length; i += 10)
    await ecrireEnLigne({ uid, action: "annuaire mis à jour", objet: "annuaire", automatique: "Mise à jour automatique" }, (lot) => {
      for (const { uid: id, ...p } of ecarts.slice(i, i + 10)) lot.set(doc(db, "annuaire", id), p);
    });
}
