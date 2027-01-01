import { useState } from "react";
import { useAssistance } from "../donnees/assistance";
import { useMagasin } from "../donnees/magasin";

/**
 * Le secrétaire général ne remplace le Directeur exécutif que s'il est absent : il le déclare avant d'agir.
 * `champ` se place près des boutons ; `manque()` rend vrai, et le signale, si l'action doit s'arrêter là.
 */
export function useAbsence(actif = true) {
  const { utilisateur: u } = useMagasin();
  const { enCours } = useAssistance(u.uid);
  const [coche, setCoche] = useState(false);
  const [oubli, setOubli] = useState(false);
  const remplace = actif && (u.role === "superadmin" ? enCours?.pour.role : u.role) === "secretaire_general";
  return {
    champ: remplace && (
      <>
        <label className="ck"><input type="checkbox" checked={coche} onChange={(e) => { setCoche(e.target.checked); setOubli(false); }} />Le Directeur exécutif est absent</label>
        {oubli && <div className="al bad" role="alert">Cochez « Le Directeur exécutif est absent » pour agir à sa place.</div>}
      </>
    ),
    manque: (): boolean => { if (remplace && !coche) setOubli(true); return remplace && !coche; },
  };
}
