import { useState } from "react";
import { useAction } from "../../composants/action";
import { comparerBudget, controlerBudget } from "../../domaine/budget";
import { aujourdhui } from "../../domaine/mois";
import { formatUsd, lireMontant } from "../../domaine/montants";
import { peutSaisirFinances } from "../../domaine/roles";
import type { Sens } from "../../domaine/rubriques";
import { enregistrerBudget } from "../../donnees/finances";
import { useMagasin } from "../../donnees/magasin";
import { CadreFinances, type Finances } from "./commun";

export const Budget = () => <CadreFinances titre="Budget annuel" chemin="/finances/budget">{(f) => <Contenu f={f} />}</CadreFinances>;

const TITRES: [Sens, string][] = [["recette", "Recettes"], ["depense", "Dépenses"]];

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const annee = Number(aujourdhui().slice(0, 4));
  /** Année du budget à saisir ; vide : suivi de l'année en cours. */
  const [saisie, setSaisie] = useState<number | null>(null);
  const saisit = peutSaisirFinances(u);
  return (
    <>
      <div className="card">
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className={`chip ${saisie ? "" : "on"}`} aria-pressed={!saisie} onClick={() => setSaisie(null)}>Budget {annee}, suivi</button>
          {saisit && [annee, annee + 1].map((a) => <button type="button" key={a} className={`chip ${saisie === a ? "on" : ""}`} aria-pressed={saisie === a} onClick={() => setSaisie(a)}>Budget {a}, à saisir</button>)}
        </div>
        <p className="note">Le budget est facultatif. Les montants sont en dollars ; les francs comptent à leur équivalent au taux de chaque opération.</p>
      </div>
      {saisie ? <Saisie key={saisie} f={f} annee={saisie} /> : <Suivi f={f} annee={annee} />}
    </>
  );
}

function Suivi({ f, annee }: { f: Finances; annee: number }) {
  const lignes = comparerBudget(f.budgets.find((b) => b.annee === annee), f.livre.lignes, f.rubriques, annee);
  return (
    <div className="cote">
      {TITRES.map(([sens, titre]) => {
        const liste = lignes.filter((l) => l.sens === sens);
        return (
          <div className="card" key={sens}>
            <h2>{titre}</h2>
            {!liste.length && <p>Aucune prévision ni opération.</p>}
            <div>
              {liste.map((l) => {
                const trop = sens === "depense" && l.reste < 0;
                return (
                  <div className="ligne8" key={l.rubrique}>
                    <div className="mt"><b>{l.nom}</b><span className={`tag ${trop ? "bad" : ""}`}>{l.part === null ? "non prévu" : `${Math.round(l.part * 100)} %`}</span></div>
                    <div className={`bar ${trop ? "bad" : ""}`}><i style={{ width: `${l.part === null ? (l.realise > 0 ? 100 : 0) : Math.max(0, Math.min(100, l.part * 100))}%` }} /></div>
                    <div className="mt note num"><span>Réalisé {formatUsd(l.realise)}</span><span>Prévu {formatUsd(l.prevu)}</span></div>
                  </div>
                );
              })}
            </div>
            <div className="dl"><span>Total réalisé</span><span className="num">{formatUsd(liste.reduce((t, l) => t + l.realise, 0))}</span></div>
            <div className="dl"><span>Total prévu</span><span className="num">{formatUsd(liste.reduce((t, l) => t + l.prevu, 0))}</span></div>
          </div>
        );
      })}
    </div>
  );
}

const enTexte = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2).replace(".", ",") : String(cents / 100));

function Saisie({ f, annee }: { f: Finances; annee: number }) {
  const { utilisateur: u, enLigne } = useMagasin();
  const { lancer, attente, avis, refuser, effacer } = useAction();
  const existant = f.budgets.find((b) => b.annee === annee) ?? null;
  const reference = annee - 1;
  const realise = new Map(comparerBudget(undefined, f.livre.lignes, f.rubriques, reference).map((l) => [l.rubrique, l.realise]));
  const rubriques = f.rubriques.filter((r) => r.active || existant?.lignes[r.id]);
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(existant?.lignes ?? {}).map(([id, c]) => [id, enTexte(c)])));
  const [repris, setRepris] = useState(false);
  const cents = (id: string) => (v[id]?.trim() ? lireMontant(v[id], "USD") : 0);
  const total = (sens: Sens) => rubriques.filter((r) => r.sens === sens).reduce((t, r) => t + (cents(r.id) ?? 0), 0);

  function reprendre() {
    setV(Object.fromEntries([...realise].filter(([, c]) => c > 0).map(([id, c]) => [id, String(Math.round(c / 1000) * 10)])));
    setRepris(true);
    effacer();
  }

  function enregistrer() {
    setRepris(false);
    const lignes = Object.fromEntries(rubriques.map((r) => [r.id, cents(r.id)] as const).filter(([, c]) => c !== 0).map(([id, c]) => [id, c ?? -1]));
    const b = { annee, lignes };
    if (!Object.keys(lignes).length) return refuser("Saisissez au moins un montant.");
    const motifs = controlerBudget(b, f.rubriques);
    if (motifs.length) return refuser(motifs.join(" "));
    void lancer(() => enregistrerBudget(u.uid, existant, b), `Budget ${annee} enregistré.`);
  }

  const depasse = total("depense") > total("recette");
  return (
    <>
      <div className="card">
        <div className="row">
          <button type="button" className="btn s" disabled={!realise.size} onClick={reprendre}>Reprendre le réalisé {reference}</button>
          <button type="button" className="btn" disabled={attente || !enLigne} onClick={enregistrer}>Enregistrer le budget {annee}</button>
        </div>
        {!enLigne && <p className="note">L'enregistrement du budget demande internet.</p>}
        {repris && <div className="al ok" role="status">Montants repris, arrondis à la dizaine. Ajustez-les.</div>}
        {avis}
        {depasse && <div className="al warn">Les dépenses prévues dépassent les recettes prévues.</div>}
      </div>
      <div className="cote">
        {TITRES.map(([sens, titre]) => (
          <div className="card" key={sens}>
            <h2>{titre}</h2>
            <div>
              {rubriques.filter((r) => r.sens === sens).map((r) => (
                <div className="ligne8" key={r.id}>
                  <b>{r.nom}</b>
                  <div className="mt">
                    <span className="note num">Réalisé {reference} : {formatUsd(realise.get(r.id) ?? 0)}</span>
                    <input aria-label={`Montant prévu ${annee} en dollars pour ${r.nom}`} inputMode="decimal" value={v[r.id] ?? ""} onChange={(e) => { setV({ ...v, [r.id]: e.target.value }); setRepris(false); effacer(); }} style={{ maxWidth: 130, textAlign: "right" }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="dl"><span>Total prévu</span><span className="num">{formatUsd(total(sens))}</span></div>
          </div>
        ))}
      </div>
    </>
  );
}
