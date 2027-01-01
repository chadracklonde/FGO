import { useState } from "react";
import { controlerGroupe, idDuo, type Conversation } from "../domaine/messagerie";
import { useMagasin } from "../donnees/magasin";
import { creerGroupe, envoyerMessage, ouvrirDuo } from "../donnees/messagerie";
import { useDerniers, useMessages } from "../donnees/suivi";
import { Bulle, CadreMessagerie, nombreNonLus, nomDe, Redaction, useEnAttente, useLecture, type Messagerie } from "./messagerie/commun";

export const Messages = () => <CadreMessagerie titre="Messages" chemin="/messages">{(d) => <Contenu d={d} />}</CadreMessagerie>;

const initiales = (nom: string) => nom.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join("");

function Contenu({ d }: { d: Messagerie }) {
  const { utilisateur: u } = useMagasin();
  const conversations = [...d.conversations].sort((a, b) => b.dernierLe - a.dernierLe);
  const derniers = useDerniers("conversations", conversations.map((c) => c.id));
  const attente = useEnAttente();
  // Une conversation à deux n'existe dans la base qu'à son premier message.
  const [ouverte, setOuverte] = useState<Conversation | null>(null);
  const [choix, setChoix] = useState(false);
  const titre = (c: Conversation) => c.titre || nomDe(d.annuaire, c.membres.find((x) => x !== u.uid) ?? "");
  const courante = ouverte && (conversations.find((c) => c.id === ouverte.id) ?? ouverte);

  return (
    <div className={`cote messagerie ${ouverte ? "fil" : ""}`} style={{ "--cote": "minmax(0,4fr) minmax(0,7fr)" } as never}>
      <div className="card volet-liste">
        <div className="mt"><h2>Conversations</h2><button type="button" className="btn s" onClick={() => setChoix(!choix)}>Nouvelle conversation</button></div>
        {choix && <Choix d={d} fermer={() => setChoix(false)} ouvrir={(c) => { setOuverte(c); setChoix(false); }} />}
        {!conversations.length && <p>Aucune conversation pour le moment.</p>}
        {conversations.map((c) => {
          const dernier = derniers[c.id]?.at(-1);
          const n = nombreNonLus(derniers[c.id], d.lectures[c.id], u.uid);
          return (
            <button type="button" key={c.id} className={`conv ${courante?.id === c.id ? "on" : ""}`} aria-pressed={courante?.id === c.id} onClick={() => setOuverte(c)}>
              <span className="av" aria-hidden="true">{initiales(titre(c))}</span>
              <span className="apercu"><b>{titre(c)}</b><span className="note">{dernier ? `${attente.has(dernier.id) ? "En attente d'envoi : " : ""}${dernier.texte}` : "Aucun message"}</span></span>
              {n > 0 && <span className="nb" aria-label="messages non lus">{n}</span>}
            </button>
          );
        })}
      </div>
      <div className="card volet-fil">
        {courante ? <Fil key={courante.id} d={d} c={courante} titre={titre(courante)} attente={attente} fermer={() => setOuverte(null)} /> : <p>Choisissez une conversation, ou commencez-en une nouvelle.</p>}
      </div>
    </div>
  );
}

function Fil({ d, c, titre, attente, fermer }: { d: Messagerie; c: Conversation; titre: string; attente: Set<string>; fermer: () => void }) {
  const { utilisateur: u } = useMagasin();
  const existe = d.conversations.some((x) => x.id === c.id);
  const messages = useMessages(existe ? `conversations/${c.id}/messages` : null);
  useLecture(c, d.lectures);
  return (
    <>
      <button type="button" className="chip retour" onClick={fermer}>Retour aux conversations</button>
      <div><h2>{titre}</h2><span className="note">{c.type === "duo" ? "Conversation à deux" : `Groupe : ${c.membres.map((x) => nomDe(d.annuaire, x)).join(", ")}`}</span></div>
      <div className="col" style={{ gap: 10 }} role="log" aria-label="Messages">
        {existe && !messages && <p role="status">Chargement…</p>}
        {(!existe || messages?.length === 0) && <p className="note">Aucun message pour le moment.</p>}
        {messages?.map((m) => <Bulle key={m.id} m={m} annuaire={d.annuaire} attente={attente.has(m.id)} />)}
      </div>
      <Redaction nom="Message" bouton="Envoyer" envoyer={(t) => envoyerMessage(u, c, t)} />
    </>
  );
}

function Choix({ d, ouvrir, fermer }: { d: Messagerie; ouvrir: (c: Conversation) => void; fermer: () => void }) {
  const { utilisateur: u } = useMagasin();
  const [choisis, setChoisis] = useState<string[]>([]);
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState("");
  const gens = d.annuaire.filter((p) => p.actif && p.uid !== u.uid).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  function valider() {
    if (!choisis.length) return setErreur("Choisissez au moins un destinataire.");
    if (choisis.length === 1) return ouvrir(d.conversations.find((c) => c.id === idDuo(u.uid, choisis[0]!)) ?? ouvrirDuo(u, choisis[0]!));
    const motifs = controlerGroupe(nom, [u.uid, ...choisis]);
    if (motifs.length) return setErreur(motifs.join(" "));
    ouvrir({ id: creerGroupe(u, nom, choisis), type: "groupe", titre: nom.trim(), membres: [u.uid, ...choisis], creePar: u.uid, dernierLe: 0, dernierPar: u.uid });
  }

  return (
    <div className="encart">
      <div role="group" aria-labelledby="destinataires" className="col" style={{ gap: 8 }}>
        <span className="etiquette" id="destinataires">Destinataires (un seul, ou plusieurs pour un groupe)</span>
        <div className="row" style={{ gap: 6 }}>{gens.map((p) => { const on = choisis.includes(p.uid); return <button type="button" key={p.uid} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => { setChoisis(on ? choisis.filter((x) => x !== p.uid) : [...choisis, p.uid]); setErreur(""); }}>{p.nom}</button>; })}</div>
      </div>
      {!gens.length && <p className="note">L'annuaire est vide. Il se remplit quand un administrateur ouvre « Utilisateurs ».</p>}
      {choisis.length > 1 && <label className="f">Nom du groupe<input value={nom} onChange={(e) => { setNom(e.target.value); setErreur(""); }} /></label>}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <div className="row"><button type="button" className="btn" onClick={valider}>Ouvrir</button><button type="button" className="chip" onClick={fermer}>Fermer</button></div>
    </div>
  );
}
