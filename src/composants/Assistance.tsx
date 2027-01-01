import { useEffect, useRef, useState } from "react";
import type { Compte } from "../domaine/administration";
import { assistables, nomEtRole, type Assistance } from "../domaine/assistance";
import { formatInstant } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { useListe } from "../donnees/administration";
import { definirAssistance, useAssistance } from "../donnees/assistance";
import { useMagasin } from "../donnees/magasin";

/** Bande du super admin : au nom de qui il agit, et pourquoi. */
export function BandeAssistance() {
  const { utilisateur: u } = useMagasin();
  return u.role === "superadmin" ? <Bande u={u} /> : null;
}

function Bande({ u }: { u: Utilisateur }) {
  const { enCours, attendu } = useAssistance(u.uid);
  const [coche, setCoche] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (attendu) ref.current?.scrollIntoView?.({ block: "center" }); }, [attendu]);
  const ouvert = coche || !!attendu;
  const fermer = () => { setCoche(false); definirAssistance(u.uid, enCours); };

  return (
    <div ref={ref} className="card assistance">
      {enCours ? (
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span>Vous agissez au nom de <b>{enCours.pour.nom}</b>. Motif : {enCours.motif}.</span>
          <span className="row" style={{ gap: 6 }}>
            <button type="button" className="chip" onClick={() => setCoche(true)}>Changer</button>
            <button type="button" className="chip" onClick={() => { setCoche(false); definirAssistance(u.uid, null); }}>Terminer</button>
          </span>
        </div>
      ) : (
        <label className="ck"><input type="checkbox" checked={ouvert} onChange={(e) => (e.target.checked ? setCoche(true) : fermer())} />J'agis au nom de quelqu'un</label>
      )}
      {attendu && <div className="al bad" role="alert">{enCours ? `${enCours.pour.nom} n'a pas le droit de faire cette action. Choisissez une autre personne, puis recommencez.` : "Indiquez au nom de qui vous agissez, et pourquoi, puis recommencez l'action."}</div>}
      {ouvert && <Choix u={u} motifDeDepart={enCours?.motif ?? ""} permis={attendu} fini={() => setCoche(false)} />}
    </div>
  );
}

function Choix({ u, motifDeDepart, permis, fini }: { u: Utilisateur; motifDeDepart: string; permis: ((x: Utilisateur) => boolean) | null; fini: () => void }) {
  const { liste } = useListe<Compte>("utilisateurs");
  const [uid, setUid] = useState("");
  const [motif, setMotif] = useState(motifDeDepart);
  const [erreur, setErreur] = useState(false);
  const personnes = assistables(liste ?? [], permis);
  const choisie = personnes.find((x) => x.uid === uid);

  function commencer() {
    if (!choisie || !motif.trim()) return setErreur(true);
    definirAssistance(u.uid, { pour: choisie, motif: motif.trim() });
    fini();
  }
  return (
    <>
      <div className="g2 large">
        <label className="f">Au nom de<select value={choisie ? uid : ""} onChange={(e) => { setUid(e.target.value); setErreur(false); }}><option value="">Choisir</option>{personnes.map((x) => <option key={x.uid} value={x.uid}>{nomEtRole(x)}</option>)}</select></label>
        <label className="f">Motif<input maxLength={200} value={motif} onChange={(e) => { setMotif(e.target.value); setErreur(false); }} /></label>
      </div>
      {liste && !personnes.length && <p className="note">Aucun compte actif n'a ce droit. Créez-le dans Paramètres, Utilisateurs.</p>}
      {erreur && <div className="al bad" role="alert">Choisissez la personne et écrivez le motif.</div>}
      <div className="row"><button type="button" className="btn" onClick={commencer}>Commencer</button></div>
      <p className="note">Les documents portent le nom de cette personne. L'historique note que le super administrateur a agi, avec le motif ; les personnes qui voient la fiche ou le reçu le lisent.</p>
    </>
  );
}

/** Ce que le super admin a fait sur cet objet au nom d'une autre personne. `dans` : traces des finances ou des agents. */
export function NotesAssistance({ objet, seulement, dans }: { objet: string; seulement?: RegExp; dans?: Assistance[] }) {
  const { assistances } = useMagasin();
  const notes = (dans ?? assistances).filter((a) => a.objet === objet && (!seulement || seulement.test(a.action))).sort((a, b) => b.le - a.le);
  return notes.map((a) => (
    <p className="note" key={a.id}>{a.action[0]!.toUpperCase() + a.action.slice(1)} : fait par le super administrateur au nom de {a.pourNom}, {formatInstant(a.le)}. Motif : {a.motif}.{a.propre && " Il avait aussi fait la saisie d'origine."}</p>
  ));
}
