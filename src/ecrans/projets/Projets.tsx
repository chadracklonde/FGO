import { useState } from "react";
import { aller, Lien } from "../../composants/Route";
import { controlerProjet, etatDeDepart, ETATS_PROJET, sommeImputee, totalPrevu, type EtatProjet, type Projet } from "../../domaine/projets";
import { aujourdhui } from "../../domaine/mois";
import { formatUsd } from "../../domaine/montants";
import { LIBELLES, peutTenirProjets, peutVoirFinances, peutVoirProjets, type Utilisateur } from "../../domaine/roles";
import type { Ecriture, Mouvement } from "../../domaine/livre";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerProjet } from "../../donnees/projets";
import { Cadre, Chiffres, Puces, useChamps, useMessage } from "../modules/commun";

export const CLASSES_PROJET: Record<EtatProjet, string> = { prevu: "warn", en_cours: "ok", termine: "" };
export const voitDepenses = (u: Utilisateur): boolean => peutVoirFinances(u) || u.role === "charge_projets";

/** Écritures imputées à un projet, sans celles dont l'annulation est approuvée. `null` tant qu'elles n'arrivent pas, ou sans droit. */
export function useImputees(u: Utilisateur): Ecriture[] | null {
  const voit = voitDepenses(u);
  const { liste: ecritures } = useListe<Ecriture>(voit ? "ecritures" : null, undefined, undefined, "projets");
  const { liste: decisions } = useListe<{ id: string; approuve: boolean }>(voit ? "decisions_finances" : null);
  return ecritures && decisions ? ecritures.filter((e) => e.type === "depense" && !decisions.some((d) => d.id === e.id && d.approuve)) : null;
}
/** Reversements des comptes de projets, sans ceux dont l'annulation est approuvée. */
export function useReversements(u: Utilisateur): Mouvement[] | null {
  const voit = voitDepenses(u);
  const { liste } = useListe<Mouvement>(voit ? "mouvements" : null, undefined, undefined, "projets");
  const { liste: decisions } = useListe<{ id: string; approuve: boolean }>(voit ? "decisions_finances" : null);
  return liste && decisions ? liste.filter((m) => !decisions.some((d) => d.id === m.id && d.approuve)) : null;
}
const AUCUNE = new Set<string>();
export const imputeAu = (id: string, ecritures: Ecriture[]): number => sommeImputee(id, ecritures, AUCUNE);

export function Projets() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirProjets(u);
  const { liste } = useListe<Projet>(ouvert ? "projets" : null);
  return <Cadre titre="Projets" chemin="/projets" ouvert={ouvert} donnees={liste ?? null}>{(projets) => <Contenu projets={projets} />}</Cadre>;
}

function Contenu({ projets }: { projets: Projet[] }) {
  const { utilisateur: u } = useMagasin();
  const imputees = useImputees(u);
  const [filtre, setFiltre] = useState<EtatProjet | "">("");
  const [nouveau, setNouveau] = useState(false);
  const liste = projets.filter((p) => !filtre || p.etat === filtre).sort((a, b) => b.debut.localeCompare(a.debut));
  const somme = (f: (p: Projet) => number) => formatUsd(projets.reduce((t, p) => t + f(p), 0));
  return (
    <>
      <Chiffres liste={[["Projets en cours", projets.filter((p) => p.etat === "en_cours").length], ["Budgets prévus", somme((p) => totalPrevu(p.budget))], ...(imputees ? [["Dépenses imputées", somme((p) => imputeAu(p.id, imputees))] as [string, string]] : [])]} />
      <div className="card">
        <Puces nom="État des projets" actif={filtre} choisir={setFiltre} choix={[["", "Tous"], ["prevu", "Prévus"], ["en_cours", "En cours"], ["termine", "Terminés"]] as const} />
        <div className="mt"><b className="num">{liste.length} projet{liste.length > 1 ? "s" : ""}</b>{peutTenirProjets(u) && !nouveau && <button type="button" className="btn s" onClick={() => setNouveau(true)}>Nouveau projet</button>}</div>
      </div>
      {nouveau && <Nouveau renoncer={() => setNouveau(false)} />}
      <div className="g2 large">
        {liste.map((p) => {
          const prevu = totalPrevu(p.budget);
          const depense = imputees && imputeAu(p.id, imputees);
          return (
            <div className="card" key={p.id}>
              <div className="mt"><h2 className="petit">{p.nom}</h2><span className={`tag ${CLASSES_PROJET[p.etat]}`}>{ETATS_PROJET[p.etat]}</span></div>
              <p className="note">{p.responsable}</p>
              {p.etat === "prevu" && p.debut <= aujourdhui() && <div className="al info">Le début est passé. Le projet compte « En cours » quand son état change, par « Modifier le projet ».</div>}
              <div className="dl"><span>Budget prévu</span><span className="num">{formatUsd(prevu)}</span></div>
              {depense !== null && <div className="dl"><span>Dépensé</span><span className="num">{formatUsd(depense)}</span></div>}
              {depense !== null && depense > prevu && <div className="al warn">Les dépenses dépassent le budget prévu.</div>}
              <Lien a={`/projets/fiche?projet=${p.id}`} className="btn s" titre={`Ouvrir : ${p.nom}`}>Ouvrir</Lien>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Nouveau({ renoncer }: { renoncer: () => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ nom: "", objectif: "", responsable: u.role === "charge_projets" ? u.nom : LIBELLES.charge_projets, debut: aujourdhui(), fin: "" }, message.effacer);
  function creer() {
    const p = { nom: s.nom.trim(), objectif: s.objectif.trim(), responsable: s.responsable.trim(), debut: s.debut, fin: s.fin || null };
    if (message.refuser(controlerProjet(p))) return;
    aller(`/projets/fiche?projet=${enregistrerProjet(u, { ...p, etat: etatDeDepart(p.debut, aujourdhui()), budget: [], bilan: "" })}`);
  }
  return (
    <div className="card">
      <h2 className="petit">Nouveau projet</h2>
      <label className="f">Nom<input maxLength={300} {...lier("nom")} /></label>
      <label className="f">Objectif<textarea maxLength={4000} {...lier("objectif")} /></label>
      <label className="f">Responsable<input maxLength={300} {...lier("responsable")} /></label>
      <div className="g2 large">
        <label className="f">Début<input type="date" {...lier("debut")} /></label>
        <label className="f">Fin<input type="date" min={s.debut} {...lier("fin")} /></label>
      </div>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" onClick={creer}>Créer</button>
        <button type="button" className="btn s" onClick={renoncer}>Renoncer</button>
      </div>
    </div>
  );
}
