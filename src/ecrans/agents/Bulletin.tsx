import { useRef } from "react";
import { Lien } from "../../composants/Route";
import { restesDesAvances } from "../../domaine/paie";
import { peutVoirPaie } from "../../domaine/roles";
import { lireReglagesRetenues } from "../../domaine/retenues";
import { useMagasin } from "../../donnees/magasin";
import { useParametre } from "../../donnees/reglages";
import { useFinances } from "../../donnees/suivi";
import { BulletinImprime } from "../../impressions/Bulletin";
import { imprimer } from "../../impressions/imprimer";
import { CadreAgents, type Agents } from "./commun";
import { ecrituresDePaie } from "./Paie";

export const Bulletin = ({ paieId, agentId }: { paieId: string | null; agentId: string | null }) => (
  <CadreAgents titre="Bulletin de paie" chemin="/agents/paie" ouvert={peutVoirPaie}>{(a) => <Contenu a={a} paieId={paieId} agentId={agentId} />}</CadreAgents>
);

function Contenu({ a, paieId, agentId }: { a: Agents; paieId: string | null; agentId: string | null }) {
  const { association } = useMagasin();
  const f = useFinances(true);
  const r = useParametre("retenues", lireReglagesRetenues);
  const ref = useRef<HTMLDivElement>(null);
  const paie = a.paies.find((p) => p.id === paieId);
  const agent = a.agents.find((x) => x.id === agentId);
  if (!paie || !agent || !(agent.id in paie.lignes)) return <div className="card"><p>Ce bulletin n'existe pas.</p><Lien a="/agents/paie" className="lien">Retour à la paie</Lien></div>;
  if (!f || !r) return <p role="status">Chargement des finances…</p>;

  const refusee = a.refus_paies.some((x) => x.id === paie.id);
  const restes = restesDesAvances(a.avances, a.paies, new Set(a.refus_paies.map((x) => x.id)), f.ecritures, new Set(f.annulees.keys()));
  const reste = (d: "USD" | "CDF") => a.avances.filter((x) => x.agentId === agent.id && x.devise === d).reduce((s, x) => s + (restes.get(x.id) ?? 0), 0);
  const paiements = ecrituresDePaie(f, paie.id);
  return (
    <>
      <div className="card">
        {refusee ? <div className="al bad">Cette liste a été refusée.</div> : !paiements.length && <div className="al warn">Cette paie n'est pas encore payée.</div>}
        <div className="row"><button type="button" className="btn" disabled={refusee} onClick={() => imprimer(ref.current!, "size:A4;margin:0")}>Imprimer (A4)</button><Lien a="/agents/paie" className="lien">Retour à la paie</Lien></div>
      </div>
      <div ref={ref} className="apercu-a4"><BulletinImprime association={association} agent={agent} paie={paie} paiements={paiements} restes={{ USD: reste("USD"), CDF: reste("CDF") }} affiliation={r.affiliation} provisoire={!r.valide} /></div>
      <p className="note">L'agent signe le document imprimé.</p>
    </>
  );
}
