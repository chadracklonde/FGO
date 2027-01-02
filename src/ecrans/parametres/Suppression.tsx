import { useState } from "react";
import { useAction } from "../../composants/action";
import { Lien } from "../../composants/Route";
import { estEnService } from "../../domaine/association";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { simplifier } from "../../domaine/recherche";
import { peutSupprimer } from "../../domaine/roles";
import { CONFIRMATION_REMISE, controlerRemise, GENRES, PLAFOND_EN_SERVICE, supprimableSeule, type Genre } from "../../domaine/suppression";
import { useListe } from "../../donnees/administration";
import { definirMotif, useAssistance } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { rassembler, remettreAZero, supprimer } from "../../donnees/suppression";
import { Cadre } from "./Cadre";

export const Suppression = () => <Cadre titre="Suppression" chemin="/parametres/suppression" ouvert={peutSupprimer}>{() => <Contenu />}</Cadre>;

function Contenu() {
  const [genre, setGenre] = useState(0);
  const { association } = useMagasin();
  const enService = estEnService(association, aujourdhui());
  return (
    <>
      <div className="al warn">Une suppression est définitive. Le journal garde son auteur, son motif et la liste des documents. Pour une erreur de gestion courante, préférez l'annulation.</div>
      <div className="card">
        <h2>Supprimer un élément</h2>
        <label className="f">Que supprimer ?<select value={genre} onChange={(e) => setGenre(Number(e.target.value))}>{GENRES.map((g, i) => <option key={g.nom} value={i}>{g.nom}</option>)}</select></label>
        <Choisir key={genre} g={GENRES[genre]!} plafond={enService ? PLAFOND_EN_SERVICE : Infinity} />
      </div>
      {enService ? (
        <div className="card">
          <h2>Remise à zéro</h2>
          <p>Fermée depuis la mise en service, le {formatDate(association.miseEnService)} : les données sont réelles. Une suppression ne peut plus effacer que {PLAFOND_EN_SERVICE} documents à la fois.</p>
        </div>
      ) : <Remise />}
    </>
  );
}

const MONTRES = 20;

function Choisir({ g, plafond }: { g: Genre; plafond: number }) {
  const { utilisateur: u, enLigne } = useMagasin();
  const { liste } = useListe<Record<string, unknown> & { id: string }>(g.collection);
  const [q, setQ] = useState("");
  const [choix, setChoix] = useState<{ id: string; nom: string; chemins: string[] } | null>(null);
  const { lancer, attente, avis, effacer } = useAction();
  const elements = [...new Map((liste ?? []).filter((d) => supprimableSeule(g, d)).map((d) => [(g.par ? (d[g.par] as string) : undefined) ?? d.id, g.titre(d)])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const mots = simplifier(q).split(/\s+/).filter(Boolean);
  const trouves = elements.filter(([, nom]) => mots.every((m) => simplifier(nom).includes(m)));
  const ou = g.par ? "recus" : g.collection;

  return (
    <>
      <label className="f">Rechercher<input type="search" value={q} onChange={(e) => { setQ(e.target.value); effacer(); }} /></label>
      {!liste && <p role="status">Chargement…</p>}
      {liste && !trouves.length && <p>Aucun élément.</p>}
      <div>
        {trouves.slice(0, MONTRES).map(([id, nom]) => (
          <div className="dl" key={id}><span>{nom}</span><button type="button" className="chip" disabled={attente || !enLigne} aria-label={`Choisir ${nom}`} onClick={() => { setChoix(null); void lancer(async () => setChoix({ id, nom, chemins: await rassembler(ou, id) }), "Vérifiez, puis confirmez."); }}>Choisir</button></div>
        ))}
      </div>
      {trouves.length > MONTRES && <p className="note">{MONTRES} éléments affichés sur {trouves.length}. Précisez la recherche.</p>}
      {choix && (
        <div className="card sens">
          <h2 className="petit">{choix.nom}</h2>
          <p>{choix.chemins.length} document{choix.chemins.length > 1 ? "s seront supprimés" : " sera supprimé"}, pièces et décisions comprises.</p>
          {choix.chemins.length > plafond && <div className="al bad">Trop de documents dépendent de cet élément. Depuis la mise en service, une suppression s'arrête à {plafond} documents. Annulez les opérations une par une.</div>}
          <div className="row">
            <button type="button" className="btn" disabled={attente || choix.chemins.length > plafond} onClick={() => void lancer(() => supprimer(u, choix.chemins[0]!, choix.nom, choix.chemins), `Supprimé : ${choix.nom}.`).then((fait) => { if (fait) setChoix(null); })}>Supprimer définitivement</button>
            <button type="button" className="chip" onClick={() => { setChoix(null); effacer(); }}>Renoncer</button>
          </div>
        </div>
      )}
      {avis}
    </>
  );
}

/** Efface les essais avant la mise en service. */
function Remise() {
  const { utilisateur: u, enLigne } = useMagasin();
  const session = useAssistance(u.uid);
  const [motif, setMotif] = useState(session.motif);
  const [phrase, setPhrase] = useState("");
  const [avance, setAvance] = useState("");
  const { lancer, attente, avis, refuser, effacer } = useAction();

  function lancerRemise() {
    const motifs = controlerRemise(motif, phrase);
    if (motifs.length) return refuser(motifs.join(" "));
    definirMotif(u.uid, motif);
    void lancer(() => remettreAZero(u, setAvance), "Remise à zéro terminée. Les numéros reprennent à 1.").then((fait) => { if (fait) setPhrase(""); });
  }
  return (
    <div className="card sens">
      <h2>Remise à zéro</h2>
      <p>Efface toutes les fiches, les reçus, les finances, les agents, les projets, les bénéficiaires, le conseil, le courrier et le forum. Les comptes, les paramètres, les catégories, les rubriques, les signatures et le journal restent.</p>
      <p>Les conversations privées restent aussi : le super administrateur n'y a pas accès. Les dossiers d'enfants et de familles sont effacés sans être affichés.</p>
      <div className="al warn">Téléchargez d'abord une copie. <Lien a="/parametres/sauvegarde">Ouvrir la sauvegarde</Lien></div>
      <label className="f">Motif de la remise à zéro<input maxLength={200} value={motif} onChange={(e) => { setMotif(e.target.value); effacer(); }} /></label>
      <label className="f">Pour confirmer, tapez {CONFIRMATION_REMISE}<input autoComplete="off" value={phrase} onChange={(e) => { setPhrase(e.target.value); effacer(); }} /></label>
      {attente && avance && <p role="status" className="num">{avance}</p>}
      {avis}
      <div className="row"><button type="button" className="btn" disabled={attente || !enLigne} onClick={lancerRemise}>Effacer toutes les données</button></div>
      <p className="note">Demande internet. Si la connexion coupe, relancez : ce qui reste sera effacé.</p>
    </div>
  );
}
