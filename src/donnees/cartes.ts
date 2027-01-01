import { doc, getDoc, serverTimestamp, setDoc, type WriteBatch } from "firebase/firestore";
import type { CarteMembre, CartePublique } from "../domaine/carte";
import type { Membre } from "../domaine/membre";
import { aujourdhui } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { codeAleatoire, envoyerLot, exigerConnexion } from "./envoi";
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
      lot.update(doc(db, "cartes", perdue.code), { active: false });
      poserCarte(lot, u, m.id, copie);
    },
  );
}

/** Chaque impression va au journal. Seule celle d'une carte validée la fait passer à « imprimée ». */
export function noterImpression(u: Utilisateur, c: CarteMembre, numero: string, signee: boolean, validee: boolean): void {
  void envoyerLot(
    { uid: u.uid, action: signee ? "carte imprimée avec signature et sceau" : validee ? "carte imprimée sans signature" : "carte imprimée sans validation", objet: `membres/${c.membreId}`, resume: `Impression de la carte ${numero}` },
    (lot) => { if (validee) lot.set(doc(db, "impressions_cartes", c.code), { par: u.uid, le: serverTimestamp(), signee }); },
  );
}

/** Images de la signature et du sceau : lisibles par le super admin et le Directeur exécutif seulement. */
export async function lireSignatures(): Promise<{ signature: string | null; sceau: string | null }> {
  const lire = async (id: string) => {
    const s = await getDoc(doc(db, "signatures", id)).catch(() => null);
    return s?.exists() ? (s.data().image as string) : null;
  };
  const [signature, sceau] = await Promise.all([lire("signature"), lire("sceau")]);
  return { signature, sceau };
}

export async function enregistrerSignature(id: "signature" | "sceau", image: string): Promise<void> {
  exigerConnexion();
  await setDoc(doc(db, "signatures", id), { image });
}
