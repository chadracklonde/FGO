import { useState, type ReactNode } from "react";
import { useSeuils } from "../../composants/Circuit";
import { VoirImage } from "../../composants/Image";
import { Lien } from "../../composants/Route";
import { tauxEcarte, titreDuCircuit } from "../../domaine/circuit";
import { deviseDuCompte, estSpecial, nomDuCompte } from "../../domaine/comptes";
import { controlerObservation, etatDuControle, ETATS_DU_CONTROLE, fractionnements, recettesParJour, type CibleDeControle, type EtatDuControle } from "../../domaine/controle";
import { ETATS_DEPENSE, type Depense } from "../../domaine/depenses";
import { formatDate, nomLong } from "../../domaine/mois";
import { formatCdf, formatMontant } from "../../domaine/montants";
import type { Paie } from "../../domaine/paie";
import type { DemandeDeFinancement, Projet } from "../../domaine/projets";
import type { Rapport } from "../../domaine/rapports";
import { peutControler, peutVoirControle, type Utilisateur } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { agir } from "../../donnees/assistance";
import { marquerControle } from "../../donnees/circuit";
import { useMagasin } from "../../donnees/magasin";
import { Justificatif } from "../finances/AApprouver";
import { CadreFinances, depensesEtats, nomDeRubrique, type Finances } from "../finances/commun";
import { Chiffres, leJour, Puces, useMessage } from "../modules/commun";
import { VoirRapport } from "../modules/Rapports";

export const Controle = () => <CadreFinances titre="Contrôle financier" chemin="/controle" ouvert={peutVoirControle}>{(f) => <Contenu f={f} />}</CadreFinances>;

type Nature = "depenses" | "recettes" | "comptages" | "mouvements" | "paies" | "demandes_financement" | "rapports" | "exercices";
const NATURES: [Nature, string][] = [
  ["depenses", "Dépenses"], ["recettes", "Recettes"], ["comptages", "Rapprochements"], ["mouvements", "Changes et virements"], ["paies", "Listes de paie"],
  ["demandes_financement", "Demandes de financement"], ["rapports", "Rapports"], ["exercices", "États annuels"],
];

interface Operation {
  cle: string;
  nature: Nature;
  nom: string;
  somme: string;
  detail: string;
  date: string;
  cibles: { cible: CibleDeControle; objet: string }[];
  piece?: ReactNode;
}

/** Tout ce que le Trésorier général vérifie, du plus récent au plus ancien. */
function useOperations(f: Finances): Operation[] {
  const { liste: paies } = useListe<Paie>("paies");
  const { liste: financements } = useListe<DemandeDeFinancement>("demandes_financement");
  const { liste: rapports } = useListe<Rapport>("rapports");
  const { liste: projets } = useListe<Projet>("projets");
  const projet = (id: string | null) => projets?.find((p) => p.id === id)?.nom ?? "";
  const { versements } = useMagasin();
  const auTaux = (d: { taux: number | null; cents: number; creeLe?: number | null }) => {
    if (!d.taux) return "";
    const avant = tauxEcarte(d, [...versements, ...f.ecritures]);
    return ` · équivalent ${formatMontant(d.cents, "USD")} au taux de ${formatCdf(d.taux)}${avant ? `, qui s'écarte de plus de 10 % du taux précédent (${formatCdf(avant)})` : ""}`;
  };
  const simple = (cible: CibleDeControle, objet: string) => [{ cible, objet }];
  const jourDe = (le: number | undefined) => (le ? leJour(le).split("/").reverse().join("-") : "");
  return [
    ...depensesEtats(f).filter((x) => x.etat !== "annulee").map(({ d, decision, etat }): Operation => ({
      cle: `depenses/${d.id}`, nature: "depenses", nom: d.libelle, somme: formatMontant(d.montant, d.devise), date: d.date, cibles: simple("depenses", d.id), piece: <Justificatif d={d} />,
      detail: [formatDate(d.date), `n° ${d.numero}`, d.rubrique !== "avance" && d.beneficiaire, decision?.approuve ? `approuvée par ${titreDuCircuit(decision)}` : ETATS_DEPENSE[etat].toLowerCase()].filter(Boolean).join(" · ") + (d.devise === "CDF" ? auTaux(d) : ""),
    })),
    ...recettesParJour(f.ecritures.filter((e) => e.type === "recette" && !f.annulees.has(e.id))).map(({ cle, liste, recus }): Operation => {
      const e = liste[0]!;
      return {
        cle: `recettes/${cle}`, nature: "recettes", nom: recus ? `Cotisations et adhésions, ${recus} reçu${recus > 1 ? "s" : ""}` : e.libelle, somme: formatMontant(liste.reduce((t, x) => t + x.montant, 0), e.devise), date: e.date,
        detail: [formatDate(e.date), nomDuCompte(e.compte), !recus && nomDeRubrique(f, e.rubrique)].filter(Boolean).join(" · "), cibles: liste.map((x) => ({ cible: "ecritures", objet: x.id })), ...(recus ? { piece: <Lien a="/souches" className="chip">Voir les souches</Lien> } : estSpecial(e.compte) ? { piece: <VoirImage collection="pieces_recettes" id={e.id} texte="Voir la pièce" nom="Justificatif de la recette" /> } : {}),
      };
    }),
    ...f.comptages.map((c): Operation => ({
      cle: `comptages/${c.id}`, nature: "comptages", nom: `Rapprochement : ${nomDuCompte(c.compte)}`, somme: formatMontant(c.montant, deviseDuCompte(c.compte)), detail: `Au ${formatDate(c.date)} · par ${c.parNom}${c.explication && ` · ${c.explication}`}`, date: c.date,
      cibles: simple("comptages", c.id), piece: <VoirImage collection="copies_comptages" id={c.id} texte="Voir la pièce" nom="Pièce du rapprochement" />,
    })),
    ...f.mouvements.filter((m) => !f.annulees.has(m.id)).map((m): Operation => ({
      cle: `mouvements/${m.id}`, nature: "mouvements", nom: `${nomDuCompte(m.de)} vers ${nomDuCompte(m.vers).toLowerCase()}`, somme: formatMontant(m.montantDe, deviseDuCompte(m.de)), detail: `${formatDate(m.date)}${m.libelle && ` · ${m.libelle}`}`, date: m.date, cibles: simple("mouvements", m.id),
    })),
    ...(paies ?? []).map((p): Operation => ({
      cle: `paies/${p.id}`, nature: "paies", nom: `Liste de paie, ${nomLong(p.mois).toLowerCase()}`, somme: (["USD", "CDF"] as const).filter((x) => p.totaux[x]).map((x) => formatMontant(p.totaux[x], x)).join(" et "), detail: `Préparée par ${p.prepareeParNom}${auTaux(p)}`, date: jourDe(p.creeLe) || `${p.mois}-28`, cibles: simple("paies", p.id), piece: <Lien a="/agents/paie" className="chip">Voir la liste</Lien>,
    })),
    ...(financements ?? []).map((d): Operation => ({
      cle: `demandes_financement/${d.id}`, nature: "demandes_financement", nom: `Financement : ${projet(d.projetId)}`, somme: formatMontant(d.montant, d.devise), detail: `${leJour(d.le)} · ${d.objet} · ${d.parNom}${auTaux({ ...d, creeLe: d.le })}`, date: jourDe(d.le), cibles: simple("demandes_financement", d.id),
    })),
    ...(rapports ?? []).map((r): Operation => ({
      cle: `rapports/${r.id}`, nature: "rapports", nom: r.type === "projet" ? `Rapport technique : ${projet(r.projetId)}` : "Rapport genre et protection", somme: r.periode, detail: `Transmis le ${leJour(r.le)} par ${r.parNom}`, date: jourDe(r.le), cibles: simple("rapports", r.id), piece: <VoirRapport r={r} projet={projet(r.projetId)} />,
    })),
    ...f.exercices.map((x): Operation => ({
      cle: `exercices/${x.annee}`, nature: "exercices", nom: `États annuels ${x.annee}`, somme: "", detail: "Année close", date: `${x.annee}-12-31`, cibles: simple("exercices", String(x.annee)), piece: <Lien a="/finances/etats" className="chip">Voir les états</Lien>,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

const PAR_PAGE = 30;
const CLASSES: Record<EtatDuControle, string> = { a_verifier: "warn", verifie: "ok", observation: "bad" };

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const seuils = useSeuils();
  const operations = useOperations(f).map((o) => ({ ...o, ...etatDuControle(f.controles, o.cibles) }));
  const annees = [...new Set(operations.map((o) => o.date.slice(0, 4)))];
  const [annee, setAnnee] = useState("");
  const [nature, setNature] = useState<Nature | "">("");
  const [filtre, setFiltre] = useState<EtatDuControle | "">("");
  const [nombre, setNombre] = useState(PAR_PAGE);
  const choisies = operations.filter((o) => (!annee || o.date.startsWith(annee)) && (!nature || o.nature === nature));
  const liste = choisies.filter((o) => !filtre || o.etat === filtre);
  const compter = (e: EtatDuControle) => choisies.filter((o) => o.etat === e).length;
  // Une dépense rejetée ou annulée n'entre pas dans un fractionnement. Une suite déjà marquée en entier est traitée.
  const suites = fractionnements(depensesEtats(f).filter((x) => x.etat !== "annulee" && x.etat !== "rejetee").map((x) => x.d), seuils)
    .filter((s) => etatDuControle(f.controles, s.map((d) => ({ cible: "depenses" as const, objet: d.id }))).etat === "a_verifier");
  const controle = peutControler(u);
  const changer = <T,>(poser: (x: T) => void) => (x: T) => { poser(x); setNombre(PAR_PAGE); };

  return (
    <>
      <Chiffres liste={[["À vérifier", compter("a_verifier")], ["Vérifiées", compter("verifie")], ["Avec observation", compter("observation")], ["Fractionnements signalés", suites.length]]} />
      {suites.map((s) => <Fractionnement key={s[0]!.id} suite={s} controle={controle} />)}
      <div className="card">
        <div className="g2 large">
          <label className="f">Année<select value={annee} onChange={(e) => changer(setAnnee)(e.target.value)}><option value="">Toutes</option>{annees.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className="f">Nature<select value={nature} onChange={(e) => changer(setNature)(e.target.value as Nature | "")}><option value="">Toutes</option>{NATURES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        </div>
        <Puces nom="État du contrôle" actif={filtre} choisir={changer(setFiltre)} choix={[["", "Toutes"], ["a_verifier", "À vérifier"], ["verifie", "Vérifiées"], ["observation", "Observations"]] as const} />
        <p className="note">Le budget annuel se contrôle dans <Lien a="/finances/budget">Finances, Budget</Lien>, par l'avis du Trésorier.</p>
      </div>
      {!liste.length && <div className="card">Aucune opération à afficher.</div>}
      {liste.slice(0, nombre).map((o) => (
        <div className="card" style={{ gap: 8 }} key={o.cle}>
          <div className="mt"><b>{o.nom}</b><span className="num">{o.somme}</span></div>
          <div className="mt"><span className="note">{o.detail}</span><span className={`tag ${CLASSES[o.etat]}`}>{ETATS_DU_CONTROLE[o.etat]}</span></div>
          {o.marque?.observation && <div className="al warn">{o.marque.observation}</div>}
          {o.marque && <p className="note">{o.marque.parNom}, le {leJour(o.marque.le)}.{o.marque.pour && " Fait par le super administrateur en son nom."}</p>}
          {o.piece}
          {controle && <Marquer o={o} />}
        </div>
      ))}
      {liste.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({liste.length - nombre})</button>}
      <p className="note">Le Trésorier contrôle et commente. Il ne saisit, ne modifie et n'approuve aucune dépense.</p>
    </>
  );
}

const estTresorier = (x: Utilisateur) => x.role === "tresorier";

function Marquer({ o }: { o: Operation & { etat: EtatDuControle } }) {
  const { utilisateur: u } = useMagasin();
  const [texte, setTexte] = useState<string | null>(null);
  const message = useMessage();
  function marquer(verifie: boolean) {
    if (message.refuser(controlerObservation(verifie, texte ?? ""))) return;
    agir(u, estTresorier, () => { marquerControle(u, o.cibles, verifie, texte ?? ""); setTexte(null); message.effacer(); });
  }
  return (
    <>
      {texte !== null && <label className="f">Observation : {o.nom}<textarea maxLength={1000} value={texte} onChange={(e) => { setTexte(e.target.value); message.effacer(); }} /></label>}
      {message.affiche}
      <div className="row" style={{ gap: 8 }}>
        {texte === null ? (
          <>
            {o.etat !== "verifie" && <button type="button" className="chip" aria-label={`Vérifié : ${o.nom}`} onClick={() => marquer(true)}>Vérifié</button>}
            <button type="button" className="chip" aria-label={`Observation : ${o.nom}`} onClick={() => setTexte("")}>Observation</button>
          </>
        ) : (
          <>
            <button type="button" className="btn" onClick={() => marquer(false)}>Enregistrer l'observation</button>
            <button type="button" className="btn s" onClick={() => setTexte(null)}>Renoncer</button>
          </>
        )}
      </div>
    </>
  );
}

function Fractionnement({ suite, controle }: { suite: Depense[]; controle: boolean }) {
  const { utilisateur: u } = useMagasin();
  const [texte, setTexte] = useState("");
  const message = useMessage();
  const jours = (Date.parse(suite.at(-1)!.date) - Date.parse(suite[0]!.date)) / 86_400_000 + 1;
  function envoyer() {
    if (message.refuser(controlerObservation(false, texte))) return;
    agir(u, estTresorier, () => marquerControle(u, suite.map((d) => ({ cible: "depenses", objet: d.id })), false, texte));
  }
  return (
    <div className="card sens">
      <div className="mt"><h2 className="petit">Dépenses peut-être fractionnées</h2><span className="tag bad">Signalement</span></div>
      <p>{suite[0]!.beneficiaire || suite[0]!.libelle}, {suite.length} dépenses en {jours} jour{jours > 1 ? "s" : ""}, dont le total dépasse le seuil du Directeur : {suite.map((d) => `${d.libelle} (${formatMontant(d.montant, d.devise)})`).join(", ")}.</p>
      {controle && (
        <>
          <label className="f">Observation du Trésorier<textarea maxLength={1000} value={texte} onChange={(e) => { setTexte(e.target.value); message.effacer(); }} /></label>
          {message.affiche}
          <button type="button" className="btn s" onClick={envoyer}>Envoyer au Président et au Directeur</button>
        </>
      )}
    </div>
  );
}
