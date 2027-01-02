import { useState } from "react";
import { useAction } from "../../composants/action";
import { lireReglagesEtats, POSTES, PROPOSITIONS, type ReglagesEtats } from "../../domaine/etats";
import { peutRegler } from "../../domaine/roles";
import { controlerRetenues, lireReglagesRetenues, type ReglagesRetenues } from "../../domaine/retenues";
import type { Rubrique } from "../../domaine/rubriques";
import { lireReglagesAgents, type ReglagesAgents } from "../../domaine/service";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerParametre, useParametre } from "../../donnees/reglages";
import { lireTaille } from "../../domaine/inventaire";
import { ReglerLaTaille } from "../inventaire/Etiquettes";
import { Cadre } from "./Cadre";

export const Modeles = () => (
  <Cadre titre="États, paie et agents" chemin="/parametres/modeles" ouvert={peutRegler}>
    {() => <div className="cote"><div className="col"><ModeleDesEtats /></div><div className="col"><ReglagesDesRetenues /><ReglagesDesAgents /><TailleDesEtiquettes /></div></div>}
  </Cadre>
);

function TailleDesEtiquettes() {
  const t = useParametre("etiquettes", lireTaille);
  return <div className="card"><h2>Étiquettes d'inventaire</h2>{t ? <ReglerLaTaille key={`${t.largeur}x${t.hauteur}`} t={t} /> : <p role="status">Chargement…</p>}</div>;
}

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
      <h2 className="petit">Poste officiel de chaque rubrique</h2>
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

/** Retenues sur les salaires : barème, taux et charges de l'employeur. Une case vide veut dire « à confirmer ». */
export function ReglagesDesRetenues() {
  const r = useParametre("retenues", lireReglagesRetenues);
  return <div className="card"><h2>Retenues sur les salaires</h2>{r ? <Retenues key={JSON.stringify(r)} r={r} /> : <p role="status">Chargement…</p>}</div>;
}

const ecrire = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
/** Vide : null. Un texte illisible donne NaN, que le contrôle refuse. */
const lire = (t: string): number | null => (t.trim() ? Number(t.replace(/\s/g, "").replace(",", ".")) : null);

function Retenues({ r }: { r: ReglagesRetenues }) {
  const { utilisateur: u } = useMagasin();
  const [t, setT] = useState({
    de: r.irpp.de, a: r.irpp.a, tranches: r.irpp.tranches.map((x) => ({ jusqua: ecrire(x.jusqua), taux: ecrire(x.taux) })),
    plafond: ecrire(r.irpp.plafond), reduction: ecrire(r.irpp.reduction), personnesMax: ecrire(r.irpp.personnesMax), tranchesReduites: ecrire(r.irpp.tranchesReduites),
    cnss: ecrire(r.cnssSalarie), patronales: r.patronales.map((p) => ({ ...p, taux: ecrire(p.taux) })), affiliation: r.affiliation, valide: r.valide,
  });
  const { lancer, attente, avis, refuser } = useAction();
  const champ = (nom: string, valeur: string, changer: (v: string) => void, mode: "decimal" | "text" = "decimal") => <label className="f">{nom}<input inputMode={mode} value={valeur} onChange={(e) => changer(e.target.value)} /></label>;
  const tranche = (i: number, x: object) => setT({ ...t, tranches: t.tranches.map((y, j) => (j === i ? { ...y, ...x } : y)) });
  const patronale = (i: number, x: object) => setT({ ...t, patronales: t.patronales.map((y, j) => (j === i ? { ...y, ...x } : y)) });

  function enregistrer() {
    const obligatoire = (x: string) => lire(x) ?? NaN;
    const apres: ReglagesRetenues = {
      irpp: {
        de: t.de.trim(), a: t.a.trim(), tranches: t.tranches.map((x) => ({ jusqua: lire(x.jusqua), taux: obligatoire(x.taux) })),
        plafond: obligatoire(t.plafond), reduction: obligatoire(t.reduction), personnesMax: obligatoire(t.personnesMax), tranchesReduites: obligatoire(t.tranchesReduites),
      },
      cnssSalarie: lire(t.cnss), patronales: t.patronales.map((p) => ({ ...p, taux: lire(p.taux) })), affiliation: t.affiliation.trim(), valide: t.valide,
    };
    const motifs = controlerRetenues(apres);
    if (motifs.length) return refuser(motifs.join(" "));
    void lancer(() => enregistrerParametre(u.uid, "retenues", r, apres), "Retenues enregistrées.");
  }

  return (
    <>
      <span className={`tag ${t.valide ? "ok" : "warn"}`} style={{ alignSelf: "flex-start" }}>{t.valide ? "Validé par un comptable" : "Modèle provisoire"}</span>
      <h2 className="petit">IRPP</h2>
      <p className="note">L'IRPP remplace l'IPR depuis janvier 2026. Le barème de départ vient de la loi n° 23/053. Celui de 2027 reste à confirmer : l'application ne propose aucun impôt hors des mois écrits ici.</p>
      <div className="g2 large">{champ("Premier mois du barème", t.de, (de) => setT({ ...t, de }), "text")}{champ("Dernier mois du barème", t.a, (a) => setT({ ...t, a }), "text")}</div>
      {t.tranches.map((x, i) => (
        <div className="g2" key={i}>
          {champ(`Limite de la tranche ${i + 1}, par an (CDF)`, x.jusqua, (jusqua) => tranche(i, { jusqua }))}
          {champ(`Taux de la tranche ${i + 1} (%)`, x.taux, (taux) => tranche(i, { taux }))}
        </div>
      ))}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="chip" onClick={() => setT({ ...t, tranches: [...t.tranches, { jusqua: "", taux: "" }] })}>Ajouter une tranche</button>
        {t.tranches.length > 0 && <button type="button" className="chip" onClick={() => setT({ ...t, tranches: t.tranches.slice(0, -1) })}>Retirer la dernière</button>}
      </div>
      <div className="g2 large">
        {champ("Impôt au plus, en part du revenu (%)", t.plafond, (plafond) => setT({ ...t, plafond }))}
        {champ("Réduction par personne à charge (%)", t.reduction, (reduction) => setT({ ...t, reduction }))}
        {champ("Personnes à charge comptées, au plus", t.personnesMax, (personnesMax) => setT({ ...t, personnesMax }))}
        {champ("Tranches qui ouvrent droit à la réduction", t.tranchesReduites, (tranchesReduites) => setT({ ...t, tranchesReduites }))}
      </div>
      <h2 className="petit">Cotisations</h2>
      <div className="g2 large">
        {champ("CNSS, part du salarié (%)", t.cnss, (cnss) => setT({ ...t, cnss }))}
        {champ("Numéro de la fondation à la sécurité sociale", t.affiliation, (affiliation) => setT({ ...t, affiliation }), "text")}
      </div>
      {t.patronales.map((p, i) => (
        <div className="g2" key={p.libelle} style={{ alignItems: "end" }}>
          {champ(`${p.libelle}, employeur (%)`, p.taux, (taux) => patronale(i, { taux }))}
          <label className="ck"><input type="checkbox" aria-label={`${p.libelle} confirmé`} checked={p.confirme} onChange={(e) => patronale(i, { confirme: e.target.checked })} /><span>{p.confirme ? "Confirmé" : "À confirmer"}</span></label>
        </div>
      ))}
      <label className="ck"><input type="checkbox" checked={t.valide} onChange={(e) => setT({ ...t, valide: e.target.checked })} /><span>Un comptable a validé ces taux. La mention « modèle provisoire » peut disparaître des bulletins.</span></label>
      {avis}
      <button type="button" className="btn" disabled={attente} onClick={enregistrer}>Enregistrer les retenues</button>
    </>
  );
}

export function ReglagesDesAgents() {
  const r = useParametre("agents", lireReglagesAgents);
  return <div className="card"><h2>Cartes de service</h2>{r ? <Cartes key={JSON.stringify(r)} r={r} /> : <p role="status">Chargement…</p>}</div>;
}

function Cartes({ r }: { r: ReglagesAgents }) {
  const { utilisateur: u, association } = useMagasin();
  const [mois, setMois] = useState(String(r.validiteMois));
  const [telephone, setTelephone] = useState(r.telephonePerte);
  const { lancer, attente, avis, refuser } = useAction();
  function enregistrer() {
    if (!/^[1-9]\d?$/.test(mois.trim())) return refuser("La validité va de 1 à 99 mois.");
    void lancer(() => enregistrerParametre(u.uid, "agents", r, { ...r, validiteMois: Number(mois), telephonePerte: telephone.trim() }), "Réglages enregistrés.");
  }
  return (
    <>
      <label className="f">Validité d'une carte de service, en mois<input inputMode="numeric" value={mois} onChange={(e) => setMois(e.target.value)} /></label>
      <label className="f">Téléphone à appeler si la carte est retrouvée<input type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} /></label>
      <p className="note">Sans numéro ici, la carte porte celui de la fondation{association.telephone ? ` (${association.telephone})` : ", à saisir dans « Identité »"}.</p>
      {avis}
      <button type="button" className="btn" disabled={attente} onClick={enregistrer}>Enregistrer les cartes de service</button>
    </>
  );
}
