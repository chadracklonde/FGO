import type { LecturePhoto } from "../../src/donnees/membres";

/** Suivi simulé d'une photo : une seule réponse, celle de la lecture donnée. */
export const suiviDePhoto = (lire: (id: string) => Promise<string | null>) => (id: string, suite: (l: LecturePhoto) => void) => {
  let actif = true;
  lire(id).then((photo) => { if (actif) suite({ photo, absente: false }); }, () => { if (actif) suite({ photo: undefined, absente: true }); });
  return () => { actif = false; };
};
