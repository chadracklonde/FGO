import { collection, doc, getDocFromServer, serverTimestamp, waitForPendingWrites, writeBatch, type WriteBatch } from "firebase/firestore";
import { db } from "./firebase";
import { ajouterSaisie, lireSaisies, refuserSaisie, retirerSaisie } from "./rejets";

const MOTIF_REFUS = "Refusée par les règles d'accès : droits, date ou numéro déjà utilisé.";

export const nouvelId = (): string => doc(collection(db, "journal")).id;

/** Code de 128 bits, impossible à deviner. */
export const codeAleatoire = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (o) => o.toString(16).padStart(2, "0")).join("");

export interface Trace {
  uid: string;
  action: string;
  objet: string;
  /** Texte court affiché dans la liste des saisies en attente. */
  resume: string;
  donnees?: unknown;
  /** Image à garder avec la saisie tant qu'elle n'est pas acceptée. */
  image?: string | null;
  /** Précision écrite au journal. */
  detail?: string;
  /** Anciennes valeurs, pour une modification. */
  avant?: Record<string, unknown>;
}

function preparerLot(trace: Omit<Trace, "resume">, remplir: (lot: WriteBatch) => void) {
  const id = nouvelId();
  const lot = writeBatch(db);
  remplir(lot);
  lot.set(doc(db, "journal", id), {
    auteur: trace.uid,
    action: trace.action,
    objet: trace.objet,
    date: serverTimestamp(),
    ...(trace.avant ? { avant: trace.avant } : {}),
    ...(trace.detail ? { detail: trace.detail.slice(0, 300) } : {}),
  });
  return { id, lot };
}

/** Écriture qui demande une connexion (paramètres, comptes) : attend la réponse du serveur et la note au journal. */
export async function ecrireEnLigne(trace: Omit<Trace, "resume">, remplir: (lot: WriteBatch) => void): Promise<void> {
  exigerConnexion();
  await preparerLot(trace, remplir).lot.commit();
}

/**
 * Enregistre un lot sur l'appareil et l'envoie dès que possible, sans attendre le serveur.
 * La ligne de journal part dans le même lot : elle sert de témoin après un rechargement.
 */
export function envoyerLot(trace: Trace, remplir: (lot: WriteBatch) => void): Promise<void> {
  const { id, lot } = preparerLot(trace, remplir);
  ajouterSaisie({ id, uid: trace.uid, resume: trace.resume, action: trace.action, objet: trace.objet, donnees: trace.donnees ?? null, ...(trace.image ? { image: trace.image } : {}) });
  return lot.commit().then(
    () => retirerSaisie(id),
    (e: { code?: string; message?: string }) =>
      refuserSaisie(id, e.code === "permission-denied" ? MOTIF_REFUS : `Refusée par le serveur : ${e.message ?? "motif inconnu"}`),
  );
}

/** Après un rechargement, retrouve le sort des saisies envoyées entre-temps. */
export async function verifierEnvois(uid: string): Promise<void> {
  const avant = lireSaisies(uid).filter((s) => s.etat === "attente");
  if (!avant.length) return;
  await waitForPendingWrites(db);
  for (const s of avant) {
    if (!lireSaisies(uid).some((x) => x.id === s.id && x.etat === "attente")) continue;
    try {
      if ((await getDocFromServer(doc(db, "journal", s.id))).exists()) retirerSaisie(s.id);
      else refuserSaisie(s.id, MOTIF_REFUS);
    } catch {
      // Hors ligne ou serveur indisponible : la saisie reste en attente.
    }
  }
}

export function exigerConnexion(): void {
  if (!navigator.onLine) throw new Error("Cette action demande une connexion internet.");
}
