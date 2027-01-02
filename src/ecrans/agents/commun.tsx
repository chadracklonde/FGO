import { useEffect, useState, type ReactNode } from "react";
import { numeroDAgent } from "../../domaine/agents";
import { Coquille } from "../../composants/Coquille";
import { aller } from "../../composants/Route";
import type { Agent } from "../../domaine/agents";
import { nomComplet } from "../../domaine/membre";
import { peutVoirAgents, type Utilisateur } from "../../domaine/roles";
import { carteDeLAgent, etatService } from "../../domaine/service";
import { lireImageAgent } from "../../donnees/agents";
import { useMagasin } from "../../donnees/magasin";
import { useAgents } from "../../donnees/suivi";

export type Agents = NonNullable<ReturnType<typeof useAgents>>;

export function CadreAgents({ titre, chemin, ouvert = peutVoirAgents, children }: { titre: string; chemin: string; ouvert?: (u: Utilisateur) => boolean; children: (a: Agents) => ReactNode }) {
  const permis = ouvert(useMagasin().utilisateur);
  const a = useAgents(permis);
  return (
    <Coquille titre={titre} chemin={chemin}>
      {!permis ? <div className="card">Votre rôle ne donne pas accès à cet écran.</div> : a ? children(a) : <p role="status">Chargement des agents…</p>}
    </Coquille>
  );
}

export const parNom = (agents: Agent[]) => [...agents].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr"));

export const ChoisirAgent = ({ a, chemin }: { a: Agents; chemin: string }) => (
  <div className="card">
    <h2>Choisissez un agent</h2>
    {a.agents.length ? (
      <label className="f">Agent<select value="" onChange={(e) => aller(`${chemin}?agent=${e.target.value}`)}><option value="">Choisir</option>{parNom(a.agents).map((x) => <option key={x.id} value={x.id}>{nomComplet(x)} · {numeroDAgent(x.matricule)}</option>)}</select></label>
    ) : <p>Aucun agent n'est encore enregistré.</p>}
  </div>
);

export function carteEtEtat(a: Agents, agentId: string) {
  const carte = carteDeLAgent(agentId, a.cartes_service);
  return { carte, etat: etatService(carte, new Set(a.validations_service.map((v) => v.id)), new Set(a.impressions_service.map((i) => i.code))) };
}

/** Image d'un agent : undefined tant qu'elle n'est pas lue, null si elle manque. */
export function useImageAgent(collection: "photos_agents" | "contrats", agentId: string | null, actif = true): string | null | undefined {
  const [lue, setLue] = useState<{ id: string; image: string | null } | null>(null);
  useEffect(() => {
    if (!agentId || !actif) return;
    let actuel = true;
    void lireImageAgent(collection, agentId).then((image) => { if (actuel) setLue({ id: agentId, image }); });
    return () => { actuel = false; };
  }, [collection, agentId, actif]);
  return lue && lue.id === agentId ? lue.image : undefined;
}
