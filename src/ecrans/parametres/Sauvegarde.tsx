import { useState } from "react";
import { useAction } from "../../composants/action";
import { telecharger } from "../../composants/partage";
import { sauvegardeEnRetard, type SauvegardeFaite } from "../../domaine/administration";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutRegler } from "../../domaine/roles";
import { sauvegarder, useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { Cadre } from "./Cadre";

export const Sauvegarde = () => <Cadre titre="Sauvegarde" chemin="/parametres/sauvegarde" ouvert={peutRegler}>{() => <Contenu />}</Cadre>;

const CONTENU = ["Paramètres et catégories", "Fiches et photos", "Versements et reçus", "Souches photographiées", "Comptes et rôles", "Journal", "Finances et pièces", "Agents, paies et cartes de service", "Projets et rapports", "Bénéficiaires et associations féminines", "Procès-verbaux et actes", "Courrier et archives", "Forum"];

function Contenu() {
  const { utilisateur: u } = useMagasin();
  const { liste } = useListe<SauvegardeFaite>("sauvegardes", "le", 12);
  const { lancer, attente, avis } = useAction();
  const [avance, setAvance] = useState("");
  const jour = aujourdhui();
  const derniere = liste?.[0] ? aujourdhui(new Date(liste[0].le)) : null;
  const retard = sauvegardeEnRetard(derniere, jour);

  const telechargerTout = () =>
    lancer(async () => {
      const { nom, contenu } = await sauvegarder(u, setAvance);
      telecharger(nom, contenu, "application/json");
    }, `Fichier préparé : sauvegarde-fgo-${jour}.json. Vérifiez qu'il est dans vos téléchargements.`);

  return (
    <div className="grille">
      <div className="card">
        <h2>Télécharger une copie des données</h2>
        {liste && <div className={`al ${retard ? "warn" : "ok"}`}>{!derniere ? "Aucune sauvegarde n'a encore été faite." : derniere === jour ? "Dernière sauvegarde : aujourd'hui." : `Dernière sauvegarde : ${formatDate(derniere)}${retard ? ", il y a plus d'un mois" : ""}.`}</div>}
        <button type="button" className="btn" disabled={attente} onClick={() => void telechargerTout()}>Télécharger la sauvegarde</button>
        {attente && avance && <p role="status" className="num">{avance}</p>}
        {avis}
        <p className="note">Au moins une fois par mois. Demande internet. Réservé aux administrateurs.</p>
        <p className="note">Le fichier contient des données personnelles : gardez-le en lieu sûr, hors de cet appareil.</p>
      </div>
      <div className="col">
        <div className="card">
          <h2>Contenu</h2>
          <div>{CONTENU.map((t) => <div className="dl" key={t}><span>{t}</span><span>oui</span></div>)}<div className="dl"><span>Dossiers d'enfants et de familles</span><span>non</span></div><div className="dl"><span>Conversations privées</span><span>non</span></div><div className="dl"><span>Signature et sceau</span><span>non</span></div></div>
          <p className="note">Les dossiers d'enfants et de familles sont réservés à la Chargée Genre et au Directeur exécutif : ils ne sortent pas de l'application. Gardez à part les originaux de la signature et du sceau.</p>
        </div>
        <div className="card">
          <h2>Sauvegardes précédentes</h2>
          {liste?.length ? <div>{liste.map((s) => <div className="dl" key={s.id}><span className="num">{formatDate(aujourdhui(new Date(s.le)))}</span><span>{s.parNom}</span></div>)}</div> : <p>{liste ? "Aucune." : "Chargement…"}</p>}
        </div>
      </div>
    </div>
  );
}
