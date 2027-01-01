/**
 * Registre local des saisies en attente d'envoi et des saisies refusées par le serveur.
 * Firestore retire du cache une écriture refusée : ce registre en garde la trace sur l'appareil.
 */
export interface Saisie {
  id: string;
  uid: string;
  resume: string;
  donnees: unknown;
  creeLe: string;
  etat: "attente" | "refusee";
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
  localStorage.setItem(CLE, JSON.stringify(liste));
  abonnes.forEach((f) => f());
}

export const lireSaisies = (uid: string): Saisie[] => toutes().filter((s) => s.uid === uid);

export const ajouterSaisie = (s: Pick<Saisie, "id" | "uid" | "resume" | "donnees">): void =>
  ecrire([...toutes(), { ...s, creeLe: new Date().toISOString(), etat: "attente" }]);

export const retirerSaisie = (id: string): void => ecrire(toutes().filter((s) => s.id !== id));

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
