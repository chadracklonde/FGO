import { useRef, useState } from "react";
import { useAction } from "../../composants/action";
import { telecharger } from "../../composants/partage";
import { Lien } from "../../composants/Route";
import { etatAnnuel, etatsEnTableur, lignesDesEtats, lireReglagesEtats, manquesDesEtats, type EtapeDesEtats, type ReglagesEtats } from "../../domaine/etats";
import { aujourdhui } from "../../domaine/mois";
import { peutControler, peutRegler, peutSaisirFinances, peutVoirDons, peutVoirInventaire } from "../../domaine/roles";
import { dernierTaux } from "../../domaine/versement";
import { agir } from "../../donnees/assistance";
import { marquerEtats } from "../../donnees/finances";
import { useMagasin } from "../../donnees/magasin";
import { useParametre } from "../../donnees/reglages";
import { EtatsImprimes } from "../../impressions/Etats";
import { imprimer } from "../../impressions/imprimer";
import { CadreFinances, nomDeRubrique, type Finances } from "./commun";

export function EtatsAnnuels() {
  const r = useParametre("etats", lireReglagesEtats);
  return <CadreFinances titre="États annuels" chemin="/finances/etats">{(f) => (r ? <Contenu f={f} r={r} /> : <p role="status">Chargement du modèle…</p>)}</CadreFinances>;
}

const ETATS = ["Année non close", "Close, à vérifier", "Vérifiés, à signer", "Signés"];

function Contenu({ f, r }: { f: Finances; r: ReglagesEtats }) {
  const { utilisateur: u, association, versements, enLigne } = useMagasin();
  const enCours = Number(aujourdhui().slice(0, 4));
  const annees = [...new Set([enCours, ...f.livre.lignes.map((l) => l.annee), ...f.exercices.map((e) => e.annee)])].sort((a, b) => b - a);
  const [annee, setAnnee] = useState(annees.find((a) => a < enCours) ?? enCours);
  const [page, setPage] = useState<0 | 1 | 2>(0);
  const { lancer, attente, avis, refuser, effacer } = useAction();
  const ref = useRef<HTMLDivElement>(null);

  const exercice = f.exercices.find((e) => e.annee === annee);
  const fait = (etape: EtapeDesEtats) => f.etats_annuels.find((x) => x.annee === annee && x.etape === etape);
  const avancement = !exercice ? 0 : !fait("verifies") ? 1 : !fait("signes") ? 2 : 3;
  const taux = exercice?.taux ?? dernierTaux([...versements, ...f.ecritures]) ?? null;
  const etat = etatAnnuel({ annee, lignes: f.livre.lignes, comptes: f.comptes, exercices: f.exercices, correspondance: r.correspondance, tauxCloture: taux });
  const lignes = lignesDesEtats(f.livre.lignes, annee, f.rubriques, r);
  const sansPoste = [...new Set(etat.sansPoste)].map((id) => nomDeRubrique(f, id));
  const manques = manquesDesEtats({ clos: !!exercice, verifie: !!fait("verifies"), sansPoste, reglages: r });
  const provisoire = manques.length > 0;

  function verifier() {
    const avant = manquesDesEtats({ clos: !!exercice, verifie: true, sansPoste, reglages: r });
    if (avant.length) return refuser(avant.join(" "));
    marquer("verifies");
  }
  const marquer = (etape: EtapeDesEtats) => agir(u, etape === "verifies" ? peutControler : peutSaisirFinances, () => void lancer(() => marquerEtats(u, annee, etape), etape === "verifies" ? "États vérifiés. Ils peuvent être imprimés et signés." : "États marqués comme signés."));

  const pret = { etat: exercice ? "Prêt" : "Provisoire, année non close", cls: exercice ? "ok" : "warn" };
  const documents = [
    { nom: r.titres.recettes, source: "Écritures de l'exercice", ...pret },
    { nom: r.titres.tresorerie, source: "Soldes des caisses et de la banque", ...pret },
    { nom: "Inventaire des biens", source: "Tenu dans le module Inventaire", etat: "Voir l'inventaire", cls: "", a: "/inventaire" },
    { nom: "Registre des donateurs", source: "Tenu dans le module Dons", etat: "Voir le registre", cls: "", a: "/dons" },
    { nom: "Notes annexes", source: "Rédigées avec le comptable", etat: "À compléter", cls: "warn" },
    { nom: "Modèle et correspondance des rubriques", source: sansPoste.length ? `Sans poste officiel : ${sansPoste.join(", ")}` : "Toutes les rubriques de l'année ont un poste", etat: r.valide && !sansPoste.length ? "Validé" : "Modèle provisoire", cls: r.valide && !sansPoste.length ? "ok" : "bad" },
  ];
  const etapes = ["Clôture de l'année", "Préparation par l'application", "Vérification par le Trésorier général", "Signature"];
  // La préparation se fait dès que l'année est close.
  const rang = avancement ? avancement + 1 : 0;

  return (
    <>
      {page === 0 ? (
        <div className="cote">
          <div className="col">
            <div className="card">
              <div className="g2 large">
                <label className="f">Exercice<select value={annee} onChange={(e) => { setAnnee(Number(e.target.value)); effacer(); }}>{annees.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
                <div className="col" style={{ gap: 4 }}><span className="note">État de l'exercice</span><span className={`tag ${avancement === 3 ? "ok" : "warn"}`} style={{ fontSize: 15, alignSelf: "flex-start" }}>{ETATS[avancement]}</span></div>
              </div>
              <p className="note">Référentiel : {r.referentiel}. {!r.valide && "À confirmer par un comptable."}</p>
            </div>
            <div className="card" style={{ gap: 0 }}>
              <h2>Contenu</h2>
              {documents.map((x) => <div className="inter" key={x.nom}><div><b>{x.nom}</b><div className="note">{x.source}</div></div>{"a" in x && (x.a === "/dons" ? peutVoirDons(u) : peutVoirInventaire(u)) ? <Lien a={x.a!} className="chip">{x.etat}</Lien> : <span className={`tag ${x.cls}`}>{"a" in x ? "À part" : x.etat}</span>}</div>)}
            </div>
          </div>
          <div className="card">
            <h2>Étapes</h2>
            <div>{etapes.map((nom, i) => <div className="inter" key={nom}><span>{nom}</span><span className={`tag ${i < rang ? "ok" : i === rang ? "warn" : ""}`}>{i < rang ? "Fait" : i === rang ? "À faire" : "En attente"}</span></div>)}</div>
            {avancement === 0 && annee < enCours && peutSaisirFinances(u) && <Lien a="/finances/caisses" className="btn s">Aller à la clôture de l'année</Lien>}
            {avancement === 1 && peutControler(u) && <button type="button" className="btn" disabled={attente || !enLigne} onClick={verifier}>Marquer « vérifiés par le Trésorier général »</button>}
            {avancement === 2 && peutSaisirFinances(u) && <button type="button" className="btn" disabled={attente || !enLigne} onClick={() => marquer("signes")}>Marquer « signés »</button>}
            {avis}
            <div className="row">
              <button type="button" className="btn s" onClick={() => setPage(1)}>Aperçu des documents</button>
              <button type="button" className="btn s" onClick={() => imprimer(ref.current!, "size:A4;margin:0")}>Export PDF</button>
              <button type="button" className="btn s" onClick={() => telecharger(`etats-annuels-${annee}${provisoire ? "-provisoire" : ""}.csv`, etatsEnTableur(etat, lignes), "text/csv;charset=utf-8")}>Export tableur</button>
            </div>
            <p className="note">Pour le PDF, choisissez « Enregistrer en PDF » dans la fenêtre d'impression.</p>
            {provisoire && <div className="al warn">Les documents portent la mention « modèle provisoire ». {manques.join(" ")}</div>}
            {peutRegler(u) && <Lien a="/parametres/modeles">Régler le modèle et la correspondance des rubriques</Lien>}
          </div>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="row" style={{ gap: 8 }}>{(["Recettes et dépenses", "Trésorerie"] as const).map((t, i) => <button type="button" key={t} className={`chip ${page === i + 1 ? "on" : ""}`} aria-pressed={page === i + 1} onClick={() => setPage((i + 1) as 1 | 2)}>{t}</button>)}</div>
            <div className="row">
              <button type="button" className="btn" onClick={() => imprimer(ref.current!, "size:A4;margin:0")}>Imprimer (A4)</button>
              <button type="button" className="chip" onClick={() => setPage(0)}>Retour aux états annuels</button>
            </div>
          </div>
          <div className="apercu-a4"><EtatsImprimes association={association} etat={etat} lignes={lignes} reglages={r} provisoire={provisoire} page={page} /></div>
        </>
      )}
      <div hidden><div ref={ref}><EtatsImprimes association={association} etat={etat} lignes={lignes} reglages={r} provisoire={provisoire} /></div></div>
    </>
  );
}
