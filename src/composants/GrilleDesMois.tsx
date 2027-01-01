import { moisDeLAnnee } from "../domaine/fiche";
import type { EtatDuMembre } from "../domaine/cotisant";
import { nomCourt } from "../domaine/mois";
import { texteDeCase } from "../domaine/retards";

/** Les douze mois d'une année ; `serree` les met sur une ligne à l'ordinateur. */
export function GrilleDesMois({ etat, annee, moisCourant, serree = false }: { etat: EtatDuMembre; annee: string; moisCourant: string; serree?: boolean }) {
  return (
    <div className={`mois annee ${serree ? "serree" : ""}`}>
      {moisDeLAnnee(etat, annee, moisCourant).map((c) => (
        <div key={c.mois} className={c.cle}><strong>{nomCourt(c.mois)}</strong><small>{c.cle === "avenir" ? "à venir" : texteDeCase(c, serree)}</small></div>
      ))}
    </div>
  );
}
