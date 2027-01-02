import { useState } from "react";
import { useAction } from "../../composants/action";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutVoirDossiersSensibles } from "../../domaine/roles";
import { numeroDeDossier, type DossierInscrit, type DossierSensible } from "../../domaine/social";
import { useMagasin } from "../../donnees/magasin";
import { ajouterNoteSensible, cloreDossier, ouvrirDossier } from "../../donnees/social";
import { Chiffres, Ligne, Puces } from "../modules/commun";
import { CadreSocial, totaux, type Social } from "./commun";

export const Dossiers = () => <CadreSocial titre="Enfants et familles" chemin="/beneficiaires/dossiers" ouvert={peutVoirDossiersSensibles}>{(d) => <Contenu d={d} dossiers={d.dossiers ?? []} />}</CadreSocial>;

const TYPES = { enfant: "Enfant", famille: "Famille" } as const;

function Contenu({ d, dossiers }: { d: Social; dossiers: DossierInscrit[] }) {
  const { utilisateur: u } = useMagasin();
  const annee = Number(aujourdhui().slice(0, 4));
  const t = totaux(d, annee)!;
  const [vue, setVue] = useState<"suivis" | "clos">("suivis");
  const [ouvert, setOuvert] = useState<DossierSensible | null>(null);
  const { lancer, attente, avis } = useAction();
  const liste = dossiers.filter((x) => (vue === "clos") === !!x.closLe).sort((a, b) => b.ouvertLe.localeCompare(a.ouvertLe));
  return (
    <>
      <div className="al bad"><b>Dossiers sensibles.</b> Réservés à la Chargée Genre et au Directeur exécutif. Pas de photo. Le nom et le motif s'affichent après « Ouvrir le dossier », et chaque ouverture est inscrite au journal.</div>
      <Chiffres liste={[["Enfants suivis", t.enfants], ["Familles accompagnées", t.familles], [`Dossiers ouverts en ${annee}`, t.dossiersOuverts]]} />
      <Puces nom="Dossiers" actif={vue} choisir={(v) => { setVue(v); setOuvert(null); }} choix={[["suivis", "Suivis"], ["clos", "Clos"]] as const} />
      <div className="cote">
        <div className="col">
          {!liste.length && <div className="card">Aucun dossier. Un dossier s'ouvre depuis Bénéficiaires, « Nouveau bénéficiaire ».</div>}
          {liste.map((x) => (
            <div className="card sens" key={x.id} style={{ gap: 4 }}>
              <div className="mt"><b>{numeroDeDossier(x)}</b><span className="tag bad">Sensible</span></div>
              <span className="note">{TYPES[x.type]}, ouvert le {formatDate(x.ouvertLe)}</span>
              {x.id !== ouvert?.id && <button type="button" className="btn s" disabled={attente} aria-label={`Ouvrir le dossier ${numeroDeDossier(x)}`} onClick={() => { setOuvert(null); void lancer(async () => setOuvert(await ouvrirDossier(u, x)), "Ouverture inscrite au journal."); }}>Ouvrir le dossier</button>}
            </div>
          ))}
        </div>
        <div className="col">
          {avis}
          {ouvert ? <Dossier key={ouvert.id} o={ouvert} change={setOuvert} /> : <div className="card"><p className="note">Choisissez un dossier. L'ouverture demande une connexion : rien n'est gardé sur l'appareil.</p></div>}
        </div>
      </div>
    </>
  );
}

function Dossier({ o, change }: { o: DossierSensible; change: (o: DossierSensible) => void }) {
  const { utilisateur: u } = useMagasin();
  const [note, setNote] = useState("");
  const { lancer, attente, avis, refuser, effacer } = useAction();
  function ajouter() {
    if (!note.trim()) return refuser("Écrivez la note.");
    const n = { date: aujourdhui(), texte: note.trim(), parNom: u.nom };
    void lancer(() => ajouterNoteSensible(u, o, n), "Note ajoutée.").then((fait) => { if (fait) { setNote(""); change({ ...o, notes: [...o.notes, n] }); } });
  }
  function clore() {
    const closLe = o.closLe ? null : aujourdhui();
    void lancer(() => cloreDossier(u, o, closLe), closLe ? "Dossier clos." : "Dossier rouvert.").then((fait) => fait && change({ ...o, closLe }));
  }
  return (
    <div className="card sens">
      <h2>{numeroDeDossier(o)}, {o.nom}</h2>
      <Ligne nom="Motif">{o.motif}</Ligne>
      <Ligne nom="Tuteur ou responsable">{o.tuteur || "Non indiqué"}</Ligne>
      {[...o.notes].reverse().map((n, i) => <Ligne key={i} nom={formatDate(n.date)}>{n.texte}<br /><span className="note">{n.parNom}</span></Ligne>)}
      {o.closLe ? <p>Clos le {formatDate(o.closLe)}.</p> : <label className="f">Nouvelle note<textarea maxLength={4000} value={note} onChange={(e) => { setNote(e.target.value); effacer(); }} /></label>}
      {avis}
      <div className="row" style={{ gap: 8 }}>
        {!o.closLe && <button type="button" className="btn" disabled={attente} onClick={ajouter}>Ajouter la note</button>}
        <button type="button" className="btn s" disabled={attente} onClick={clore}>{o.closLe ? "Rouvrir le dossier" : "Clore le dossier"}</button>
      </div>
      <p className="note">Une note ne s'efface pas.</p>
    </div>
  );
}
