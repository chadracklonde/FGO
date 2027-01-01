import type { ReactNode } from "react";
import { Coquille } from "../../composants/Coquille";
import { peutRegler, peutVoirParametres, type Utilisateur } from "../../domaine/roles";
import { useMagasin } from "../../donnees/magasin";

/** Écran de paramètres, montré seulement aux rôles qui y ont droit. */
export function Cadre({ titre, chemin, ouvert = peutVoirParametres, children }: { titre: string; chemin: string; ouvert?: (u: Utilisateur) => boolean; children: () => ReactNode }) {
  const { utilisateur: u } = useMagasin();
  return (
    <Coquille titre={titre} chemin={chemin}>
      {ouvert(u) ? <>{ouvert === peutVoirParametres && !peutRegler(u) && <div className="al info">Lecture seule : seul le super admin modifie les paramètres.</div>}{children()}</> : <div className="card">Votre rôle ne donne pas accès à cet écran.</div>}
    </Coquille>
  );
}
