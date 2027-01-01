import { ActionsDuCircuit, Equivalence, EtapesDuCircuit, SuiteDuCircuit } from "../../composants/Circuit";
import { auDessus, type Avis, type DecisionDuCircuit, type Delegation, type Seuils } from "../../domaine/circuit";
import type { DemandeDeFinancement } from "../../domaine/projets";
import { leJour } from "../modules/commun";

/** Une demande de financement, ses étapes et ce que la personne connectée peut décider. */
export function Financement({ d, ecritures, seuils, avis, decision, delegations }: { d: DemandeDeFinancement; ecritures?: { taux: number; creeLe?: number | null }[]; seuils: Seuils; avis: Avis | undefined; decision: DecisionDuCircuit | undefined; delegations: Delegation[] }) {
  const haut = auDessus(d.cents, seuils);
  return (
    <>
      <p className="note">{d.objet}. Demandé par {d.parNom}, le {leJour(d.le)}.</p>
      <Equivalence d={{ ...d, creeLe: d.le }} ecritures={ecritures} />
      <EtapesDuCircuit haut={haut} avis={avis} decision={decision} />
      <SuiteDuCircuit avis={avis} decision={decision} />
      <ActionsDuCircuit objet={{ genre: "demandes_financement", id: d.id, nom: "demande de financement", auteur: d.par }} haut={haut} avis={avis} decision={decision} auteurs={[d.par, d.pour]} delegations={delegations} cents={d.cents} />
    </>
  );
}
