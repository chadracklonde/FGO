import { useState } from "react";
import { useAbsence } from "./Absence";
import { annoncer } from "./Annonce";
import { actionPermise, controlerMotif, SEUILS_DE_DEPART, lireSeuils, tauxEcarte, titreDuCircuit, type ActionPermise, type Avis, type DecisionDuCircuit, type Delegation, type Seuils } from "../domaine/circuit";
import { aujourdhui, formatDate } from "../domaine/mois";
import { formatCdf, formatMontant, formatUsd } from "../domaine/montants";
import type { Utilisateur } from "../domaine/roles";
import { agir, auNom, useAssistance } from "../donnees/assistance";
import { decider, donnerAvis, type ObjetDuCircuit } from "../donnees/circuit";
import { useMagasin } from "../donnees/magasin";
import { useParametre } from "../donnees/reglages";

export const useSeuils = (): Seuils => useParametre("seuils", lireSeuils) ?? SEUILS_DE_DEPART;
export const texteDesSeuils = (s: Seuils): string => `${formatMontant(s.usd, "USD")} ou l'équivalent en francs au taux du jour`;

/** Taux et équivalent d'une demande en francs. Un taux qui s'écarte du précédent se signale à qui approuve et à qui contrôle. */
export function Equivalence({ d, ecritures = [] }: { d: { taux: number | null; cents: number; creeLe?: number | null }; ecritures?: { taux: number; creeLe?: number | null }[] }) {
  const { versements } = useMagasin();
  if (!d.taux) return null;
  const avant = tauxEcarte(d, [...versements, ...ecritures]);
  return (
    <>
      <p className="note num">Taux saisi : 1 USD = {formatCdf(d.taux)}. Équivalent : {formatUsd(d.cents)}.</p>
      {avant !== null && <div className="al warn">Ce taux s'écarte de plus de 10 % du taux précédent ({formatCdf(avant)}). Il décide de qui approuve : vérifiez-le.</div>}
    </>
  );
}

const leJour = (instant: number) => formatDate(aujourdhui(new Date(instant)));

export interface DemandeEnCircuit {
  objet: ObjetDuCircuit;
  /** Le Président décide, après l'avis du Directeur exécutif. */
  haut: boolean;
  avis: Avis | undefined;
  decision: DecisionDuCircuit | undefined;
  /** Qui a saisi la demande, et au nom de qui. */
  auteurs: (string | undefined)[];
  delegations: Delegation[];
  cents: number;
  /** La demande concerne cette personne : elle ne peut que la transmettre. */
  concerne?: (x: Utilisateur) => boolean;
  /** Dernière vérification avant d'approuver. */
  verifier?: () => string[];
  /** Le Directeur exécutif décide seul : rien ne se transmet au Président. */
  seul?: boolean;
  /** Texte des boutons quand l'écran montre plusieurs sortes de demandes. */
  verbes?: [approuver: string, rejeter: string];
}

/** Avis et décision déjà rendus. */
export function SuiteDuCircuit({ avis, decision }: Pick<DemandeEnCircuit, "avis" | "decision">) {
  return (
    <>
      {avis && <p className="note">Avis {avis.favorable ? "favorable" : "défavorable"} de {titreDuCircuit(avis)}, le {leJour(avis.le)}.{avis.motif && ` ${avis.motif}`}</p>}
      {decision && <p className="note">{decision.approuve ? "Approuvée" : "Rejetée"} par {titreDuCircuit(decision)}, le {leJour(decision.le)}.{decision.motif && ` Motif : ${decision.motif}`}</p>}
    </>
  );
}

type Geste = "avis_favorable" | "avis_defavorable" | "approuver" | "rejeter";

/** Ce que la personne connectée peut faire de la demande : donner son avis, transmettre, approuver ou rejeter. */
export function ActionsDuCircuit(d: DemandeEnCircuit) {
  const { utilisateur: u } = useMagasin();
  const { enCours } = useAssistance(u.uid);
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  const [transmettre, setTransmettre] = useState(false);
  const jour = aujourdhui();
  const permise = (x: Utilisateur): ActionPermise | null => {
    const droit = actionPermise(x, { ...d, jour });
    const a = droit && d.seul ? { ...droit, peutTransmettre: false } : droit;
    if (!a || !d.concerne?.(x)) return a;
    return a.peutTransmettre ? { ...a, action: "avis", peutTransmettre: false } : a.action === "avis" ? a : null;
  };
  const secours = u.role === "superadmin";
  const a = (secours ? (enCours && permise(enCours.pour)) ?? { action: !d.avis && d.haut ? ("avis" as const) : ("decision" as const), qualite: "directeur" as const, peutTransmettre: !d.avis && !d.haut && !d.seul } : permise(u));
  const absence = useAbsence(!!a && a.qualite === "absence");
  if (d.decision) return null;
  if (!secours && d.auteurs.includes(u.uid)) return <div className="al warn">Vous avez saisi cette demande : une autre personne l'approuve.</div>;
  if (secours && d.concerne?.(u)) return <div className="al warn">Cette demande vous concerne : une autre personne l'approuve.</div>;
  if (!a) return <div className="al warn">{d.avis ? "En attente de la décision du Président." : "En attente du Directeur exécutif."}</div>;
  const avis = a.action === "avis" || transmettre;
  const titre = avis ? "Avis du Directeur exécutif" : a.qualite === "president" ? "Décision du Président" : a.qualite === "delegation" ? "Décision par délégation du Président" : secours && d.avis ? "Décision du Président" : "Décision du Directeur exécutif";

  function faire(geste: Geste) {
    const oui = geste === "avis_favorable" || geste === "approuver";
    const motifs = [...controlerMotif(oui, texte), ...(geste === "approuver" ? d.verifier?.() ?? [] : [])];
    if (motifs.length) return setErreur(motifs.join(" "));
    setErreur("");
    if (absence.manque()) return;
    const peut = (x: Utilisateur) => { const p = permise(x); return !!p && (avis ? p.action === "avis" || p.peutTransmettre : p.action === "decision"); };
    agir(u, peut, () => {
      const p = permise(auNom(u))!;
      if (avis) donnerAvis(u, d.objet, oui, texte, p.qualite);
      else decider(u, d.objet, oui, texte, p);
      setTexte("");
      setTransmettre(false);
      annoncer(avis ? `Avis ${oui ? "favorable" : "défavorable"} enregistré. La demande passe au Président.` : oui ? "Approbation enregistrée." : "Rejet enregistré.");
    });
  }

  return (
    <div className="col" style={{ gap: 8 }}>
      <b>{titre}</b>
      {absence.champ}
      {d.concerne?.(u) && <div className="al warn">Cette demande vous concerne : transmettez-la au Président.</div>}
      <label className="f">{avis ? "Commentaire, obligatoire si l'avis est défavorable" : "Motif, obligatoire pour un rejet"}<input maxLength={300} value={texte} onChange={(e) => { setTexte(e.target.value); setErreur(""); }} /></label>
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" onClick={() => faire(avis ? "avis_favorable" : "approuver")}>{avis ? "Avis favorable" : d.verbes?.[0] ?? "Approuver"}</button>
        <button type="button" className="btn s" onClick={() => faire(avis ? "avis_defavorable" : "rejeter")}>{avis ? "Avis défavorable" : d.verbes?.[1] ?? "Rejeter"}</button>
      </div>
      {a.peutTransmettre && <button type="button" className="chip" style={{ alignSelf: "flex-start" }} onClick={() => setTransmettre(!transmettre)}>{transmettre ? "Décider moi-même" : "Transmettre plutôt au Président"}</button>}
    </div>
  );
}

/** Étapes d'une demande, de la saisie au paiement. `piece` : la saisie exige un justificatif. */
export function EtapesDuCircuit({ piece = false, haut, avis, decision, derniere }: Pick<DemandeEnCircuit, "haut" | "avis" | "decision"> & { piece?: boolean; derniere?: { nom: string; fait: boolean } }) {
  const president = haut || !!avis;
  const decidee = decision ? `${decision.approuve ? "donnée" : "refusée"} par ${titreDuCircuit(decision)}` : "attendue";
  const etapes: [nom: string, texte: string, fait: boolean][] = [
    [piece ? "Saisie, avec la pièce" : "Saisie", "faite", true],
    ...(president
      ? [["Avis du Directeur exécutif", avis ? (avis.favorable ? "favorable" : "défavorable") : "attendu", !!avis], ["Approbation préalable du Président", decidee, !!decision?.approuve]] as [string, string, boolean][]
      : [["Approbation du Directeur exécutif", decidee, !!decision?.approuve]] as [string, string, boolean][]),
    ...(derniere ? [[derniere.nom, derniere.fait ? "fait" : decision?.approuve ? "à faire" : "impossible avant l'approbation", derniere.fait]] as [string, string, boolean][] : []),
  ];
  return <Etapes etapes={etapes} />;
}

export const Etapes = ({ etapes }: { etapes: [nom: string, texte: string, fait: boolean][] }) => (
  <ol className="etapes">{etapes.map(([nom, texte, fait], i) => <li key={nom} className={fait ? "fait" : ""}><span>{i + 1}. {nom}</span><span className="note">{texte}</span></li>)}</ol>
);
