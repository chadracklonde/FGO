import { useEffect, useState } from "react";
import { suivrePhoto, type LecturePhoto } from "../donnees/membres";

const INCONNUE: LecturePhoto = { photo: undefined, absente: false };

/** Photo d'un membre, suivie tant que l'écran est ouvert. Une photo déjà affichée reste si la suite échoue. */
export function usePhoto(membreId: string | undefined, enLigne: boolean): LecturePhoto {
  const [lue, setLue] = useState<LecturePhoto & { id?: string }>(INCONNUE);
  useEffect(
    () => (membreId ? suivrePhoto(membreId, (l) => setLue((x) => (l.absente && x.id === membreId && x.photo !== undefined ? x : { id: membreId, ...l }))) : undefined),
    [membreId, enLigne],
  );
  return lue.id === membreId ? { photo: lue.photo, absente: lue.absente } : INCONNUE;
}
