import { useState } from "react";
import { telecharger } from "../../composants/partage";
import { marqueDe, type Controle } from "../../domaine/controle";
import { aujourdhui } from "../../domaine/mois";
import { nomDeFichier, pageDuRapport, type Rapport, type Reception } from "../../domaine/rapports";
import type { Utilisateur } from "../../domaine/roles";
import { agir, auNom } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { recevoirRapport } from "../../donnees/projets";
import { leJour } from "./commun";

export const titreDuRapport = (type: Rapport["type"], projet: string): string => (type === "projet" ? `Rapport technique : ${projet}` : "Rapport genre et protection");

export type ContenuDeRapport = Pick<Rapport, "type" | "periode" | "texte" | "chiffres" | "parNom"> & { date: string };

export function telechargerRapport(r: ContenuDeRapport, projet: string): void {
  const titre = titreDuRapport(r.type, projet);
  telecharger(nomDeFichier(titre, r.periode), pageDuRapport({ titre, periode: r.periode, auteur: r.parNom, date: r.date, chiffres: r.chiffres, texte: r.texte }), "text/html");
}

export const Chiffrage = ({ r }: { r: Pick<Rapport, "chiffres" | "texte"> }) => (
  <>
    <div>{Object.entries(r.chiffres).map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}</div>
    {r.texte.split("\n").filter((x) => x.trim()).map((x, i) => <p key={i}>{x}</p>)}
  </>
);

export function VoirRapport({ r, projet }: { r: Rapport; projet: string }) {
  const [vu, setVu] = useState(false);
  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="chip" aria-expanded={vu} onClick={() => setVu(!vu)}>{vu ? "Masquer le rapport" : "Lire le rapport"}</button>
        <button type="button" className="chip" onClick={() => telechargerRapport({ ...r, date: aujourdhui(new Date(r.le)) }, projet)}>Télécharger</button>
      </div>
      {vu && <Chiffrage r={r} />}
    </>
  );
}

const direction = (x: Utilisateur) => x.role === "directeur" || x.role === "secretaire_general";

/** Rapports déjà transmis, avec l'accusé de réception du Directeur exécutif et la marque du Trésorier général. */
export function RapportsTransmis({ rapports, receptions, controles, projet = "", remplacant = true }: {
  rapports: Rapport[]; receptions: Reception[]; controles: Controle[]; projet?: string;
  /** Le secrétaire général remplace le Directeur absent pour les projets, pas pour les bénéficiaires. */
  remplacant?: boolean;
}) {
  const { utilisateur: u } = useMagasin();
  const recoit = (x: Utilisateur) => (remplacant ? direction(x) : x.role === "directeur");
  return (
    <div className="card">
      <h3>Rapports transmis</h3>
      {!rapports.length && <p>Aucun rapport transmis.</p>}
      {[...rapports].sort((a, b) => b.le - a.le).map((r) => {
        const recu = receptions.find((x) => x.id === r.id);
        const marque = marqueDe(controles, "rapports", r.id);
        return (
          <div className="ligne8" key={r.id}>
            <div className="mt"><b>{r.periode}</b><span className={`tag ${recu ? "ok" : "warn"}`}>{recu ? `Reçu le ${leJour(recu.le)}` : "Attend le Directeur"}</span></div>
            <span className="note">Transmis par {r.parNom}, le {leJour(r.le)}.{recu && ` Reçu par ${recu.parNom}.`}{marque && ` Trésorier : ${marque.verifie ? "vérifié" : marque.observation}.`}</span>
            <VoirRapport r={r} projet={projet} />
            {!recu && (u.role === "superadmin" || recoit(u)) && <button type="button" className="btn s" aria-label={`Accuser réception : ${r.periode}`} onClick={() => agir(u, recoit, () => recevoirRapport(u, r, auNom(u).role === "directeur" ? "directeur" : "absence"))}>Accuser réception</button>}
          </div>
        );
      })}
    </div>
  );
}
