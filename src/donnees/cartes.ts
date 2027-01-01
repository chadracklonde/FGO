import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { CarteMembre, CartePublique } from "../domaine/carte";
import type { Membre } from "../domaine/membre";
import { aujourdhui } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { codeAleatoire, envoyerLot, exigerConnexion } from "./envoi";
import { db } from "./firebase";

/** Crée la carte et sa copie publique. Elle attend la validation du Directeur exécutif. */
export function preparerCarte(u: Utilisateur, m: Membre, copie: CartePublique): CarteMembre {
  const carte: CarteMembre = { code: codeAleatoire(), membreId: m.id, active: true, delivreeLe: aujourdhui() };
  const { code, ...donnees } = carte;
  void envoyerLot(
    { uid: u.uid, action: "carte préparée", objet: `membres/${m.id}`, resume: `Carte ${m.numero}` },
    (lot) => {
      lot.set(doc(db, "cartes_membres", code), { ...donnees, creePar: u.uid, le: serverTimestamp() });
      lot.set(doc(db, "cartes", code), copie);
    },
  );
  return carte;
}

export function validerCarte(u: Utilisateur, c: CarteMembre, numero: string): void {
  void envoyerLot(
    { uid: u.uid, action: "carte validée", objet: `membres/${c.membreId}`, resume: `Validation de la carte ${numero}` },
    (lot) => lot.set(doc(db, "validations_cartes", c.code), { par: u.uid, le: serverTimestamp(), absenceDirecteur: u.role === "secretaire_general" }),
  );
}

/** Carte perdue ou retirée : son code QR n'est plus valable. Une nouvelle carte peut ensuite être préparée. */
export function desactiverCarte(u: Utilisateur, c: CarteMembre, numero: string): void {
  void envoyerLot(
    { uid: u.uid, action: "carte désactivée", objet: `membres/${c.membreId}`, resume: `Désactivation de la carte ${numero}` },
    (lot) => {
      lot.update(doc(db, "cartes_membres", c.code), { active: false });
      lot.update(doc(db, "cartes", c.code), { active: false });
    },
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
