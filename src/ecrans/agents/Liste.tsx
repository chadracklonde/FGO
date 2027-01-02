import { useState } from "react";
import { Liste } from "../../composants/Liste";
import { Lien } from "../../composants/Route";
import { engagementTermine, STATUTS_AGENT, type StatutAgent, numeroDAgent } from "../../domaine/agents";
import { nomComplet } from "../../domaine/membre";
import { aujourdhui } from "../../domaine/mois";
import { simplifier } from "../../domaine/recherche";
import { peutGererAgents } from "../../domaine/roles";
import { ETATS_SERVICE } from "../../domaine/service";
import { useMagasin } from "../../donnees/magasin";
import { CadreAgents, carteEtEtat, parNom, type Agents } from "./commun";

export const ListeAgents = () => <CadreAgents titre="Agents" chemin="/agents">{(a) => <Contenu a={a} />}</CadreAgents>;

function Contenu({ a }: { a: Agents }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const [q, setQ] = useState("");
  const [statut, setStatut] = useState<StatutAgent | "">("");
  const [engagement, setEngagement] = useState<"poste" | "termine" | "">("poste");
  const cherche = simplifier(q);
  const lignes = parNom(a.agents).filter((x) =>
    (!cherche || simplifier(`${numeroDAgent(x.matricule)} ${nomComplet(x)}`).includes(cherche)) && (!statut || x.statut === statut) && (!engagement || engagementTermine(x, jour) === (engagement === "termine")));

  return (
    <>
      <div className="card">
        <div className="trois">
          <label className="f">Rechercher<input type="search" placeholder="Nom ou matricule" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <label className="f">Statut<select value={statut} onChange={(e) => setStatut(e.target.value as typeof statut)}><option value="">Tous</option>{Object.entries(STATUTS_AGENT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="f">Engagement<select value={engagement} onChange={(e) => setEngagement(e.target.value as typeof engagement)}><option value="poste">En poste</option><option value="termine">Terminé</option><option value="">Tous</option></select></label>
        </div>
      </div>
      <div className="mt"><strong className="num">{lignes.length} agent{lignes.length > 1 ? "s affichés" : " affiché"} sur {a.agents.length}</strong>{peutGererAgents(u) && <Lien a="/agents/fiche?nouveau=1" className="btn">Nouvel agent</Lien>}</div>
      {!lignes.length ? <div className="card">Aucun agent ne correspond.</div> : (
        <Liste lignes={lignes} cle={(x) => x.id} colonnes={[
          { titre: "Agent", valeur: nomComplet }, { titre: "Matricule", valeur: (x) => numeroDAgent(x.matricule), num: true }, { titre: "Fonction", valeur: (x) => x.fonction }, { titre: "Service", valeur: (x) => x.service || "—" }, { titre: "Statut", valeur: (x) => STATUTS_AGENT[x.statut] },
          { titre: "Carte", valeur: (x) => { const [texte, cls] = ETATS_SERVICE[carteEtEtat(a, x.id).etat]; return <span className={`tag ${cls}`}>{texte}</span>; } },
        ]} actions={(x) => <Lien a={`/agents/fiche?agent=${x.id}`} className="btn s">Fiche</Lien>} />
      )}
      <p className="note">Le secrétaire administratif tient les fiches. Les rémunérations sont réservées au comptable, au Directeur exécutif, au Trésorier général, au Président et au secrétaire général.</p>
    </>
  );
}
