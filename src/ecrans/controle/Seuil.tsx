import { ActionsDuCircuit, Equivalence, EtapesDuCircuit, SuiteDuCircuit, texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { Lien } from "../../composants/Route";
import { auDessus } from "../../domaine/circuit";
import { ETATS_DEPENSE } from "../../domaine/depenses";
import { formatMontant } from "../../domaine/montants";
import type { DemandeDeFinancement, Projet } from "../../domaine/projets";
import { peutVoirControle, type Utilisateur } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { useAgents } from "../../donnees/suivi";
import type { Avis, DecisionDuCircuit } from "../../domaine/circuit";
import { CLASSES, Entete, Justificatif } from "../finances/AApprouver";
import { CadreFinances, depensesEtats, Fractionnement, nomDeRubrique, type Finances } from "../finances/commun";
import { Financement } from "../projets/Financement";

export const Seuil = () => <CadreFinances titre="Approbation au-dessus du seuil" chemin="/controle/seuil" ouvert={peutVoirControle}>{(f) => <Contenu f={f} />}</CadreFinances>;

const FAITES = 15;

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const seuils = useSeuils();
  const { liste: demandes } = useListe<DemandeDeFinancement>("demandes_financement");
  const { liste: avisF } = useListe<Avis>("avis_financements");
  const { liste: decisionsF } = useListe<DecisionDuCircuit>("decisions_financements");
  const { liste: projets } = useListe<Projet>("projets");
  const lignes = depensesEtats(f).filter((l) => l.avis || auDessus(l.d.cents, seuils));
  const a = useAgents(lignes.some((l) => l.d.rubrique === "avance"));
  const pourLui = (x: Utilisateur, id: string) => { const v = a?.avances.find((y) => y.id === id); return !!v && a!.agents_comptes.some((c) => c.id === x.uid && c.agentId === v.agentId); };
  const attente = lignes.filter((l) => !l.decision && l.etat !== "annulee");
  const suite = lignes.filter((l) => l.decision || l.etat === "annulee");
  const financements = (demandes ?? []).filter((d) => auDessus(d.cents, seuils) || avisF?.some((x) => x.id === d.id)).filter((d) => !decisionsF?.some((x) => x.id === d.id));

  const carte = ({ d, avis, decision, etat }: (typeof lignes)[number]) => (
    <div className="card" key={d.id}>
      <Entete d={d} detail={[nomDeRubrique(f, d.rubrique), d.rubrique !== "avance" && d.beneficiaire && `payé à ${d.beneficiaire}`].filter(Boolean).join(" · ")} />
      <span className={`tag ${CLASSES[etat]}`} style={{ alignSelf: "flex-start" }}>{ETATS_DEPENSE[etat]}</span>
      {d.devise === "CDF" && <Equivalence d={d} ecritures={f.ecritures} />}
      <h2 className="petit">Circuit</h2>
      <EtapesDuCircuit piece haut avis={avis} decision={decision} derniere={{ nom: "Paiement par le comptable", fait: etat === "payee" }} />
      <SuiteDuCircuit avis={avis} decision={decision} />
      {!decision && <Fractionnement f={f} d={d} />}
      <Justificatif d={d} />
      {etat !== "annulee" && <ActionsDuCircuit objet={{ genre: "depenses", id: d.id, nom: `dépense ${d.numero}`, auteur: d.saisiPar }} haut={auDessus(d.cents, seuils)} avis={avis} decision={decision} auteurs={[d.saisiPar, d.pour]} delegations={f.delegations} cents={d.cents} concerne={(x) => pourLui(x, d.id)} />}
      {etat === "approuvee" && <div className="al ok">Approuvée : le comptable peut payer. {(u.role === "comptable" || u.role === "superadmin") && <Lien a="/finances/approbations">Exécuter le paiement</Lien>}</div>}
    </div>
  );
  return (
    <>
      <div className="al info">Au-dessus de {texteDesSeuils(seuils)} : avis du Directeur exécutif, puis approbation préalable du Président. Le comptable paie ensuite, et le Trésorier général contrôle.</div>
      <h2>Dépenses en attente ({attente.length})</h2>
      {attente.length ? <div className="cote">{attente.map(carte)}</div> : <div className="card">Aucune dépense au-dessus du seuil n'attend.</div>}
      {financements.length > 0 && (
        <>
          <h2>Demandes de financement ({financements.length})</h2>
          <div className="cote">{financements.map((d) => <div className="card" key={d.id}><h2 className="petit">{projets?.find((p) => p.id === d.projetId)?.nom ?? "Projet"}</h2><p className="num">{formatMontant(d.montant, d.devise)}</p><Financement d={d} ecritures={f.ecritures} seuils={seuils} avis={avisF?.find((x) => x.id === d.id)} decision={undefined} delegations={f.delegations} /></div>)}</div>
        </>
      )}
      <h2>Déjà décidées</h2>
      {suite.length ? <div className="cote">{suite.slice(0, FAITES).map(carte)}</div> : <div className="card">Aucune.</div>}
      <p className="note">Une liste de paie au-dessus du seuil s'approuve dans <Lien a="/agents/paie">Agents, Paie</Lien>, et le budget dans <Lien a="/finances/budget">Finances, Budget</Lien>.</p>
    </>
  );
}
