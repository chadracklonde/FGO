import { useState } from "react";
import { useAbsence } from "../../composants/Absence";
import { useAction } from "../../composants/action";
import { Etapes } from "../../composants/Circuit";
import { AVIS_DU_TRESORIER, budgetApprouve, comparerBudget, controlerAvisBudget, controlerBudget, ETATS_BUDGET, suivreBudget, type AvisDuTresorier, type EtatBudget } from "../../domaine/budget";
import { controlerMotif, qualiteDePresidence, titreDuCircuit, type Qualite } from "../../domaine/circuit";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatUsd, lireMontant } from "../../domaine/montants";
import { peutSaisirFinances, type Utilisateur } from "../../domaine/roles";
import type { Sens } from "../../domaine/rubriques";
import { agir, auNom } from "../../donnees/assistance";
import { deciderBudget, donnerAvisBudget, enregistrerBudget, transmettreBudget } from "../../donnees/finances";
import { useMagasin } from "../../donnees/magasin";
import { CadreFinances, type Finances } from "./commun";

export const Budget = () => <CadreFinances titre="Budget annuel" chemin="/finances/budget">{(f) => <Contenu f={f} />}</CadreFinances>;

const TITRES: [Sens, string][] = [["recette", "Recettes"], ["depense", "Dépenses"]];

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const annee = Number(aujourdhui().slice(0, 4));
  const [vue, setVue] = useState(annee);
  /** Année du budget à saisir ; vide : suivi de l'année en cours. */
  const [saisie, setSaisie] = useState<number | null>(null);
  const saisit = peutSaisirFinances(u);
  return (
    <>
      <div className="card">
        <div className="row" style={{ gap: 8 }}>
          {[annee, annee + 1].map((a) => <button type="button" key={a} className={`chip ${!saisie && vue === a ? "on" : ""}`} aria-pressed={!saisie && vue === a} onClick={() => { setSaisie(null); setVue(a); }}>Budget {a}, suivi</button>)}
          {saisit && [annee, annee + 1].map((a) => <button type="button" key={`s${a}`} className={`chip ${saisie === a ? "on" : ""}`} aria-pressed={saisie === a} onClick={() => setSaisie(a)}>Budget {a}, à préparer</button>)}
        </div>
        <p className="note">Le comptable prépare, le Directeur exécutif transmet, le Trésorier général donne son avis, le Président approuve. Les montants sont en dollars ; les francs comptent à leur équivalent au taux de chaque opération.</p>
      </div>
      {saisie ? <Saisie key={saisie} f={f} annee={saisie} /> : <><CircuitDuBudget key={vue} f={f} annee={vue} /><Suivi f={f} annee={vue} /></>}
    </>
  );
}

function Suivi({ f, annee }: { f: Finances; annee: number }) {
  const approuve = budgetApprouve(annee, f.decisions_budgets);
  const lignes = comparerBudget(approuve, f.livre.lignes, f.rubriques, annee);
  return (
    <>
    {!approuve && <div className="al info">Aucun budget {annee} approuvé : le réalisé s'affiche sans prévision.</div>}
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
    </>
  );
}

const CLASSES: Partial<Record<EtatBudget, string>> = { approuve: "ok", renvoye: "bad", a_preparer: "" };
type Jour = { le: number };
const leJour = (x: Jour) => formatDate(aujourdhui(new Date(x.le)));

/** Étapes du budget et action de la personne connectée. Chaque version suit tout le circuit. */
export function CircuitDuBudget({ f, annee }: { f: Finances; annee: number }) {
  const { utilisateur: u, enLigne } = useMagasin();
  const s = suivreBudget(annee, f);
  const { budget, transmission, avis, decision, etat } = s;
  const [choix, setChoix] = useState<AvisDuTresorier>("favorable");
  const [texte, setTexte] = useState("");
  const [voir, setVoir] = useState(false);
  const { lancer, attente, avis: retour, refuser, effacer } = useAction();
  const absence = useAbsence();
  const secours = u.role === "superadmin";
  const direction = (x: Utilisateur): Qualite | null => (x.role === "directeur" ? "directeur" : x.role === "secretaire_general" ? "absence" : null);
  const presidence = (x: Utilisateur) => ((transmission?.pour ?? transmission?.par) === x.uid ? null : qualiteDePresidence(x, "budgets", 0, f.delegations, aujourdhui()));
  const total = (sens: Sens) => f.rubriques.filter((r) => r.sens === sens).reduce((t, r) => t + (budget?.lignes[r.id] ?? 0), 0);
  const faire = (permis: (x: Utilisateur) => boolean, ecrire: () => Promise<void>, succes: string) => agir(u, permis, () => void lancer(ecrire, succes).then((ok) => { if (ok) setTexte(""); }));
  const champ = (nom: string) => <label className="f">{nom}<textarea maxLength={300} value={texte} onChange={(e) => { setTexte(e.target.value); effacer(); }} /></label>;

  function decider(approuve: boolean) {
    const motifs = controlerMotif(approuve, texte);
    if (motifs.length) return refuser("Indiquez le motif du renvoi.");
    faire((x) => !!presidence(x), () => deciderBudget(u, budget!, approuve, texte, presidence(auNom(u))!), approuve ? `Budget ${annee} approuvé.` : "Budget renvoyé au comptable.");
  }
  const desactive = attente || !enLigne;
  return (
    <>
      <div className="card">
        <div className="mt"><h2>Budget annuel {annee}</h2><span className={`tag ${CLASSES[etat] ?? "warn"}`}>{ETATS_BUDGET[etat]}</span></div>
        {!!budget && (
          <>
            <div>
              <div className="dl"><span>Recettes prévues</span><span className="num">{formatUsd(total("recette"))}</span></div>
              <div className="dl"><span>Dépenses prévues</span><span className="num">{formatUsd(total("depense"))}</span></div>
            </div>
            <button type="button" className="chip" style={{ alignSelf: "flex-start" }} aria-expanded={voir} onClick={() => setVoir(!voir)}>{voir ? "Masquer les rubriques" : "Voir les rubriques"}</button>
            {voir && <div>{f.rubriques.filter((r) => budget.lignes[r.id]).map((r) => <div className="dl" key={r.id}><span>{r.nom}</span><span className="num">{formatUsd(budget.lignes[r.id]!)}</span></div>)}</div>}
            {budget.parNom && <p className="note">Version {budget.rang}, préparée par {budget.parNom}{budget.le && `, le ${leJour({ le: budget.le })}`}.</p>}
          </>
        )}
      </div>
      <div className="card">
        <h2 className="petit">Avis et décision</h2>
        <Etapes etapes={[
          ["Préparation par le comptable", etat === "a_preparer" ? "attendue" : "faite", etat !== "a_preparer"],
          ["Transmission par le Directeur exécutif", transmission ? `faite par ${titreDuCircuit(transmission)}, le ${leJour(transmission)}` : "attendue", !!transmission],
          ["Avis du Trésorier général", avis ? `${AVIS_DU_TRESORIER[avis.avis]}, ${avis.parNom}, le ${leJour(avis)}` : "attendu", !!avis],
          ["Approbation du Président", decision ? `${decision.approuve ? "donnée" : "renvoyé"} par ${titreDuCircuit(decision)}, le ${leJour(decision)}` : "attendue", !!decision?.approuve],
        ]} />
        {avis?.observations && <div className="al warn">Observations du Trésorier : {avis.observations}</div>}
        {decision?.motif && <div className="al warn">Motif : {decision.motif}</div>}
      </div>
      {etat === "a_transmettre" && (secours || direction(u)) && (
        <div className="card"><h2 className="petit">Transmission</h2>{absence.champ}<button type="button" className="btn" disabled={desactive} onClick={() => absence.manque() || faire((x) => !!direction(x), () => transmettreBudget(u, budget!, direction(auNom(u))!), "Budget transmis au Trésorier général.")}>Transmettre au Trésorier général</button></div>
      )}
      {etat === "au_tresorier" && (secours || u.role === "tresorier") && (
        <div className="card">
          <h2 className="petit">Avis du Trésorier</h2>
          <label className="f">Avis<select value={choix} onChange={(e) => { setChoix(e.target.value as AvisDuTresorier); effacer(); }}>{Object.entries(AVIS_DU_TRESORIER).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          {champ("Observations")}
          <button type="button" className="btn" disabled={desactive} onClick={() => {
            const motifs = controlerAvisBudget(choix, texte);
            if (motifs.length) return refuser(motifs.join(" "));
            faire((x) => x.role === "tresorier", () => donnerAvisBudget(u, budget!, choix, texte), "Avis transmis au Président.");
          }}>Transmettre au Président</button>
        </div>
      )}
      {etat === "au_president" && (secours || presidence(u)) && (
        <div className="card">
          <h2 className="petit">Décision du Président</h2>
          {champ("Motif, si renvoi")}
          <div className="row"><button type="button" className="btn" disabled={desactive} onClick={() => decider(true)}>Approuver le budget</button><button type="button" className="btn s" disabled={desactive} onClick={() => decider(false)}>Renvoyer pour révision</button></div>
        </div>
      )}
      {retour}
      {!enLigne && etat !== "approuve" && <p className="note">Les étapes du budget demandent internet.</p>}
    </>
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
    void lancer(() => enregistrerBudget(u, existant, b), `Budget ${annee} enregistré. Le Directeur exécutif peut le transmettre.`);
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
