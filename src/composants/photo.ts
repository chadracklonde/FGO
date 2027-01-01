import { useEffect, useState } from "react";
import { lirePhoto } from "../donnees/membres";

/** Photo d'un membre : indéfinie pendant la lecture, null sans photo. `absente` : elle n'est pas sur cet appareil. */
export function usePhoto(membreId: string | undefined, enLigne: boolean): { photo: string | null | undefined; absente: boolean } {
  const [lue, setLue] = useState<{ id?: string; photo?: string | null; absente: boolean }>({ absente: false });
  useEffect(() => {
    if (!membreId) return;
    let actuel = true;
    lirePhoto(membreId).then(
      (photo) => { if (actuel) setLue({ id: membreId, photo, absente: false }); },
      () => { if (actuel) setLue((x) => (x.id === membreId && x.photo !== undefined ? x : { id: membreId, absente: true })); },
    );
    return () => { actuel = false; };
  }, [membreId, enLigne]);
  return lue.id === membreId ? { photo: lue.photo, absente: lue.absente } : { photo: undefined, absente: false };
}
