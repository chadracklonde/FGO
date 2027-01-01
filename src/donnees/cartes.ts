import { arrayUnion, doc, getDoc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import type { CarteMembre, CartePublique } from "../domaine/carte";
import type { Membre } from "../domaine/membre";
import { aujourdhui } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { codeAleatoire, ecrireEnLigne, envoyerLot } from "./envoi";
import { db } from "./firebase";

function poserCarte(lot: WriteBatch, u: Utilisateur, membreId: string, copie: CartePublique): CarteMembre {
  const { code, ...donnees }: CarteMembre = { code: codeAleatoire(), membreId, active: true, delivreeLe: aujourdhui() };
  lot.set(doc(db, "cartes_membres", code), { ...donnees, creePar: u.uid, le: serverTimestamp() });
  lot.set(doc(db, "cartes", code), copie);
  return { code, ...donnees };
}

/** Crée la carte et sa copie publique. Elle attend la validation du Directeur exécutif. */
export function preparerCarte(u: Utilisateur, m: Membre, copie: CartePublique): CarteMembre {
  let carte!: CarteMembre;
  void envoyerLot({ uid: u.uid, action: "carte préparée", objet: `membres/${m.id}`, resume: `Carte ${m.numero}` }, (lot) => { carte = poserCarte(lot, u, m.id, copie); });
  return carte;
}

export function validerCarte(u: Utilisateur, c: CarteMembre, numero: string): void {
  void envoyerLot(
    { uid: u.uid, action: "carte validée", objet: `membres/${c.membreId}`, resume: `Validation de la carte ${numero}` },
    (lot) => lot.set(doc(db, "validations_cartes", c.code), { par: u.uid, le: serverTimestamp(), absenceDirecteur: u.role === "secretaire_general" }),
  );
}

/** Carte perdue : son code QR n'est plus valable, et une nouvelle carte est à valider. */
export function remplacerCarte(u: Utilisateur, perdue: CarteMembre, m: Membre, copie: CartePublique): void {
  void envoyerLot(
    { uid: u.uid, action: "carte perdue, remplacée", objet: `membres/${m.id}`, resume: `Remplacement de la carte ${m.numero}` },
    (lot) => {
      lot.update(doc(db, "cartes_membres", perdue.code), { active: false });
      // La copie publique d'une carte perdue ne garde aucune information sur le membre.
      lot.set(doc(db, "cartes", perdue.code), { active: false });
      poserCarte(lot, u, m.id, copie);
    },
  );
}

/** Chaque impression va au journal. Seule celle d'une carte validée la fait passer à « imprimée ». */
export function noterImpression(u: Utilisateur, c: CarteMembre, numero: string, signee: boolean, validee: boolean): void {
  void envoyerLot(
    { uid: u.uid, action: signee ? "carte imprimée avec signature et sceau" : validee ? "carte imprimée sans signature" : "carte imprimée sans validation", objet: `membres/${c.membreId}`, resume: `Impression de la carte ${numero}` },
    (lot) => { if (validee) lot.set(doc(db, "impressions_cartes", c.code), { par: u.uid, le: serverTimestamp(), signee, tirages: arrayUnion({ le: Date.now(), signee }) }, { merge: true }); },
  );
}

/** Image de signature ou de sceau, avec la personne qui signe. */
export interface ImageSignee {
  image: string;
  signataire?: string;
  fonction?: string;
  parNom?: string;
  le?: number;
}
export type TypeDImage = "signature" | "sceau";

/** Lisible par le super admin et le Directeur exécutif seulement. Rend null si l'image manque. */
export async function lireSignataire(id: TypeDImage): Promise<ImageSignee | null> {
  const s = await getDoc(doc(db, "signatures", id));
  if (!s.exists()) return null;
  const { le, ...d } = s.data();
  return { ...(d as ImageSignee), le: le?.toMillis?.() };
}

/** Pour l'impression : une image absente, ou hors de cet appareil, vaut null. */
export async function lireSignatures(): Promise<{ signature: string | null; sceau: string | null; fonction?: string }> {
  const [signature, sceau] = await Promise.all((["signature", "sceau"] as const).map((id) => lireSignataire(id).catch(() => null)));
  return { signature: signature?.image ?? null, sceau: sceau?.image ?? null, fonction: signature?.fonction };
}

export const enregistrerSignature = (u: Utilisateur, id: TypeDImage, image: string, s: { nom: string; fonction: string }): Promise<void> =>
  ecrireEnLigne({ uid: u.uid, action: `${id} enregistré${id === "signature" ? "e" : ""}`, objet: `signatures/${id}`, detail: `${s.nom}, ${s.fonction}` }, (lot) =>
    lot.set(doc(db, "signatures", id), { image, signataire: s.nom, fonction: s.fonction, par: u.uid, parNom: u.nom, le: serverTimestamp() }));

export const retirerSignature = (uid: string, id: TypeDImage): Promise<void> =>
  ecrireEnLigne({ uid, action: `${id} retiré${id === "signature" ? "e" : ""}`, objet: `signatures/${id}` }, (lot) => lot.delete(doc(db, "signatures", id)));
