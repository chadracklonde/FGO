import { useState } from "react";
import { controlerSujet, type Sujet } from "../domaine/messagerie";
import { formatDate } from "../domaine/mois";
import { useMagasin } from "../donnees/magasin";
import { creerSujet, repondre } from "../donnees/messagerie";
import { NOMBRE_DE_DERNIERS, useDerniers, useMessages } from "../donnees/suivi";
import { Bulle, CadreMessagerie, nombreNonLus, nomDe, Redaction, useEnAttente, useLecture, type Messagerie } from "./messagerie/commun";

export const Forum = () => <CadreMessagerie titre="Forum" chemin="/forum">{(d) => <Contenu d={d} />}</CadreMessagerie>;

function Contenu({ d }: { d: Messagerie }) {
  const { utilisateur: u } = useMagasin();
  const sujets = [...d.sujets].sort((a, b) => b.dernierLe - a.dernierLe);
  const derniers = useDerniers("sujets", sujets.map((s) => s.id));
  const attente = useEnAttente();
  const [choisi, setChoisi] = useState<string | null>(null);
  const [nouveau, setNouveau] = useState(false);
  const courant = sujets.find((s) => s.id === choisi);

  function info(s: Sujet) {
    const reponses = derniers[s.id];
    const n = reponses?.length ?? 0;
    const nombre = !reponses ? "" : ` · ${n}${n >= NOMBRE_DE_DERNIERS ? " réponses ou plus" : n > 1 ? " réponses" : " réponse"}`;
    return `${nomDe(d.annuaire, s.par)}${nombre} · ${attente.has(reponses?.at(-1)?.id ?? s.id) ? "envoi en attente" : formatDate(jourDe(s.dernierLe))}`;
  }

  return (
    <div className={`cote messagerie ${courant ? "fil" : ""}`} style={{ "--cote": "minmax(0,4fr) minmax(0,7fr)" } as never}>
      <div className="card volet-liste">
        <div className="mt"><h2>Sujets</h2><button type="button" className="btn s" onClick={() => setNouveau(!nouveau)}>Nouveau sujet</button></div>
        {nouveau && <Nouveau fermer={() => setNouveau(false)} publie={(id) => { setChoisi(id); setNouveau(false); }} />}
        {!sujets.length && <p>Aucun sujet pour le moment.</p>}
        {sujets.map((s) => {
          const n = nombreNonLus([{ id: s.id, texte: s.texte, par: s.par, le: s.creeLe }, ...(derniers[s.id] ?? [])], d.lectures[s.id], u.uid);
          return (
            <button type="button" key={s.id} className={`conv ${s === courant ? "on" : ""}`} aria-pressed={s === courant} onClick={() => setChoisi(s.id)}>
              <span className="apercu"><b>{s.titre}</b><span className="note num">{info(s)}</span></span>
              {n > 0 && <span className="nb" aria-label="messages non lus">{n}</span>}
            </button>
          );
        })}
      </div>
      <div className="card volet-fil">{courant ? <Fil key={courant.id} d={d} s={courant} attente={attente} fermer={() => setChoisi(null)} /> : <p>Choisissez un sujet, ou ouvrez-en un nouveau.</p>}</div>
    </div>
  );
}

/** Jour de Kindu d'un instant. */
const jourDe = (t: number) => new Date(t + 2 * 3600_000).toISOString().slice(0, 10);

function Fil({ d, s, attente, fermer }: { d: Messagerie; s: Sujet; attente: Set<string>; fermer: () => void }) {
  const { utilisateur: u } = useMagasin();
  const reponses = useMessages(`sujets/${s.id}/reponses`);
  useLecture(s, d.lectures);
  return (
    <>
      <button type="button" className="chip retour" onClick={fermer}>Retour aux sujets</button>
      <h2>{s.titre}</h2>
      <div className="col" style={{ gap: 10 }} role="log" aria-label="Réponses">
        <Bulle large m={{ id: s.id, texte: s.texte, par: s.par, le: s.creeLe }} annuaire={d.annuaire} attente={attente.has(s.id)} />
        {reponses ? reponses.map((m) => <Bulle large key={m.id} m={m} annuaire={d.annuaire} attente={attente.has(m.id)} />) : <p role="status">Chargement…</p>}
      </div>
      <Redaction nom="Réponse" bouton="Répondre" envoyer={(t) => repondre(u, s, t)} />
    </>
  );
}

function Nouveau({ publie, fermer }: { publie: (id: string) => void; fermer: () => void }) {
  const { utilisateur: u } = useMagasin();
  const [titre, setTitre] = useState("");
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  function publier() {
    const motifs = controlerSujet(titre, texte);
    if (motifs.length) return setErreur(motifs.join(" "));
    publie(creerSujet(u, titre, texte));
  }
  return (
    <div className="encart">
      <label className="f">Titre<input value={titre} onChange={(e) => { setTitre(e.target.value); setErreur(""); }} /></label>
      <label className="f">Premier message<textarea rows={3} value={texte} onChange={(e) => { setTexte(e.target.value); setErreur(""); }} /></label>
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <div className="row"><button type="button" className="btn" onClick={publier}>Publier le sujet</button><button type="button" className="chip" onClick={fermer}>Fermer</button></div>
    </div>
  );
}
