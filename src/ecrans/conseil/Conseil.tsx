import { useState } from "react";
import { VoirImage } from "../../composants/Image";
import { controlerPv, ETATS_ACTE, etatActe, listeDesDecisions, numeroSuivant, prochainPv, REUNIONS, type Acte, type EtatActe, type ProcesVerbal, type Reunion, type ValidationActe } from "../../domaine/conseil";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutTenirConseil, peutVoirActes, peutVoirConseil } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { enregistrerActe, enregistrerPv, joindreCopie } from "../../donnees/conseil";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { BoutonPhoto } from "../finances/commun";
import { Cadre, SuiteDeValidation, useChamps, useMessage } from "../modules/commun";

export const prochainActe = (actes: Pick<Acte, "numero">[], jour: string) => numeroSuivant(`R-${jour.slice(0, 4)}-`, actes.map((a) => a.numero), 2);
export const CLASSES_ACTE: Record<EtatActe, string> = { pris: "ok", a_valider: "warn", valide: "ok", renvoye: "bad" };

export function Conseil() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirActes(u);
  const voitPv = peutVoirConseil(u);
  const { liste: pvs } = useListe<ProcesVerbal>(voitPv ? "proces_verbaux" : null);
  const { liste: actes } = useListe<Acte>(ouvert ? "actes" : null);
  const { liste: validations } = useListe<ValidationActe>(ouvert ? "validations_actes" : null);
  return (
    <Cadre titre="Procès-verbaux et actes" chemin="/conseil" ouvert={ouvert} donnees={actes && validations && (pvs || !voitPv) ? { actes, validations, pvs: pvs ?? [] } : null}>
      {(d) => (
        <div className="cote">
          {voitPv && <ProcesVerbaux pvs={d.pvs} />}
          <Actes {...d} />
        </div>
      )}
    </Cadre>
  );
}

function ProcesVerbaux({ pvs }: { pvs: ProcesVerbal[] }) {
  const { utilisateur: u } = useMagasin();
  const tient = peutTenirConseil(u);
  const [saisie, setSaisie] = useState<ProcesVerbal | "nouveau" | null>(null);
  const [lu, setLu] = useState<string | null>(null);
  const message = useMessage();
  return (
    <div className="col">
      <div className="card">
        <div className="mt"><h2>Procès-verbaux</h2>{tient && !saisie && <button type="button" className="btn s" onClick={() => { setSaisie("nouveau"); message.effacer(); }}>Nouveau procès-verbal</button>}</div>
        {message.affiche}
        {saisie && <SaisiePv key={saisie === "nouveau" ? "nouveau" : saisie.id} pvs={pvs} avant={saisie === "nouveau" ? undefined : saisie} fini={(texte) => { setSaisie(null); if (texte) message.ok(texte); }} />}
        {!pvs.length && <p>Aucun procès-verbal.</p>}
        {[...pvs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).map((p) => (
          <div className="ligne8" key={p.id}>
            <div className="mt"><b>{p.id}</b><span className={`tag ${p.signe ? "ok" : "warn"}`}>{p.signe ? "Signé" : "Projet"}</span></div>
            <span className="note">{REUNIONS[p.reunion]}, {formatDate(p.date)}. {listeDesDecisions(p).length} décision{listeDesDecisions(p).length > 1 ? "s" : ""}.</span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="chip" aria-label={`${lu === p.id ? "Masquer" : "Lire"} : ${p.id}`} aria-expanded={lu === p.id} onClick={() => setLu(lu === p.id ? null : p.id)}>{lu === p.id ? "Masquer" : "Lire"}</button>
              {tient && !p.signe && <button type="button" className="chip" aria-label={`Corriger : ${p.id}`} onClick={() => setSaisie(p)}>Corriger</button>}
              {tient && !p.signe && <BoutonPhoto texte="Joindre la copie signée" reduire={reduireSouche} choisie={(image) => { joindreCopie(u, p, image); message.ok("Copie signée jointe : le procès-verbal ne se modifie plus."); }} />}
            </div>
            {lu === p.id && (
              <>
                {p.presents && <p className="note">Présents : {p.presents}</p>}
                <ol>{listeDesDecisions(p).map((x, i) => <li key={i}>{x}</li>)}</ol>
                {p.signe && <VoirImage collection="copies_conseil" id={p.id} texte="Voir la copie signée" nom={`Copie signée, ${p.id}`} />}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SaisiePv({ pvs, avant, fini }: { pvs: ProcesVerbal[]; avant: ProcesVerbal | undefined; fini: (texte?: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const { s, lier } = useChamps({ reunion: avant?.reunion ?? "conseil", date: avant?.date ?? jour, presents: avant?.presents ?? "", decisions: avant?.decisions ?? "" }, message.effacer);
  function enregistrer() {
    if (message.refuser(controlerPv(s, jour))) return;
    const numero = avant?.id ?? prochainPv(pvs.map((p) => p.id), s.date);
    enregistrerPv(u, numero, { ...s, reunion: s.reunion as Reunion }, !!avant);
    fini(`${numero} enregistré. Imprimez-le, faites-le signer, puis joignez la copie signée.`);
  }
  return (
    <div className="encart col">
      <div className="g2 large">
        <label className="f">Réunion<select {...lier("reunion")}>{Object.entries(REUNIONS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Date<input type="date" max={jour} {...lier("date")} /></label>
      </div>
      <label className="f">Présents<textarea maxLength={4000} {...lier("presents")} /></label>
      <label className="f">Décisions, une par ligne<textarea maxLength={4000} rows={5} {...lier("decisions")} /></label>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" onClick={enregistrer}>Enregistrer le projet</button>
        <button type="button" className="btn s" onClick={() => fini()}>Renoncer</button>
      </div>
    </div>
  );
}

function Actes({ actes, validations, pvs }: { actes: Acte[]; validations: ValidationActe[]; pvs: ProcesVerbal[] }) {
  const { utilisateur: u } = useMagasin();
  const [ouvert, setOuvert] = useState(false);
  const message = useMessage();
  return (
    <div className="card">
      <div className="mt"><h2>Actes et résolutions</h2>{peutTenirConseil(u) && !ouvert && <button type="button" className="btn s" onClick={() => { setOuvert(true); message.effacer(); }}>Nouvel acte</button>}</div>
      {message.affiche}
      {ouvert && <SaisieActe actes={actes} pvs={pvs} fini={(texte) => { setOuvert(false); if (texte) message.ok(texte); }} />}
      {!actes.length && <p>Aucun acte.</p>}
      {[...actes].sort((a, b) => b.numero.localeCompare(a.numero)).map((a) => {
        const v = validations.find((x) => x.id === a.id);
        const etat = etatActe(a, v);
        return (
          <div className="ligne8" key={a.id}>
            <div className="mt"><b>{a.titre}</b><span className={`tag ${CLASSES_ACTE[etat]}`}>{ETATS_ACTE[etat]}</span></div>
            <span className="note num">{a.numero}, {formatDate(a.date)}{a.pv && `, ${a.pv}`}. Par {a.parNom}.</span>
            {a.texte && <p>{a.texte}</p>}
            <SuiteDeValidation v={v} />
          </div>
        );
      })}
      <p className="note">Un acte enregistré ne se modifie pas. Une décision stratégique prend effet après la validation du Président.</p>
    </div>
  );
}

function SaisieActe({ actes, pvs, fini }: { actes: Acte[]; pvs: ProcesVerbal[]; fini: (texte?: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const { s, lier } = useChamps({ titre: "", texte: "", date: jour, pv: "" }, message.effacer);
  const [strategique, setStrategique] = useState(false);
  function enregistrer() {
    if (message.refuser([...(s.titre.trim() ? [] : ["Indiquez l'intitulé."]), ...(!s.date || s.date > jour ? ["La date est à corriger."] : [])])) return;
    const numero = prochainActe(actes, s.date);
    enregistrerActe(u, { numero, titre: s.titre, texte: s.texte, date: s.date, strategique, pv: s.pv || null });
    fini(strategique ? `${numero} soumis au Président.` : `${numero} enregistré.`);
  }
  return (
    <div className="encart col">
      <label className="f">Intitulé<input maxLength={300} {...lier("titre")} /></label>
      <label className="f">Texte de l'acte<textarea maxLength={4000} rows={4} {...lier("texte")} /></label>
      <div className="g2 large">
        <label className="f">Date<input type="date" max={jour} {...lier("date")} /></label>
        <label className="f">Procès-verbal<select {...lier("pv")}><option value="">Aucun</option>{pvs.map((p) => <option key={p.id}>{p.id}</option>)}</select></label>
      </div>
      <label className="ck"><input type="checkbox" checked={strategique} onChange={(e) => setStrategique(e.target.checked)} />Décision stratégique, à valider par le Président</label>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" onClick={enregistrer}>Enregistrer l'acte</button>
        <button type="button" className="btn s" onClick={() => fini()}>Renoncer</button>
      </div>
    </div>
  );
}
