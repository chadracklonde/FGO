import { arrayUnion, doc, getDoc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { choisirSignature, signataireDeLaCarte, type CarteMembre, type CartePublique, type ImageSignee, type Validation } from "../domaine/carte";
import type { Membre } from "../domaine/membre";
import { aujourdhui } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { auNom } from "./assistance";
import { codeAleatoire, decision, ecrireEnLigne, envoyerLot } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

function poserCarte(lot: WriteBatch, u: Utilisateur, membreId: string, copie: CartePublique): CarteMembre {
  const { code, ...donnees }: CarteMembre = { code: codeAleatoire(), membreId, active: true, delivreeLe: aujourdhui() };
  lot.set(doc(db, "cartes_membres", code), { ...donnees, creePar: u.uid, le: serverTimestamp() });
  lot.set(doc(db, "cartes", code), copie);
  signaler(u.uid, "carte", code);
  return { code, ...donnees };
}

/** Crée la carte et sa copie publique. Elle attend la validation du Directeur exécutif. */
export function preparerCarte(u: Utilisateur, m: Membre, copie: CartePublique): CarteMembre {
  let carte!: CarteMembre;
  void envoyerLot({ uid: u.uid, action: "carte préparée", objet: `membres/${m.id}`, resume: `Carte ${m.numero}` }, (lot) => { carte = poserCarte(lot, u, m.id, copie); });
  return carte;
}

/** `fonction` : titre de la personne qui valide, ou au nom de qui la carte est validée. Son nom et son titre restent avec la carte et s'impriment. */
export function validerCarte(u: Utilisateur, c: CarteMembre, numero: string, fonction: string): void {
  void envoyerLot(
    { uid: u.uid, action: "carte validée", objet: `membres/${c.membreId}`, resume: `Validation de la carte ${numero}` },
    (lot, lien) => lot.set(doc(db, "validations_cartes", c.code), { ...decision(u, lien), nom: auNom(u).nom, fonction }),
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

/** Rend null si l'image manque. */
export async function lireSignataire(id: string): Promise<ImageSignee | null> {
  const s = await getDoc(doc(db, "signatures", id));
  if (!s.exists()) return null;
  const { le, ...d } = s.data();
  return { ...(d as ImageSignee), le: le?.toMillis?.() };
}

/** Image unique du Directeur exécutif, d'avant les signatures personnelles. */
export const ANCIENNE_SIGNATURE = "signature";

/** Pour l'impression d'une carte validée : une image absente, interdite ou hors de cet appareil vaut null. */
export async function lireImages(v: Validation): Promise<{ signature: string | null; sceau: string | null; nom?: string; fonction?: string }> {
  const lire = (id: string | undefined) => (id ? lireSignataire(id).catch(() => null) : null);
  const [propre, sceau] = await Promise.all([lire(v.pour ?? v.par), lire("sceau")]);
  const signature = choisirSignature(v, propre, propre || v.absenceDirecteur ? null : await lire(ANCIENNE_SIGNATURE));
  return { signature: signature?.image ?? null, sceau: sceau?.image ?? null, ...signataireDeLaCarte(v, signature) };
}

/** Chacun enregistre la sienne, sous son nom. */
export const enregistrerSignature = (u: Utilisateur, image: string, fonction: string): Promise<void> =>
  ecrireEnLigne({ uid: u.uid, action: "signature enregistrée", objet: `signatures/${u.uid}`, detail: `${u.nom}, ${fonction}` }, (lot) =>
    lot.set(doc(db, "signatures", u.uid), { image, signataire: u.nom, fonction, par: u.uid, parNom: u.nom, le: serverTimestamp() }));

export const enregistrerSceau = (u: Utilisateur, image: string): Promise<void> =>
  ecrireEnLigne({ uid: u.uid, action: "sceau enregistré", objet: "signatures/sceau" }, (lot) =>
    lot.set(doc(db, "signatures", "sceau"), { image, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() }));

export const retirerSignature = (uid: string, type: "signature" | "sceau", ids: string[]): Promise<void> =>
  ecrireEnLigne({ uid, action: type === "sceau" ? "sceau retiré" : "signature retirée", objet: `signatures/${ids[0]}` }, (lot) => { for (const id of ids) lot.delete(doc(db, "signatures", id)); });
