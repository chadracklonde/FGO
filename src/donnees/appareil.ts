import { signOut } from "firebase/auth";
import { clearIndexedDbPersistence, doc, getDocFromServer, onSnapshot, runTransaction, serverTimestamp, terminate, updateDoc, type WriteBatch } from "firebase/firestore";
import { nomDAppareil } from "../domaine/administration";
import { formatNumero, serieSuivante } from "../domaine/numeros";
import { auth, configuration, db } from "./firebase";
import { lireSaisies, retirerSaisie } from "./rejets";

/** Chaque type a sa propre suite de numéros sur l'appareil. */
export type TypeDeNumero = "recu" | "membre" | "depense" | "agent" | "service" | "beneficiaire" | "dossier" | "don" | "bien";

type Appareil = { serie: string } & Record<"recu" | "membre", number> & Partial<Record<TypeDeNumero, number>>;

const cle = (uid: string) => `fgo:appareil:${configuration.projectId}:${uid}`;

export function lireAppareil(uid: string): Appareil | null {
  const t = localStorage.getItem(cle(uid));
  return t ? (JSON.parse(t) as Appareil) : null;
}

/** Après une remise à zéro, l'appareil garde sa série et reprend ses numéros à 1. Une même remise ne compte qu'une fois. */
export function reprendreAUn(uid: string, remiseLe: number): void {
  const vue = `fgo:remise:${configuration.projectId}:${uid}`;
  if (localStorage.getItem(vue) === String(remiseLe)) return;
  const a = lireAppareil(uid);
  if (a) localStorage.setItem(cle(uid), JSON.stringify({ serie: a.serie, recu: 0, membre: 0 }));
  localStorage.setItem(vue, String(remiseLe));
}

const demandes = new Map<string, Promise<{ serie: string }>>();

/** Réserve en ligne une nouvelle série pour cet appareil. Deux appels rapprochés partagent la même demande. */
export function enregistrerAppareil(uid: string): Promise<{ serie: string }> {
  const d = demandes.get(uid) ?? reserverSerie(uid).finally(() => demandes.delete(uid));
  demandes.set(uid, d);
  return d;
}

async function reserverSerie(uid: string): Promise<{ serie: string }> {
  const deja = lireAppareil(uid);
  if (deja) return deja;
  const serie = await runTransaction(db, async (t) => {
    const compteur = doc(db, "compteurs", "series");
    const actuel = await t.get(compteur);
    const suivante = serieSuivante(actuel.exists() ? (actuel.data().derniere as string) : null);
    t.set(doc(db, "appareils", suivante), { uid, creeLe: serverTimestamp(), nom: nomDAppareil(navigator.userAgent) });
    t.set(compteur, { derniere: suivante });
    return suivante;
  });
  const appareil: Appareil = lireAppareil(uid) ?? { serie, recu: 0, membre: 0 };
  localStorage.setItem(cle(uid), JSON.stringify(appareil));
  return appareil;
}

const UNE_HEURE = 3600_000;

/** Signale la présence de l'appareil, une fois par heure au plus, et prévient s'il a été retiré par un administrateur. */
export function surveillerAppareil(serie: string, retire: () => void): () => void {
  const appareil = doc(db, "appareils", serie);
  let signale = 0;
  return onSnapshot(appareil, (s) => {
    if (!s.exists() || s.metadata.fromCache || s.metadata.hasPendingWrites) return;
    if (s.data().retire) return retire();
    const vu = Math.max(s.data().vu?.toMillis?.() ?? 0, signale);
    if (Date.now() - vu < UNE_HEURE) return;
    signale = Date.now();
    void updateDoc(appareil, { vu: serverTimestamp(), nom: nomDAppareil(navigator.userAgent) }).catch(() => {});
  }, () => {});
}

/** Efface de l'appareil retiré sa série et toutes les données, puis recharge l'application. */
export async function viderAppareil(uid: string): Promise<void> {
  localStorage.removeItem(cle(uid));
  localStorage.removeItem("fgo:synchro:" + uid);
  lireSaisies(uid).forEach((s) => retirerSaisie(s.id));
  await signOut(auth).catch(() => {});
  await terminate(db).catch(() => {});
  await clearIndexedDbPersistence(db).catch(() => {});
  location.assign("/");
}

/** Prend le prochain numéro de l'appareil et le réserve dans le lot, ce qui interdit les doublons. */
export function prochainNumero(lot: WriteBatch, uid: string, type: TypeDeNumero, pour: string): string {
  const a = lireAppareil(uid);
  if (!a) throw new Error("Cet appareil n'a pas encore de série de numéros. Connectez-le à internet.");
  const suivant = (a[type] ?? 0) + 1;
  a[type] = suivant;
  localStorage.setItem(cle(uid), JSON.stringify(a));
  const numero = formatNumero(a.serie, suivant);
  reserverNumero(lot, type, numero, pour);
  return numero;
}

/** Réserve un numéro déjà attribué, quand une saisie refusée est renvoyée. */
export function reserverNumero(lot: WriteBatch, type: TypeDeNumero, numero: string, pour: string): void {
  lot.set(doc(db, "numeros", `${type}_${numero}`), { type, numero, serie: numero.split("-")[0], pour });
}

/** Vrai si le serveur connaît déjà ce numéro. Hors ligne, il est supposé libre : le serveur tranchera. */
export async function numeroPris(type: TypeDeNumero, numero: string): Promise<boolean> {
  return (await getDocFromServer(doc(db, "numeros", `${type}_${numero}`)).catch(() => null))?.exists() ?? false;
}
