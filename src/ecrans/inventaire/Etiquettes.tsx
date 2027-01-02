import { useEffect, useRef, useState } from "react";
import { useAction } from "../../composants/action";
import { CASES_PAR_FEUILLE, controlerTaille, filtrerBiens, lireTaille, numeroDeBien, pagesDEtiquettes, type Taille } from "../../domaine/inventaire";
import { peutRegler, peutTenirInventaire } from "../../domaine/roles";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerParametre, useParametre } from "../../donnees/reglages";
import { EtiquetteSeule, FeuilleDEtiquettes } from "../../impressions/Etiquettes";
import { imprimer } from "../../impressions/imprimer";
import { lireNombre } from "../finances/commun";
import { Puces, useMessage } from "../modules/commun";
import { CadreInventaire, useBiensCoches, type Parc } from "./commun";

/** `biens` : identifiants déjà choisis, séparés par des virgules. */
export const Etiquettes = ({ biens }: { biens: string | null }) => (
  <CadreInventaire titre="Étiquettes" chemin="/inventaire/etiquettes">{(d) => <Ouvrir d={d} depart={biens ? biens.split(",") : null} />}</CadreInventaire>
);

function Ouvrir({ d, depart }: { d: Parc; depart: string[] | null }) {
  const { utilisateur: u } = useMagasin();
  const taille = useParametre("etiquettes", lireTaille);
  if (!peutTenirInventaire(u)) return <div className="al warn">Les étiquettes s'impriment depuis le compte qui tient l'inventaire.</div>;
  return taille ? <Contenu d={d} depart={depart} taille={taille} /> : <p role="status">Chargement…</p>;
}

function Contenu({ d, depart, taille }: { d: Parc; depart: string[] | null; taille: Taille }) {
  const { association: { logo } } = useMagasin();
  const [mode, setMode] = useState<"a4" | "une">("a4");
  const [choisis, setChoisis] = useBiensCoches(depart);
  const [premiere, setPremiere] = useState(1);
  const [rang, setRang] = useState(0);
  const [q, setQ] = useState("");
  const [impression, setImpression] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const message = useMessage();
  const inscrits = d.biens.filter((b) => ["service", "demandee"].includes(d.situations.get(b.id)!.etat));
  const tous = filtrerBiens(inscrits, d.situations, "", "");
  const montres = filtrerBiens(inscrits, d.situations, "", q);
  const liste = tous.filter((b) => choisis.includes(b.id));
  const pages = pagesDEtiquettes(liste, premiere);
  const k = Math.min(rang, Math.max(0, liste.length - 1));
  const a4 = mode === "a4";

  useEffect(() => {
    if (!impression) return;
    imprimer(ref.current!, a4 ? "size:A4;margin:0" : `size:${taille.largeur}mm ${taille.hauteur}mm;margin:0`);
    setImpression(false);
  }, [impression, a4, taille]);

  return (
    <div className="cote">
      <div className="col">
        <div className="card">
          <h2 className="petit">Mode d'impression</h2>
          <Puces nom="Mode d'impression" actif={mode} choisir={setMode} choix={[["a4", "Feuille A4, 40 étiquettes"], ["une", "Imprimante d'étiquettes"]]} />
          <p className="note">{a4 ? "4 colonnes et 10 rangées de 52,5 × 29,7 mm, à découper." : "Une étiquette par bien. La fondation n'a pas encore d'imprimante d'étiquettes : la feuille A4 sert d'abord."}</p>
          {!a4 && <ReglerLaTaille key={`${taille.largeur}x${taille.hauteur}`} t={taille} />}
        </div>
        <div className="card">
          <div className="mt"><h2 className="petit">Biens</h2><strong className="num">{liste.length} coché{liste.length > 1 ? "s" : ""}</strong></div>
          <label className="f">Rechercher<input type="search" placeholder="Bien ou numéro" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="chip" onClick={() => { setChoisis([...new Set([...choisis, ...montres.map((b) => b.id)])]); message.effacer(); }}>Tout cocher</button>
            <button type="button" className="chip" onClick={() => setChoisis(choisis.filter((id) => !montres.some((b) => b.id === id)))}>Tout décocher</button>
          </div>
          <div className="col" style={{ gap: 10, maxHeight: 360, overflowY: "auto" }}>
            {montres.map((b) => <label className="ck" key={b.id}><input type="checkbox" checked={choisis.includes(b.id)} onChange={(e) => { setChoisis(e.target.checked ? [...choisis, b.id] : choisis.filter((x) => x !== b.id)); message.effacer(); }} /><span>{numeroDeBien(b)} · {b.designation}</span></label>)}
            {!montres.length && <p>Aucun bien en service.</p>}
          </div>
          {a4 && (
            <>
              <label className="f">Première case à imprimer (feuille déjà entamée)<select value={premiere} onChange={(e) => setPremiere(Number(e.target.value))}>{Array.from({ length: CASES_PAR_FEUILLE }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
              <p className="note">Les cases sont numérotées de gauche à droite, puis de haut en bas. Toucher une case vide de l'aperçu la choisit aussi.</p>
            </>
          )}
          {message.affiche}
          <button type="button" className="btn" onClick={() => { if (!message.refuser(liste.length ? [] : ["Cochez au moins un bien."])) setImpression(true); }}>Imprimer</button>
        </div>
      </div>
      {a4 ? (
        <div className="card">
          <h2 className="petit">Aperçu à l'échelle : feuille A4</h2>
          <p className="note">{pages.length > 1 ? `${pages.length} feuilles, la première est montrée.` : "1 feuille."} Imprimer en « taille réelle » (100 %), sans ajustement à la page.</p>
          <div className="apercu-etiquettes"><FeuilleDEtiquettes cases={pages[0] ?? Array.from({ length: CASES_PAR_FEUILLE }, () => null)} logo={logo} premiere={premiere} choisir={setPremiere} /></div>
          <p className="note">Les traits en pointillé sont des repères de découpe. Les cases hachurées sont considérées comme déjà utilisées. Les numéros de case ne s'impriment pas.</p>
        </div>
      ) : liste.length > 0 && (
        <div className="card">
          <h2 className="petit">Aperçu : étiquette de {taille.largeur} × {taille.hauteur} mm</h2>
          <span className="note">Agrandie</span>
          <div className="apercu-etiquettes une" style={{ "--l": taille.largeur } as React.CSSProperties}><EtiquetteSeule b={liste[k]!} logo={logo} taille={taille} /></div>
          <div className="row"><button type="button" className="btn s" disabled={k === 0} onClick={() => setRang(k - 1)}>Précédente</button><span className="num">{k + 1} sur {liste.length}</span><button type="button" className="btn s" disabled={k === liste.length - 1} onClick={() => setRang(k + 1)}>Suivante</button></div>
          <span className="note">Taille réelle (environ, selon l'écran)</span>
          <div style={{ width: "fit-content", boxShadow: "0 2px 10px rgba(6,34,45,.25)" }}><EtiquetteSeule b={liste[k]!} logo={logo} taille={taille} /></div>
        </div>
      )}
      {impression && <div hidden><div ref={ref}>{a4 ? pages.map((cases, i) => <FeuilleDEtiquettes key={i} cases={cases} logo={logo} />) : liste.map((b) => <EtiquetteSeule key={b.id} b={b} logo={logo} taille={taille} />)}</div></div>}
    </div>
  );
}

/** Taille gardée dans les paramètres. Elle se change ici et dans Paramètres. */
export function ReglerLaTaille({ t }: { t: Taille }) {
  const { utilisateur: u } = useMagasin();
  const permis = peutRegler(u) || peutTenirInventaire(u);
  const [l, setL] = useState(String(t.largeur));
  const [h, setH] = useState(String(t.hauteur));
  const { lancer, attente, avis, refuser, effacer } = useAction();
  function enregistrer() {
    const n = { largeur: lireNombre(l), hauteur: lireNombre(h) };
    const motifs = controlerTaille(n);
    if (motifs.length) return refuser(motifs.join(" "));
    void lancer(() => enregistrerParametre(u.uid, "etiquettes", t, n), "Taille enregistrée.");
  }
  return (
    <>
      <span className="etiquette">Taille de l'étiquette</span>
      <div className="g2">
        <label className="f">Largeur (mm)<input inputMode="decimal" disabled={!permis} value={l} onChange={(e) => { setL(e.target.value); effacer(); }} /></label>
        <label className="f">Hauteur (mm)<input inputMode="decimal" disabled={!permis} value={h} onChange={(e) => { setH(e.target.value); effacer(); }} /></label>
      </div>
      {avis}
      {permis && <button type="button" className="btn s" disabled={attente} onClick={enregistrer}>Enregistrer la taille</button>}
      <p className="note">50 × 30 mm au départ. La taille est gardée dans les paramètres et suit le rouleau de l'imprimante. L'imprimante doit apparaître dans la fenêtre d'impression de l'appareil.</p>
    </>
  );
}
