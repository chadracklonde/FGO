import { collection, doc, getDocFromCache, getDocFromServer, serverTimestamp, waitForPendingWrites, writeBatch, type Transaction, type WriteBatch } from "firebase/firestore";
import { typeDAction } from "../domaine/administration";
import { porteeDe, type AuNomDe } from "../domaine/assistance";
import type { Utilisateur } from "../domaine/roles";
import { assistanceDe, auNom, motifDIntervention } from "./assistance";
import { db } from "./firebase";
import { ajouterSaisie, garderSaisie, lireSaisies, refuserSaisie, retirerSaisie } from "./rejets";

const MOTIF_REFUS = "Refusée par les règles d'accès : droits, date ou numéro déjà utilisé.";
const MOTIF_INTERRUPTION = "La page s'est fermée pendant l'enregistrement : la saisie n'est pas arrivée au serveur. Refaites-la.";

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
  /** Motif écrit par l'application elle-même, pour une mise à jour que personne n'a demandée. */
  automatique?: string;
  /** Auteur de la saisie sur laquelle porte une décision. */
  saisiePar?: string;
  /** Documents effacés par le super administrateur, « collection/identifiant ». */
  supprime?: string[];
}

/** `lien` : à ajouter aux documents qui portent un nom ou une décision. Vide si chacun agit pour soi. */
type Remplir = (lot: WriteBatch, lien: AuNomDe) => void;

/** Décision du Directeur exécutif, ou du secrétaire général qui déclare son absence. */
export const decision = (u: Utilisateur, lien: AuNomDe) => ({ par: u.uid, le: serverTimestamp(), absenceDirecteur: auNom(u).role === "secretaire_general", ...lien });

/** Le journal nomme les opérations des finances, des agents et des modules suivants par leur résumé. */
const precision = (t: Omit<Trace, "resume"> & { resume?: string }) => t.detail ?? (["Finances", "Agents", "Projets", "Bénéficiaires", "Conseil", "Courrier", "Dons", "Inventaire", "Communication"].includes(typeDAction(t)) ? t.resume : undefined);

/**
 * Ligne du journal d'une opération. Pour le super administrateur, elle porte son motif, et `traces` la désigne :
 * les règles refusent son écriture sans elle.
 */
export function inscrire(lot: Pick<WriteBatch, "set"> | Transaction, id: string, trace: Omit<Trace, "resume"> & { resume?: string }, motif = motifDIntervention(trace.uid)): void {
  const poser = (chemin: [string, string], d: object) => { (lot as WriteBatch).set(doc(db, ...chemin), d); };
  const detail = precision(trace);
  poser(["journal", id], {
    auteur: trace.uid,
    action: trace.action,
    objet: trace.objet,
    date: serverTimestamp(),
    ...(trace.avant ? { avant: trace.avant } : {}),
    ...(detail ? { detail: detail.slice(0, 300) } : {}),
    ...(motif ? { motif } : {}),
    ...(trace.supprime ? { supprime: trace.supprime } : {}),
  });
  if (motif) poser(["traces", trace.uid], { journal: id, le: serverTimestamp() });
}

function preparerLot(trace: Omit<Trace, "resume"> & { resume?: string }, remplir: Remplir) {
  const id = nouvelId();
  const lot = writeBatch(db);
  const a = trace.automatique ? null : assistanceDe(trace.uid);
  // Avant tout : un numéro pris par `remplir` serait perdu si le motif manquait.
  const motif = motifDIntervention(trace.uid, trace.automatique);
  remplir(lot, a ? { pour: a.pour.uid, assistance: id } : {});
  if (a)
    lot.set(doc(db, "assistances", id), {
      par: trace.uid, pour: a.pour.uid, pourNom: a.pour.nom, motif: a.motif, action: trace.action, objet: trace.objet, portee: porteeDe(trace.objet), propre: trace.saisiePar === trace.uid, le: serverTimestamp(),
    });
  inscrire(lot, id, trace, motif);
  return { id, lot };
}

/** Écriture qui demande une connexion (paramètres, comptes) : attend la réponse du serveur et la note au journal. */
export async function ecrireEnLigne(trace: Omit<Trace, "resume">, remplir: Remplir): Promise<void> {
  exigerConnexion();
  await preparerLot(trace, remplir).lot.commit();
}

/**
 * Firestore écrit un lot sur l'appareil quelques millisecondes après l'envoi. Une page rechargée avant le perd.
 * Jusque-là, le navigateur demande confirmation avant de fermer la page.
 */
const enEcriture = new Set<string>();
const retenir = (e: BeforeUnloadEvent) => e.preventDefault();
function surveiller(id: string): void {
  if (typeof window === "undefined") return;
  enEcriture.add(id);
  addEventListener("beforeunload", retenir);
  const fini = () => {
    enEcriture.delete(id);
    if (!enEcriture.size) removeEventListener("beforeunload", retenir);
  };
  // Cette lecture passe après l'écriture locale. Elle échoue si le serveur a déjà refusé le lot : l'attente est finie aussi.
  void getDocFromCache(doc(db, "journal", id)).then(() => garderSaisie(id), () => {}).finally(fini);
}

/**
 * Enregistre un lot sur l'appareil et l'envoie dès que possible, sans attendre le serveur.
 * La ligne de journal part dans le même lot : elle sert de témoin après un rechargement.
 */
export function envoyerLot(trace: Trace, remplir: Remplir): Promise<void> {
  const { id, lot } = preparerLot(trace, remplir);
  ajouterSaisie({ id, uid: trace.uid, resume: trace.resume, action: trace.action, objet: trace.objet, donnees: trace.donnees ?? null, ...(trace.image ? { image: trace.image } : {}) });
  const envoi = lot.commit();
  surveiller(id);
  return envoi.then(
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
      else refuserSaisie(s.id, s.gardee ? MOTIF_REFUS : MOTIF_INTERRUPTION);
    } catch {
      // Hors ligne ou serveur indisponible : la saisie reste en attente.
    }
  }
}

export function exigerConnexion(): void {
  if (!navigator.onLine) throw new Error("Cette action demande une connexion internet.");
}
