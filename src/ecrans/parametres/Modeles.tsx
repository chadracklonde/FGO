import { useState } from "react";
import { useAction } from "../../composants/action";
import { lireReglagesEtats, POSTES, PROPOSITIONS, type ReglagesEtats } from "../../domaine/etats";
import { peutRegler } from "../../domaine/roles";
import type { Rubrique } from "../../domaine/rubriques";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerParametre, useParametre } from "../../donnees/reglages";
import { Cadre } from "./Cadre";

export const Modeles = () => (
  <Cadre titre="États, paie et agents" chemin="/parametres/modeles" ouvert={peutRegler}>
    {() => <div className="cote"><div className="col"><ModeleDesEtats /></div></div>}
  </Cadre>
);

/** Modèle des états annuels : textes, postes et correspondance des rubriques. */
export function ModeleDesEtats() {
  const r = useParametre("etats", lireReglagesEtats);
  const { liste } = useListe<Rubrique>("rubriques");
  return <div className="card"><h2>États annuels</h2>{r && liste ? <Etats key={JSON.stringify(r)} r={r} rubriques={liste} /> : <p role="status">Chargement…</p>}</div>;
}

function Etats({ r, rubriques }: { r: ReglagesEtats; rubriques: Rubrique[] }) {
  const { utilisateur: u } = useMagasin();
  const [v, setV] = useState(r);
  const { lancer, attente, avis, refuser } = useAction();
  const ids = new Set(rubriques.map((x) => x.id));
  const classer = (id: string, ref: string) => setV({ ...v, correspondance: { ...v.correspondance, [id]: ref } });

  function enregistrer() {
    if ([v.referentiel, v.titres.recettes, v.titres.tresorerie, ...v.signataires, ...Object.values(v.postes)].some((x) => !x.trim())) return refuser("Aucun libellé ne peut être vide.");
    void lancer(() => enregistrerParametre(u.uid, "etats", r, { ...v, correspondance: Object.fromEntries(Object.entries(v.correspondance).filter(([, ref]) => ref)) }), "Modèle enregistré.");
  }

  return (
    <>
      <span className={`tag ${v.valide ? "ok" : "warn"}`} style={{ alignSelf: "flex-start" }}>{v.valide ? "Validé par un comptable" : "Modèle provisoire"}</span>
      <label className="f">Référentiel<input value={v.referentiel} onChange={(e) => setV({ ...v, referentiel: e.target.value })} /></label>
      <label className="f">Titre du premier document<input value={v.titres.recettes} onChange={(e) => setV({ ...v, titres: { ...v.titres, recettes: e.target.value } })} /></label>
      <label className="f">Titre du second document<input value={v.titres.tresorerie} onChange={(e) => setV({ ...v, titres: { ...v.titres, tresorerie: e.target.value } })} /></label>
      <details><summary><b>Signataires</b></summary>
        {v.signataires.map((s, i) => <label className="f" key={i}>Signataire {i + 1}<input value={s} onChange={(e) => setV({ ...v, signataires: v.signataires.map((x, j) => (j === i ? e.target.value : x)) })} /></label>)}
      </details>
      <details><summary><b>Libellés des postes</b></summary>
        {POSTES.map((p) => <label className="f" key={p.ref}>{p.ref}, {p.sens === "recette" ? "recettes" : "dépenses"}<input value={v.postes[p.ref] ?? ""} onChange={(e) => setV({ ...v, postes: { ...v.postes, [p.ref]: e.target.value } })} /></label>)}
      </details>
      <h3>Poste officiel de chaque rubrique</h3>
      <button type="button" className="btn s" onClick={() => setV({ ...v, correspondance: { ...Object.fromEntries(Object.entries(PROPOSITIONS).filter(([id]) => ids.has(id))), ...Object.fromEntries(Object.entries(v.correspondance).filter(([, x]) => x)) } })}>Reprendre la classification proposée</button>
      <p className="note">La proposition vient du modèle préparé pour la fondation. Un comptable doit la confirmer ; les rubriques laissées vides restent à trancher avec lui.</p>
      <div className="g2 large">
        {rubriques.map((x) => (
          <label className="f" key={x.id}><span>{x.nom} <span className="note">({x.sens === "recette" ? "recette" : "dépense"})</span></span>
            <select aria-label={`Poste officiel : ${x.nom}`} value={v.correspondance[x.id] ?? ""} onChange={(e) => classer(x.id, e.target.value)}>
              <option value="">À classer</option>
              {POSTES.filter((p) => p.sens === x.sens).map((p) => <option key={p.ref} value={p.ref}>{p.ref} · {v.postes[p.ref]}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="ck"><input type="checkbox" checked={v.valide} onChange={(e) => setV({ ...v, valide: e.target.checked })} /><span>Un comptable a validé ce modèle. La mention « modèle provisoire » peut disparaître.</span></label>
      {avis}
      <button type="button" className="btn" disabled={attente} onClick={enregistrer}>Enregistrer le modèle</button>
    </>
  );
}
