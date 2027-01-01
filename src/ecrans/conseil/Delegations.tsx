import { useState } from "react";
import { useAction } from "../../composants/action";
import { controlerDelegation, etatDelegation, ETATS_DELEGATION, PREROGATIVES, type Delegation, type EtatDelegation, type Prerogative } from "../../domaine/circuit";
import type { Personne } from "../../domaine/messagerie";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatUsd, lireMontant } from "../../domaine/montants";
import { peutVoirConseil } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { agir } from "../../donnees/assistance";
import { accorderDelegation, retirerDelegation } from "../../donnees/circuit";
import { useMagasin } from "../../donnees/magasin";
import { Cadre, useChamps, useMessage } from "../modules/commun";

const CLASSES: Record<EtatDelegation, string> = { en_cours: "ok", a_venir: "warn", echue: "", retiree: "bad" };

export function Delegations() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirConseil(u);
  const { liste } = useListe<Delegation>(ouvert ? "delegations" : null);
  const { liste: annuaire } = useListe<Personne & { id: string }>(ouvert ? "annuaire" : null);
  return (
    <Cadre titre="Délégation du Président" chemin="/conseil/delegation" ouvert={ouvert} donnees={liste && annuaire ? { liste, annuaire } : null}>
      {(d) => <Contenu {...d} />}
    </Cadre>
  );
}

function Contenu({ liste, annuaire }: { liste: Delegation[]; annuaire: (Personne & { id: string })[] }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const donne = u.role === "president" || u.role === "superadmin";
  const { lancer, attente, avis } = useAction();
  return (
    <div className="cote">
      {donne && <Saisie secretaires={annuaire.filter((p) => p.actif && p.role === "secretaire_general")} />}
      <div className="card">
        <h2>Délégations accordées</h2>
        {avis}
        {!liste.length && <p>Aucune délégation.</p>}
        {[...liste].sort((a, b) => b.de.localeCompare(a.de) || b.le - a.le).map((d) => {
          const etat = etatDelegation(d, jour);
          return (
            <div className="ligne8" key={d.id}>
              <div className="mt"><b>Du {formatDate(d.de)} au {formatDate(d.a)}</b><span className={`tag ${CLASSES[etat]}`}>{ETATS_DELEGATION[etat]}</span></div>
              <span>{d.prerogatives.map((p) => PREROGATIVES[p]).join(", ")}.</span>
              <span className="note">À {d.pourNom}, par {d.parNom}.{d.plafondCents !== null && ` Plafond par dépense : ${formatUsd(d.plafondCents)}.`} Motif : {d.motif}{d.assistance && " Inscrit par le super administrateur au nom du Président."}</span>
              {donne && (etat === "en_cours" || etat === "a_venir") && <button type="button" className="btn s" disabled={attente} onClick={() => void lancer(() => retirerDelegation(u.uid, d), "Délégation retirée.")}>Retirer la délégation</button>}
            </div>
          );
        })}
        <p className="note">Sans délégation en cours, le Secrétaire général n'approuve rien à la place du Président. Chaque acte pris par délégation le mentionne.</p>
      </div>
    </div>
  );
}

function Saisie({ secretaires }: { secretaires: { id: string; nom: string }[] }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const { lancer, attente, avis } = useAction();
  const { s, lier, vider } = useChamps({ pour: "", de: jour, a: jour, plafond: "", motif: "" }, message.effacer);
  const [prerogatives, setPrerogatives] = useState<Prerogative[]>([]);
  const [confirme, setConfirme] = useState(false);
  const pour = secretaires.find((x) => x.id === s.pour) ?? secretaires[0];
  function accorder() {
    const cents = s.plafond.trim() ? lireMontant(s.plafond, "USD") : null;
    const saisie = { pour: pour?.id ?? "", prerogatives, plafondCents: cents, de: s.de, a: s.a, motif: s.motif, confirme };
    if (message.refuser([...controlerDelegation(saisie, jour), ...(s.plafond.trim() && cents === null ? ["Le plafond est à corriger."] : [])])) return;
    agir(u, (x) => x.role === "president", () => void lancer(() => accorderDelegation(u, saisie, pour!.nom), "Délégation accordée et inscrite au journal.").then((fait) => {
      if (fait) { vider(); setPrerogatives([]); setConfirme(false); }
    }));
  }
  return (
    <div className="card">
      <h2>Déléguer au Secrétaire général</h2>
      {secretaires.length > 1 ? <label className="f">Secrétaire général<select value={pour?.id} onChange={lier("pour").onChange}>{secretaires.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label> : pour && <p>{pour.nom}</p>}
      <div className="g2 large">
        <label className="f">Du<input type="date" {...lier("de")} /></label>
        <label className="f">Au<input type="date" min={s.de} {...lier("a")} /></label>
      </div>
      {(Object.keys(PREROGATIVES) as Prerogative[]).map((p) => (
        <label className="ck" key={p}><input type="checkbox" checked={prerogatives.includes(p)} onChange={(e) => { setPrerogatives(e.target.checked ? [...prerogatives, p] : prerogatives.filter((x) => x !== p)); message.effacer(); }} />{PREROGATIVES[p]}</label>
      ))}
      <label className="f">Plafond par dépense ($), facultatif<input inputMode="decimal" {...lier("plafond")} /></label>
      <label className="f">Motif<input maxLength={300} {...lier("motif")} /></label>
      <label className="ck"><input type="checkbox" checked={confirme} onChange={(e) => { setConfirme(e.target.checked); message.effacer(); }} />Je délègue expressément ces prérogatives</label>
      {message.affiche}{avis}
      <button type="button" className="btn" disabled={attente} onClick={accorder}>Accorder la délégation</button>
    </div>
  );
}
