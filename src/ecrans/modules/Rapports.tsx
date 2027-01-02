import { useState } from "react";
import { useAbsence } from "../../composants/Absence";
import { telecharger } from "../../composants/partage";
import { marqueDe, type Controle } from "../../domaine/controle";
import { aujourdhui } from "../../domaine/mois";
import type { ListeDeDepenses } from "../../domaine/depenses-projet";
import { formatUsd } from "../../domaine/montants";
import { nomDeFichier, pageDuRapport, type DepensesDuRapport, type Rapport, type Reception } from "../../domaine/rapports";
import type { Utilisateur } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { agir, auNom } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { recevoirRapport } from "../../donnees/projets";
import { Reversements, TableDesDepenses } from "../../impressions/Depenses";
import { voitDepenses } from "../projets/Projets";
import { leJour } from "./commun";

export const titreDuRapport = (type: Rapport["type"], projet: string): string => (type === "projet" ? `Rapport technique : ${projet}` : "Rapport genre et protection");

export type ContenuDeRapport = Pick<Rapport, "type" | "periode" | "texte" | "chiffres" | "parNom"> & { date: string; depenses?: ListeDeDepenses };

export function telechargerRapport(r: ContenuDeRapport, projet: string): void {
  const titre = titreDuRapport(r.type, projet);
  telecharger(nomDeFichier(titre, r.periode), pageDuRapport({ titre, periode: r.periode, auteur: r.parNom, date: r.date, chiffres: r.chiffres, texte: r.texte, ...(r.depenses ? { depenses: r.depenses } : {}) }), "text/html");
}

export const Chiffrage = ({ r }: { r: Pick<Rapport, "chiffres" | "texte"> }) => (
  <>
    <div>{Object.entries(r.chiffres).map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}</div>
    {r.texte.split("\n").filter((x) => x.trim()).map((x, i) => <p key={i}>{x}</p>)}
  </>
);

export const DepensesDeLaPeriode = ({ r }: { r: ListeDeDepenses }) => (
  <>
    <h4>Dépenses de la période</h4>
    {r.lignes.length ? <div className="defile"><TableDesDepenses r={r} /></div> : <p>Aucune dépense payée pendant la période.</p>}
    <div className="dl"><b>Total</b><b className="num">{formatUsd(r.cents)}</b></div>
    <Reversements r={r} />
  </>
);

export function VoirRapport({ r, projet }: { r: Rapport; projet: string }) {
  const { utilisateur: u } = useMagasin();
  const [vu, setVu] = useState(false);
  const voit = r.type === "projet" && voitDepenses(u);
  const { liste } = useListe<DepensesDuRapport>(voit ? "depenses_rapports" : null);
  const depenses = liste?.find((x) => x.id === r.id);
  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="chip" aria-expanded={vu} onClick={() => setVu(!vu)}>{vu ? "Masquer le rapport" : "Lire le rapport"}</button>
        <button type="button" className="chip" disabled={voit && !liste} onClick={() => telechargerRapport({ ...r, ...(depenses ? { depenses } : {}), date: aujourdhui(new Date(r.le)) }, projet)}>Télécharger</button>
      </div>
      {vu && <><Chiffrage r={r} />{depenses && <DepensesDeLaPeriode r={depenses} />}</>}
    </>
  );
}

const direction = (x: Utilisateur) => x.role === "directeur" || x.role === "secretaire_general";

/** Rapports déjà transmis, avec l'accusé de réception du Directeur exécutif et la marque du Trésorier général. */
export function RapportsTransmis({ rapports, receptions, controles, projet = "" }: {
  rapports: Rapport[]; receptions: Reception[]; controles: Controle[]; projet?: string;
}) {
  const { utilisateur: u } = useMagasin();
  const absence = useAbsence();
  return (
    <div className="card">
      <h2 className="petit">Rapports transmis</h2>
      {rapports.some((r) => !receptions.some((x) => x.id === r.id)) && absence.champ}
      {!rapports.length && <p>Aucun rapport transmis.</p>}
      {[...rapports].sort((a, b) => b.le - a.le).map((r) => {
        const recu = receptions.find((x) => x.id === r.id);
        const marque = marqueDe(controles, "rapports", r.id);
        return (
          <div className="ligne8" key={r.id}>
            <div className="mt"><b>{r.periode}</b><span className={`tag ${recu ? "ok" : "warn"}`}>{recu ? `Reçu le ${leJour(recu.le)}` : "Attend le Directeur"}</span></div>
            <span className="note">Transmis par {r.parNom}, le {leJour(r.le)}.{recu && ` Reçu par ${recu.parNom}.`}{marque && ` Trésorier : ${marque.verifie ? "vérifié" : marque.observation}.`}</span>
            <VoirRapport r={r} projet={projet} />
            {!recu && (u.role === "superadmin" || direction(u)) && <button type="button" className="btn s" aria-label={`Accuser réception : ${r.periode}`} onClick={() => absence.manque() || agir(u, direction, () => recevoirRapport(u, r, auNom(u).role === "directeur" ? "directeur" : "absence"))}>Accuser réception</button>}
          </div>
        );
      })}
    </div>
  );
}
