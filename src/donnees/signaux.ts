import { waitForPendingWrites } from "firebase/firestore";
import { auth, db } from "./firebase";

export type TypeDeSignal = "depense" | "annulation" | "annulation_finance" | "carte" | "carte_service" | "paie"
  | "avis_depense" | "avis_paie" | "financement" | "avis_financement" | "sortie" | "avis_sortie" | "compte_special" | "virement" | "budget" | "budget_transmis" | "budget_avis" | "acte" | "activite" | "accompagnement" | "formation"
  | "depense_a_payer" | "paie_a_payer" | "budget_renvoye" | "activite_renvoyee" | "accompagnement_renvoye" | "formation_renvoyee" | "acte_renvoye" | "message" | "sujet" | "lu";
interface Signal {
  type: TypeDeSignal;
  id: string;
}

const cle = (uid: string) => `fgo:signaux:${uid}`;
const memes = (a: Signal, b: Signal) => a.type === b.type && a.id === b.id;
const garder = (uid: string, liste: Signal[]) => (liste.length ? localStorage.setItem(cle(uid), JSON.stringify(liste)) : localStorage.removeItem(cle(uid)));

export const signauxEnAttente = (uid: string): Signal[] => JSON.parse(localStorage.getItem(cle(uid)) ?? "[]");

/** Note qu'un e-mail est à envoyer. Il part au prochain `envoyerSignaux`, une fois l'objet reçu par le serveur. */
export function signaler(uid: string, type: TypeDeSignal, id: string): void {
  const s = { type, id };
  const liste = signauxEnAttente(uid);
  if (!liste.some((x) => memes(x, s))) garder(uid, [...liste, s]);
}

let enCours = false;

/**
 * Adresse du relais, fixée à la construction. Elle n'est pas un paramètre de la base : qui pourrait la changer
 * recevrait le jeton de connexion de chaque personne. Le script Google est la seule destination acceptée.
 */
const RELAIS = (import.meta.env.VITE_RELAIS_EMAIL as string | undefined) ?? "";

/** Transmet les signaux au relais d'e-mails. Sans effet si l'application a été construite sans relais. */
export async function envoyerSignaux(uid: string, adresse = RELAIS): Promise<void> {
  if (enCours || !navigator.onLine || auth.currentUser?.uid !== uid || !signauxEnAttente(uid).length) return;
  enCours = true;
  try {
    // Le jeton donne accès à la base au nom de la personne : il ne va nulle part ailleurs.
    if (!adresse.startsWith("https://script.google.com/")) return garder(uid, []);
    await waitForPendingWrites(db);
    for (const s of signauxEnAttente(uid)) {
      const r = await fetch(adresse, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ jeton: await auth.currentUser.getIdToken(), ...s }) });
      if (!r.ok || (await r.json()).etat === "plus_tard") return;
      garder(uid, signauxEnAttente(uid).filter((x) => !memes(x, s)));
    }
  } catch {
    // Réseau ou relais indisponible : les signaux restent dans la file.
  } finally {
    enCours = false;
  }
}
