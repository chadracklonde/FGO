/**
 * Registre local des saisies en attente d'envoi et des saisies refusées par le serveur.
 * Firestore retire du cache une écriture refusée : ce registre en garde la trace sur l'appareil.
 */
export interface Saisie {
  id: string;
  uid: string;
  resume: string;
  action?: string;
  objet?: string;
  donnees: unknown;
  /** Photo du membre ou de la souche, pour pouvoir renvoyer la saisie. */
  image?: string;
  creeLe: string;
  etat: "attente" | "refusee";
  /** Firestore l'a écrite sur l'appareil : elle partira même après un rechargement. */
  gardee?: boolean;
  motif?: string;
}

const CLE = "fgo:saisies";
const abonnes = new Set<() => void>();

const toutes = (): Saisie[] => {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "[]");
  } catch {
    return [];
  }
};

function ecrire(liste: Saisie[]) {
  try {
    localStorage.setItem(CLE, JSON.stringify(liste));
  } catch {
    // Mémoire de l'appareil pleine : les saisies restent, sans leurs images.
    localStorage.setItem(CLE, JSON.stringify(liste.map(({ image: _, ...s }) => s)));
  }
  abonnes.forEach((f) => f());
}

export const lireSaisies = (uid: string): Saisie[] => toutes().filter((s) => s.uid === uid);

/** Vrai si une saisie, de n'importe quel compte, n'existe encore que sur cet appareil. */
export const resteAEnvoyer = (): boolean => toutes().some((s) => s.etat === "attente");

export const ajouterSaisie = (s: Omit<Saisie, "creeLe" | "etat" | "motif">): void =>
  ecrire([...toutes(), { ...s, creeLe: new Date().toISOString(), etat: "attente" }]);

export const retirerSaisie = (id: string): void => ecrire(toutes().filter((s) => s.id !== id));

export const garderSaisie = (id: string): void => ecrire(toutes().map((s) => (s.id === id ? { ...s, gardee: true } : s)));

export const refuserSaisie = (id: string, motif: string): void =>
  ecrire(toutes().map((s) => (s.id === id ? { ...s, etat: "refusee", motif } : s)));

export function suivreSaisies(suite: () => void): () => void {
  const autreOnglet = (e: StorageEvent) => e.key === CLE && suite();
  abonnes.add(suite);
  addEventListener("storage", autreOnglet);
  return () => {
    abonnes.delete(suite);
    removeEventListener("storage", autreOnglet);
  };
}
