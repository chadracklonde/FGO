import { useState } from "react";
import { NotesAssistance } from "../../composants/Assistance";
import { ActionsDuCircuit, Etapes, SuiteDuCircuit, texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { Lien } from "../../composants/Route";
import { auDessus, titreDuCircuit } from "../../domaine/circuit";
import { controlerLieu, controlerSortie, dernierInventaire, MOTIFS_DE_SORTIE, numeroDeBien, type Bien, type MotifDeSortie, type Sortie } from "../../domaine/inventaire";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatUsd, lireMontant } from "../../domaine/montants";
import { peutTenirInventaire } from "../../domaine/roles";
import { agir } from "../../donnees/assistance";
import { demanderSortie, modifierBien } from "../../donnees/inventaire";
import { useMagasin } from "../../donnees/magasin";
import { ChampsDuLieu } from "../dons/NouveauDon";
import { Ligne, useChamps, useMessage } from "../modules/commun";
import { CadreInventaire, EtatDuBien, type Parc } from "./commun";

export const FicheBien = ({ id }: { id: string | null }) => (
  <CadreInventaire titre="Fiche d'un bien" chemin="/inventaire/bien">
    {(d) => {
      const b = d.biens.find((x) => x.id === id);
      return b ? <Contenu key={b.id} d={d} b={b} /> : <div className="card">{id ? "Ce bien n'est pas à l'inventaire, ou n'est pas encore arrivé sur cet appareil." : <>Choisissez un bien dans <Lien a="/inventaire">la liste</Lien>.</>}</div>;
    }}
  </CadreInventaire>
);

function Contenu({ d, b }: { d: Parc; b: Bien }) {
  const { utilisateur: u } = useMagasin();
  const tient = peutTenirInventaire(u);
  const [form, setForm] = useState<"lieu" | "sortie" | null>(null);
  const message = useMessage();
  const s = d.situations.get(b.id)!;
  const demandes = d.sorties.filter((x) => x.bienId === b.id).sort((x, y) => y.rang - x.rang);
  const inscrit = s.etat === "service" || s.etat === "demandee";
  return (
    <>
      <div className="card">
        <div className="mt"><h2>{b.designation}</h2><EtatDuBien s={s} /></div>
        <div>
          <Ligne nom="Numéro">{numeroDeBien(b)}</Ligne>
          <Ligne nom="Acquisition">{b.mode === "achat" ? `Achat, ${formatDate(b.date)}, dépense DEP-${b.origine}` : `Don, ${formatDate(b.date)}, DON-${b.origine}/${b.date.slice(0, 4)}`}</Ligne>
          <Ligne nom="Valeur d'acquisition">{formatUsd(b.cents)}</Ligne>
          <Ligne nom="Emplacement">{b.emplacement}</Ligne>
          <Ligne nom="Détenteur">{b.detenteur}</Ligne>
          <Ligne nom="État">{b.etat}</Ligne>
          <Ligne nom="Dernier inventaire">{dernierInventaire({ ...b, ...(s.sortiLe ? { sortiLe: s.sortiLe } : {}) }, d.inventaires, d.pointages)}</Ligne>
        </div>
        {s.etat === "annule" && <div className="al bad">{b.mode === "achat" ? "La dépense" : "Le don"} d'où vient ce bien est annulé : il ne compte plus à l'inventaire.</div>}
        <NotesAssistance objet={`biens/${b.id}`} dans={d.assistances} />
        {message.affiche}
        {tient && inscrit && !form && (
          <div className="row" style={{ gap: 8 }}>
            <Lien a={`/inventaire/etiquettes?biens=${b.id}`} className="btn s">Imprimer l'étiquette</Lien>
            <button type="button" className="btn s" onClick={() => { setForm("lieu"); message.effacer(); }}>Changer l'emplacement ou l'état</button>
            {s.etat === "service" && <button type="button" className="btn" onClick={() => { setForm("sortie"); message.effacer(); }}>Demander la sortie</button>}
          </div>
        )}
      </div>
      {form === "lieu" && <Deplacer b={b} fini={(ok) => { setForm(null); if (ok) message.ok("Changement enregistré. Il est au journal."); }} />}
      {form === "sortie" && <Demander b={b} rang={(demandes[0]?.rang ?? 0) + 1} fini={(ok) => { setForm(null); if (ok) message.ok("Demande envoyée pour approbation."); }} />}
      {demandes.map((x) => <Suivi key={x.id} d={d} x={x} b={b} />)}
    </>
  );
}

function Deplacer({ b, fini }: { b: Bien; fini: (ok: boolean) => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ emplacement: b.emplacement, detenteur: b.detenteur, etat: b.etat }, message.effacer);
  const enregistrer = () => { if (!message.refuser(controlerLieu(s))) agir(u, peutTenirInventaire, () => { modifierBien(u, b, s); fini(true); }); };
  return (
    <div className="card">
      <h2 className="petit">Emplacement, détenteur et état</h2>
      <ChampsDuLieu lier={lier} />
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={enregistrer}>Enregistrer</button><button type="button" className="btn s" onClick={() => fini(false)}>Renoncer</button></div>
    </div>
  );
}

function Demander({ b, rang, fini }: { b: Bien; rang: number; fini: (ok: boolean) => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const seuils = useSeuils();
  const { s, lier } = useChamps({ motif: "rebut", datePrevue: aujourdhui(), prix: "", explication: "" }, message.effacer);
  function envoyer() {
    const saisie = { motif: s.motif as MotifDeSortie, datePrevue: s.datePrevue, prix: s.motif === "vente" ? lireMontant(s.prix, "USD") : null, explication: s.explication };
    if (message.refuser(controlerSortie(saisie))) return;
    agir(u, peutTenirInventaire, () => { demanderSortie(u, b, saisie, rang); fini(true); });
  }
  return (
    <div className="card">
      <h2 className="petit">Demande de sortie</h2>
      <div className="g2 large">
        <label className="f">Motif<select {...lier("motif")}>{Object.entries(MOTIFS_DE_SORTIE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Date prévue<input type="date" {...lier("datePrevue")} /></label>
        {s.motif === "vente" && <label className="f">Prix de vente prévu ($)<input inputMode="decimal" {...lier("prix")} /></label>}
        <label className="f">Explication<input maxLength={300} {...lier("explication")} /></label>
      </div>
      <p className="note">{auDessus(b.cents, seuils) ? `Valeur au-dessus du seuil de ${texteDesSeuils(seuils)} : le Directeur exécutif donne son avis, le Président approuve.` : "Valeur dans le seuil : le Directeur exécutif approuve."}</p>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={envoyer}>Envoyer pour approbation</button><button type="button" className="btn s" onClick={() => fini(false)}>Renoncer</button></div>
    </div>
  );
}

function Suivi({ d, x, b }: { d: Parc; x: Sortie; b: Bien }) {
  const seuils = useSeuils();
  const haut = auDessus(x.cents, seuils);
  const avis = d.avis_sorties.find((y) => y.id === x.id);
  const decision = d.decisions_sorties.find((y) => y.id === x.id);
  const decidee = decision ? `${decision.approuve ? "donnée" : "refusée"} par ${titreDuCircuit(decision)}` : "attendue";
  return (
    <div className="card">
      <h2 className="petit">Sortie du bien{x.rang > 1 ? `, demande ${x.rang}` : ""}</h2>
      <div>
        <Ligne nom="Motif">{MOTIFS_DE_SORTIE[x.motif]}</Ligne>
        <Ligne nom="Date prévue">{formatDate(x.datePrevue)}</Ligne>
        {x.prix !== null && <Ligne nom="Prix de vente prévu">{formatUsd(x.prix)}</Ligne>}
        <Ligne nom="Explication">{x.explication}</Ligne>
      </div>
      <Etapes etapes={[
        ["Demande du Secrétaire administratif", `faite par ${x.parNom}, le ${formatDate(aujourdhui(new Date(x.le)))}`, true],
        ...(haut || avis
          ? [["Avis du Directeur exécutif", avis ? (avis.favorable ? "favorable" : "défavorable") : "attendu", !!avis], ["Approbation du Président", decidee, !!decision?.approuve]] as [string, string, boolean][]
          : [["Approbation du Directeur exécutif", decidee, !!decision?.approuve]] as [string, string, boolean][]),
      ]} />
      <SuiteDuCircuit avis={avis} decision={decision} />
      <NotesAssistance objet={`sorties/${x.id}`} dans={d.assistances} />
      {decision?.approuve && <div className="al ok">Sortie approuvée.{x.motif === "vente" && " Le comptable enregistre la recette de la vente."}</div>}
      {!d.annules.has(b.id) && <ActionsDuCircuit objet={{ genre: "sorties", id: x.id, nom: `sortie de ${numeroDeBien(b)}`, auteur: x.par }} haut={haut} avis={avis} decision={decision} auteurs={[x.par, x.pour]} delegations={d.delegations} cents={x.cents} />}
    </div>
  );
}
