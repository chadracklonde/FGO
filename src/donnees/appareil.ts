import { doc, getDocFromServer, runTransaction, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { formatNumero, serieSuivante } from "../domaine/numeros";
import { configuration, db } from "./firebase";

interface Appareil {
  serie: string;
  recu: number;
  membre: number;
}

const cle = (uid: string) => `fgo:appareil:${configuration.projectId}:${uid}`;

export function lireAppareil(uid: string): Appareil | null {
  const t = localStorage.getItem(cle(uid));
  return t ? (JSON.parse(t) as Appareil) : null;
}

/** Réserve en ligne une nouvelle série pour cet appareil. */
export async function enregistrerAppareil(uid: string): Promise<{ serie: string }> {
  const deja = lireAppareil(uid);
  if (deja) return deja;
  const serie = await runTransaction(db, async (t) => {
    const compteur = doc(db, "compteurs", "series");
    const actuel = await t.get(compteur);
    const suivante = serieSuivante(actuel.exists() ? (actuel.data().derniere as string) : null);
    t.set(doc(db, "appareils", suivante), { uid, creeLe: serverTimestamp() });
    t.set(compteur, { derniere: suivante });
    return suivante;
  });
  const appareil: Appareil = lireAppareil(uid) ?? { serie, recu: 0, membre: 0 };
  localStorage.setItem(cle(uid), JSON.stringify(appareil));
  return appareil;
}

/** Prend le prochain numéro de l'appareil et le réserve dans le lot, ce qui interdit les doublons. */
export function prochainNumero(lot: WriteBatch, uid: string, type: "recu" | "membre", pour: string): string {
  const a = lireAppareil(uid);
  if (!a) throw new Error("Cet appareil n'a pas encore de série de numéros. Connectez-le à internet.");
  a[type]++;
  localStorage.setItem(cle(uid), JSON.stringify(a));
  const numero = formatNumero(a.serie, a[type]);
  reserverNumero(lot, type, numero, pour);
  return numero;
}

/** Réserve un numéro déjà attribué, quand une saisie refusée est renvoyée. */
export function reserverNumero(lot: WriteBatch, type: "recu" | "membre", numero: string, pour: string): void {
  lot.set(doc(db, "numeros", `${type}_${numero}`), { type, numero, serie: numero.split("-")[0], pour });
}

/** Vrai si le serveur connaît déjà ce numéro. Hors ligne, il est supposé libre : le serveur tranchera. */
export async function numeroPris(type: "recu" | "membre", numero: string): Promise<boolean> {
  return (await getDocFromServer(doc(db, "numeros", `${type}_${numero}`)).catch(() => null))?.exists() ?? false;
}
