import { doc, getDoc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import type { Utilisateur } from "../domaine/roles";
import { envoyerLot } from "./envoi";
import { db } from "./firebase";

export interface Carnet {
  recuId: string;
  numeroCarnet: string;
  par: string;
  photo: boolean;
}

/** Ajoute au lot le numéro du carnet et, si elle est prise, la photo de la souche. */
export function poserCarnet(lot: WriteBatch, uid: string, recuId: string, numeroCarnet: string, image: string | null): void {
  lot.set(doc(db, "carnets", recuId), { numeroCarnet: numeroCarnet.trim(), par: uid, photo: image !== null, le: serverTimestamp() });
  if (image) lot.set(doc(db, "justificatifs", recuId), { image });
}

/** Impression impossible : le reçu électronique déjà enregistré passe au carnet. */
export function passerAuCarnet(u: Utilisateur, recu: { recuId: string; numero: string }, numeroCarnet: string, image: string | null): void {
  void envoyerLot(
    { uid: u.uid, action: "reçu passé au carnet", objet: `versements/${recu.recuId}`, resume: `Carnet n° ${numeroCarnet} pour ${recu.numero}`, donnees: { numeroCarnet } },
    (lot) => poserCarnet(lot, u.uid, recu.recuId, numeroCarnet, image),
  );
}

export function ajouterSouche(u: Utilisateur, c: Carnet, image: string): void {
  void envoyerLot(
    { uid: u.uid, action: "souche photographiée", objet: `versements/${c.recuId}`, resume: `Photo de souche, carnet n° ${c.numeroCarnet}` },
    (lot) => {
      lot.set(doc(db, "justificatifs", c.recuId), { image });
      lot.update(doc(db, "carnets", c.recuId), { photo: true });
    },
  );
}

export function verifierRecu(u: Utilisateur, c: Carnet): void {
  void envoyerLot(
    { uid: u.uid, action: "reçu vérifié", objet: `versements/${c.recuId}`, resume: `Vérification du carnet n° ${c.numeroCarnet}` },
    (lot) => lot.set(doc(db, "verifications", c.recuId), { par: u.uid, le: serverTimestamp(), absenceDirecteur: u.role === "secretaire_general" }),
  );
}

/** L'écart reste inscrit ; la correction passe par une annulation. */
export function signalerEcart(u: Utilisateur, c: Carnet, montantLu: number | null): void {
  void envoyerLot(
    { uid: u.uid, action: "écart signalé", objet: `versements/${c.recuId}`, resume: `Écart sur le carnet n° ${c.numeroCarnet}`, donnees: { montantLu } },
    (lot) => lot.set(doc(db, "ecarts", c.recuId), { par: u.uid, le: serverTimestamp(), absenceDirecteur: u.role === "secretaire_general", montantLu }),
  );
}

export async function lireSouche(recuId: string): Promise<string | null> {
  const s = await getDoc(doc(db, "justificatifs", recuId)).catch(() => null);
  return s?.exists() ? (s.data().image as string) : null;
}
