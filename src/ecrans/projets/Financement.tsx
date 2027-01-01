import { ActionsDuCircuit, EtapesDuCircuit, SuiteDuCircuit } from "../../composants/Circuit";
import { auDessus, type Avis, type DecisionDuCircuit, type Delegation, type Seuils } from "../../domaine/circuit";
import type { DemandeDeFinancement } from "../../domaine/projets";
import { leJour } from "../modules/commun";

/** Sans taux, une délégation plafonnée ne couvre qu'une demande en dollars. */
const SANS_EQUIVALENT = 9_000_000_000;

/** Une demande de financement, ses étapes et ce que la personne connectée peut décider. */
export function Financement({ d, seuils, avis, decision, delegations }: { d: DemandeDeFinancement; seuils: Seuils; avis: Avis | undefined; decision: DecisionDuCircuit | undefined; delegations: Delegation[] }) {
  const haut = auDessus([d], seuils);
  return (
    <>
      <p className="note">{d.objet}. Demandé par {d.parNom}, le {leJour(d.le)}.</p>
      <EtapesDuCircuit haut={haut} avis={avis} decision={decision} />
      <SuiteDuCircuit avis={avis} decision={decision} />
      <ActionsDuCircuit objet={{ genre: "demandes_financement", id: d.id, nom: "demande de financement", auteur: d.par }} haut={haut} avis={avis} decision={decision} auteurs={[d.par, d.pour]} delegations={delegations} cents={d.devise === "USD" ? d.montant : SANS_EQUIVALENT} />
    </>
  );
}
