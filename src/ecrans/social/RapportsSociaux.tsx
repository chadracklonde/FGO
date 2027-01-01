import type { Controle } from "../../domaine/controle";
import { aujourdhui } from "../../domaine/mois";
import { periodesDeRapport, type Rapport, type Reception } from "../../domaine/rapports";
import { peutVoirChiffresSociaux, peutVoirControle } from "../../domaine/roles";
import { indicateursSociaux } from "../../domaine/social";
import { useListe } from "../../donnees/administration";
import { auNom } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { transmettreRapport } from "../../donnees/projets";
import { Chiffres, useChamps, useMessage } from "../modules/commun";
import { RapportsTransmis, telechargerRapport } from "../modules/Rapports";
import { CadreSocial, donneesComptees, type Social } from "./commun";

export const RapportsSociaux = () => <CadreSocial titre="Rapports genre et protection" chemin="/beneficiaires/rapports" ouvert={peutVoirChiffresSociaux}>{(d) => <Contenu d={d} />}</CadreSocial>;

function Contenu({ d }: { d: Social }) {
  const { utilisateur: u } = useMagasin();
  const { liste: rapports = [] } = useListe<Rapport>("rapports");
  const { liste: receptions = [] } = useListe<Reception>("receptions_rapports");
  const { liste: controles = [] } = useListe<Controle>(peutVoirControle(u) || u.role === "chargee_genre" ? "controles" : null, undefined, undefined, "rapports");
  return (
    <div className="cote">
      {u.role === "chargee_genre" && <Nouveau d={d} />}
      <RapportsTransmis rapports={rapports.filter((r) => r.type === "social")} receptions={receptions} controles={controles} />
    </div>
  );
}

/** Le décompte des dossiers de protection demande de les lire : seule la chargée genre prépare ce rapport. */
function Nouveau({ d }: { d: Social }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const jour = aujourdhui();
  const periodes = periodesDeRapport(jour);
  const { s, lier, poser } = useChamps({ periode: periodes[0]!.nom, texte: "" }, message.effacer);
  const p = periodes.find((x) => x.nom === s.periode)!;
  const chiffres = indicateursSociaux(donneesComptees(d), p.de, p.a);
  const r = { type: "social" as const, projetId: null, periode: p.nom, texte: s.texte.trim(), chiffres };
  const incomplet = () => message.refuser(r.texte ? [] : ["Écrivez les faits marquants."]);
  return (
    <div className="card">
      <label className="f">Période<select {...lier("periode")}>{periodes.map((x) => <option key={x.nom}>{x.nom}</option>)}</select></label>
      <Chiffres liste={Object.entries(chiffres)} />
      <p className="note">« Femmes accompagnées » additionne les participantes des accompagnements enregistrés sur la période. Une aide remise à une personne n'y compte pas : décrivez-la dans les faits marquants.</p>
      <label className="f">Faits marquants et difficultés<textarea maxLength={4000} rows={6} {...lier("texte")} /></label>
      <p className="note">Le rapport ne contient que des totaux, sans nom ni dossier. N'écrivez aucun nom dans le texte : le Président, le Trésorier général et les membres du conseil le lisent.</p>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn s" onClick={() => { if (!incomplet()) telechargerRapport({ ...r, parNom: auNom(u).nom, date: jour }, ""); }}>Télécharger le rapport</button>
        <button type="button" className="btn" onClick={() => { if (incomplet()) return; transmettreRapport(u, r); poser({ texte: "" }); message.ok("Rapport transmis au Directeur exécutif."); }}>Transmettre au Directeur</button>
      </div>
    </div>
  );
}
