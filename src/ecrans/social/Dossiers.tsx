import { useState } from "react";
import { useAction } from "../../composants/action";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutVoirDossiersSensibles } from "../../domaine/roles";
import { numeroDeDossier, type DossierSensible } from "../../domaine/social";
import { useMagasin } from "../../donnees/magasin";
import { ajouterNoteSensible, cloreDossier, noterOuverture } from "../../donnees/social";
import { Chiffres, Ligne, Puces, useMessage } from "../modules/commun";
import { CadreSocial, totaux, type Social } from "./commun";

export const Dossiers = () => <CadreSocial titre="Enfants et familles" chemin="/beneficiaires/dossiers" ouvert={peutVoirDossiersSensibles}>{(d) => <Contenu d={d} dossiers={d.dossiers ?? []} />}</CadreSocial>;

const TYPES = { enfant: "Enfant", famille: "Famille" } as const;

function Contenu({ d, dossiers }: { d: Social; dossiers: DossierSensible[] }) {
  const { utilisateur: u } = useMagasin();
  const annee = Number(aujourdhui().slice(0, 4));
  const t = totaux(d, annee)!;
  const [vue, setVue] = useState<"suivis" | "clos">("suivis");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const { lancer, attente, avis } = useAction();
  const o = dossiers.find((x) => x.id === ouvert);
  const liste = dossiers.filter((x) => (vue === "clos") === !!x.closLe).sort((a, b) => b.ouvertLe.localeCompare(a.ouvertLe));
  return (
    <>
      <div className="al bad"><b>Dossiers sensibles.</b> Réservés à la Chargée Genre et au Directeur exécutif. Pas de photo. Chaque ouverture est inscrite au journal.</div>
      <Chiffres liste={[["Enfants suivis", t.enfants], ["Familles accompagnées", t.familles], [`Dossiers ouverts en ${annee}`, t.dossiersOuverts]]} />
      <Puces nom="Dossiers" actif={vue} choisir={(v) => { setVue(v); setOuvert(null); }} choix={[["suivis", "Suivis"], ["clos", "Clos"]] as const} />
      <div className="cote">
        <div className="col">
          {!liste.length && <div className="card">Aucun dossier. Un dossier s'ouvre depuis Bénéficiaires, « Nouveau bénéficiaire ».</div>}
          {liste.map((x) => (
            <div className="card sens" key={x.id} style={{ gap: 4 }}>
              <div className="mt"><b>{numeroDeDossier(x)}, {x.nom}</b><span className="tag bad">Sensible</span></div>
              <span className="note">{TYPES[x.type]}, ouvert le {formatDate(x.ouvertLe)}</span>
              {x.id !== ouvert && <button type="button" className="btn s" disabled={attente} aria-label={`Ouvrir le dossier ${numeroDeDossier(x)}`} onClick={() => void lancer(() => noterOuverture(u, x), "Ouverture inscrite au journal.").then((fait) => fait && setOuvert(x.id))}>Ouvrir le dossier</button>}
            </div>
          ))}
        </div>
        <div className="col">
          {avis}
          {o ? <Dossier key={o.id} o={o} /> : <div className="card"><p className="note">Choisissez un dossier. L'ouverture demande une connexion.</p></div>}
        </div>
      </div>
    </>
  );
}

function Dossier({ o }: { o: DossierSensible }) {
  const { utilisateur: u } = useMagasin();
  const [note, setNote] = useState("");
  const message = useMessage();
  function ajouter() {
    if (message.refuser(note.trim() ? [] : ["Écrivez la note."])) return;
    ajouterNoteSensible(u, o, aujourdhui(), note);
    setNote("");
    message.ok("Note ajoutée.");
  }
  return (
    <div className="card sens">
      <h2>{numeroDeDossier(o)}, {o.nom}</h2>
      <Ligne nom="Motif">{o.motif}</Ligne>
      <Ligne nom="Tuteur ou responsable">{o.tuteur || "Non indiqué"}</Ligne>
      {[...o.notes].reverse().map((n, i) => <Ligne key={i} nom={formatDate(n.date)}>{n.texte}<br /><span className="note">{n.parNom}</span></Ligne>)}
      {o.closLe ? <p>Clos le {formatDate(o.closLe)}.</p> : <label className="f">Nouvelle note<textarea maxLength={4000} value={note} onChange={(e) => { setNote(e.target.value); message.effacer(); }} /></label>}
      {message.affiche}
      <div className="row" style={{ gap: 8 }}>
        {!o.closLe && <button type="button" className="btn" onClick={ajouter}>Ajouter la note</button>}
        <button type="button" className="btn s" onClick={() => cloreDossier(u, o, o.closLe ? null : aujourdhui())}>{o.closLe ? "Rouvrir le dossier" : "Clore le dossier"}</button>
      </div>
      <p className="note">Une note ne s'efface pas.</p>
    </div>
  );
}
