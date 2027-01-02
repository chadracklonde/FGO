import { useRef, useState } from "react";
import { useAction } from "../../composants/action";
import { NotesAssistance } from "../../composants/Assistance";
import { ActionsDuCircuit, SuiteDuCircuit } from "../../composants/Circuit";
import { telecharger } from "../../composants/partage";
import { VoirImage } from "../../composants/Image";
import { deviseDuCompte, estSpecial, lieuDuCompte, nomDuCompte, nomDuLieu, type CompteId } from "../../domaine/comptes";
import {
  controlerNom, controlerReversement, controlerVirement, equivalentEstime, estReversement, ETATS_DU_COMPTE, etatDuCompte, lignesDeSituation, obstaclesALaFermeture, situationEnTableur, situationGenerale, texteDuVirement, virementsEnAttente,
  type CompteSpecial, type EtatDuCompte, type SituationGenerale, type Virement,
} from "../../domaine/comptes-speciaux";
import { aujourdhui, formatDate, formatInstant } from "../../domaine/mois";
import { formatCdf, formatMontant, lireMontant } from "../../domaine/montants";
import { controlerRecette, etatDemande } from "../../domaine/operations";
import type { Projet } from "../../domaine/projets";
import { peutSaisirFinances, peutVoirProjets } from "../../domaine/roles";
import { rubriquesASaisir } from "../../domaine/rubriques";
import type { Devise } from "../../domaine/types";
import { dernierTauxDate, type Caisse } from "../../domaine/versement";
import { useListe } from "../../donnees/administration";
import { agir } from "../../donnees/assistance";
import { demanderReversement, demanderVirement, executerVirement, fermerCompte, ouvrirCompte, recetteDirecte, renommerCompte } from "../../donnees/comptes-speciaux";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { PageA4 } from "../../impressions/A4";
import { imprimer } from "../../impressions/imprimer";
import { Ligne, Puces, useChamps, useMessage } from "../modules/commun";
import { Paiement } from "./AApprouver";
import { BoutonPhoto, CadreFinances, comptesActifs, depensesEtats, OptionsDeCompte, useDisponible, useTaux, type Finances } from "./commun";

export const Comptes = () => <CadreFinances titre="Comptes" chemin="/finances/comptes">{(f) => <Contenu f={f} />}</CadreFinances>;

type Vue = "comptes" | "ouvrir" | "alimenter" | "payer" | "reverser";
type Argent = ReturnType<typeof useDisponible>;
interface Partie { f: Finances; argent: Argent; projet: (id: string | null) => string }

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const [vue, setVue] = useState<Vue>("comptes");
  const argent = useDisponible(f);
  const { liste: projets = [] } = useListe<Projet>(peutVoirProjets(u) ? "projets" : null);
  const partie: Partie = { f, argent, projet: (id) => (id ? projets.find((p) => p.id === id)?.nom ?? "Lié à un projet" : "Aucun") };
  const saisit = peutSaisirFinances(u);
  return (
    <>
      {saisit ? <Puces nom="Vue" choix={[["comptes", "Comptes"], ["ouvrir", "Ouvrir un compte"], ["alimenter", "Alimenter"], ["payer", "Payer une dépense"], ["reverser", "Reverser le reste"]] as const} actif={vue} choisir={setVue} />
        : (u.role === "president" || u.role === "tresorier") && <p className="note">Consultation seule.</p>}
      {vue === "comptes" && <Liste {...partie} />}
      {vue === "ouvrir" && <Ouvrir f={f} projets={projets} />}
      {vue === "alimenter" && <Alimenter {...partie} />}
      {vue === "reverser" && <Reverser {...partie} />}
      {vue === "payer" && <Payer {...partie} />}
    </>
  );
}

function Situation({ f, argent }: Partie) {
  const { association, versements, derniereSynchro } = useMagasin();
  const papier = useRef<HTMLDivElement>(null);
  const s = situationGenerale(argent.soldes, argent.bloquees, dernierTauxDate([...versements, ...f.ecritures]));
  const comptes = f.comptes.filter((c) => c.actif || argent.soldes[c.id]).map((c) => ({ id: c.id, nom: nomDuCompte(c.id), solde: argent.soldes[c.id] }));
  const jour = aujourdhui();
  const synchro = derniereSynchro ? `Dernière synchronisation : ${formatInstant(Date.parse(derniereSynchro))}` : "Pas encore synchronisé sur cet appareil";
  return (
    <div className="card">
      <h2>Situation générale</h2>
      <p className="note num">{synchro}</p>
      <TableDeSituation s={s} />
      <Estimation s={s} />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn s" onClick={() => telecharger(`situation-generale-${jour}.csv`, situationEnTableur(s, comptes), "text/csv;charset=utf-8")}>Exporter en tableur</button>
        <button type="button" className="btn s" onClick={() => imprimer(papier.current!, "size:A4;margin:0")}>Exporter en PDF</button>
      </div>
      <div hidden>
        <div ref={papier}>
          <PageA4 association={association} titre="SITUATION GÉNÉRALE" sousTitre={`Au ${formatDate(jour)}. ${synchro}.`} pied="Les soldes sont ceux des écritures reçues à cette date.">
            <TableDeSituation s={s} />
            <Estimation s={s} />
            <table className="t"><thead><tr><th>Compte</th><th>Devise</th><th>Solde</th></tr></thead><tbody>{comptes.map((c) => <tr key={c.id}><td>{c.nom}</td><td>{deviseDuCompte(c.id)}</td><td className="num insecable">{formatMontant(c.solde, deviseDuCompte(c.id))}</td></tr>)}</tbody></table>
          </PageA4>
        </div>
      </div>
    </div>
  );
}

const TableDeSituation = ({ s }: { s: SituationGenerale }) => (
  <div className="defile">
    <table className="t">
      <thead><tr><th>Type</th><th>USD</th><th>CDF</th></tr></thead>
      <tbody>{lignesDeSituation(s).map(([nom, x]) => <tr key={nom}><td>{/^(Total|Dispo)/.test(nom) ? <b>{nom}</b> : nom}</td><td className="num insecable">{formatMontant(x.USD, "USD")}</td><td className="num insecable">{formatMontant(x.CDF, "CDF")}</td></tr>)}</tbody>
    </table>
  </div>
);
const Estimation = ({ s }: { s: SituationGenerale }) => (
  <>
    <Ligne nom="Équivalent total en USD (estimation)"><b className="num insecable">{equivalentEstime(s.totalCents)}</b></Ligne>
    <Ligne nom="Équivalent disponible en USD (estimation)"><b className="num insecable">{equivalentEstime(s.disponibleCents)}</b></Ligne>
    {s.taux && <p className="note num">Au dernier taux saisi : 1 $ = {formatCdf(s.taux.taux)}, le {formatDate(s.taux.date)}. Les états gardent le taux de chaque opération.</p>}
  </>
);

const CLASSES: Record<EtatDuCompte, string> = { attente: "warn", ouvert: "ok", ferme: "", rejete: "bad" };
const ORDRE: EtatDuCompte[] = ["attente", "ouvert", "ferme", "rejete"];

function Liste(p: Partie) {
  const { f, argent } = p;
  const message = useMessage();
  const virements = virementsEnAttente(f.virements, f.decisions_virements);
  const speciaux = f.comptes_speciaux.map((c) => ({ c, etat: etatDuCompte(c, f.decisions_comptes) })).sort((a, b) => ORDRE.indexOf(a.etat) - ORDRE.indexOf(b.etat) || a.c.nom.localeCompare(b.c.nom, "fr"));
  const attente = speciaux.filter((x) => x.etat === "attente").length;
  const rejetes = f.virements.flatMap((v) => { const d = f.decisions_virements.find((x) => x.id === v.id); return d && !d.approuve ? [{ v, d }] : []; }).sort((a, b) => b.d.le - a.d.le).slice(0, 5);
  return (
    <>
      <Situation {...p} />
      {message.affiche}
      {virements.length > 0 && (
        <>
          <h2>Virements à approuver ({virements.length})</h2>
          <div className="trois">{virements.map((v) => <AVirer key={v.id} {...p} v={v} dit={message.ok} />)}</div>
        </>
      )}
      <div className="card">
        <h2>Les six comptes</h2>
        {f.comptes.filter((c) => !estSpecial(c.id)).map((c) => (
          <Ligne key={c.id} nom={`${nomDuCompte(c.id)}${c.actif ? "" : " (non utilisé)"}`}>
            <span className="num">{formatMontant(argent.soldes[c.id], deviseDuCompte(c.id))}{argent.bloque(c.id) > 0 && `, dont ${formatMontant(argent.bloque(c.id), deviseDuCompte(c.id))} bloqués`}</span>
          </Ligne>
        ))}
      </div>
      <h2>Comptes spéciaux</h2>
      <p className="note">{attente ? `${attente} compte${attente > 1 ? "s attendent" : " attend"} l'approbation du Directeur exécutif.` : "Aucun compte en attente d'approbation."}</p>
      <div className="trois">{speciaux.map(({ c, etat }) => <Special key={c.id} {...p} c={c} etat={etat} dit={message.ok} />)}</div>
      {rejetes.length > 0 && <div className="card"><h3>Derniers virements rejetés</h3>{rejetes.map(({ v, d }) => <div className="ligne8" key={v.id}><span>{texteDuVirement(v)}</span><span className="note">Rejeté le {formatDate(aujourdhui(new Date(d.le)))}. Motif : {d.motif}</span></div>)}</div>}
      <p className="note">Un compte spécial ne se supprime pas, sauf par le super administrateur.</p>
    </>
  );
}

function AVirer({ f, argent, projet, v }: Partie & { v: Virement; dit: (t: string) => void }) {
  const { enLigne } = useMagasin();
  const devise = deviseDuCompte(v.de);
  const rend = estReversement(v);
  const ouvert = f.comptes.some((c) => c.id === (rend ? v.de : v.vers) && c.actif);
  return (
    <div className="card">
      <div className="mt"><b className="num">{rend && "Reversement : "}{formatMontant(v.montant, devise)}</b><span className="tag warn">En attente</span></div>
      <Ligne nom="De">{nomDuCompte(v.de)}</Ligne>
      <Ligne nom="Vers">{nomDuCompte(v.vers)}</Ligne>
      {rend && <Ligne nom="Motif">{v.motif}</Ligne>}
      {v.projetId && <Ligne nom="Projet">{projet(v.projetId)}</Ligne>}
      {(v.projetId || v.accord) && <Ligne nom="Accord du bailleur">{v.accord || "Voir la pièce"}</Ligne>}
      {v.piece && <VoirImage collection="pieces_virements" id={v.id} texte="Voir la pièce" nom="Justificatif du reversement" />}
      <p className="note">Demandé par {v.parNom}, le {formatDate(aujourdhui(new Date(v.le)))}. Cette somme ne peut pas servir à autre chose avant la décision.</p>
      <NotesAssistance objet={`virements/${v.id}`} dans={f.assistances} />
      <ActionsDuCircuit
        objet={{ genre: "virements", id: v.id, nom: rend ? "demande de reversement" : "demande de virement", auteur: v.par, executer: executerVirement(v) }}
        seul haut={false} avis={undefined} decision={undefined} auteurs={[v.par, v.pour]} delegations={f.delegations} cents={0} verbes={rend ? ["Approuver le reversement", "Rejeter le reversement"] : ["Approuver le virement", "Rejeter le virement"]}
        // Le solde seul : de deux virements qui dépassent ensemble la somme, le premier approuvé passe.
        verifier={() => [
          ...(argent.soldes[v.de] < v.montant ? ["Solde insuffisant sur le compte d'origine."] : []),
          ...(ouvert ? [] : ["Le compte spécial est fermé."]),
          ...(enLigne ? [] : ["L'approbation d'un virement demande internet, pour vérifier le solde."]),
        ]}
      />
    </div>
  );
}

function Special({ f, argent, projet, c, etat, dit }: Partie & { c: CompteSpecial; etat: EtatDuCompte; dit: (t: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const [form, setForm] = useState<"nom" | "fermer" | null>(null);
  const [nom, setNom] = useState(c.nom);
  const message = useMessage();
  const { lancer, attente, avis } = useAction();
  const devise = deviseDuCompte(c.id);
  const solde = argent.soldes[c.id] ?? 0;
  const decision = f.decisions_comptes.find((x) => x.id === c.id);
  const siennes = new Set([...f.ecritures.filter((e) => e.compte === c.id), ...f.mouvements.filter((m) => m.de === c.id || m.vers === c.id)].map((x) => x.id));
  const obstacles = obstaclesALaFermeture({
    solde, virements: virementsEnAttente(f.virements, f.decisions_virements).filter((v) => v.vers === c.id || v.de === c.id).length,
    annulations: f.demandes_finances.filter((x) => siennes.has(x.id) && etatDemande(x, f.decisions_finances.find((y) => y.id === x.id)) === "demande").length,
  });
  const saisit = peutSaisirFinances(u);

  function renommer() {
    if (message.refuser(controlerNom(nom, f.comptes_speciaux, f.decisions_comptes, c.id))) return;
    renommerCompte(u, c, nom);
    setForm(null);
    dit("Compte renommé. Les écritures passées restent rattachées à ce compte.");
  }

  return (
    <div className="card">
      <div className="mt"><h3>{c.nom}</h3><span className={`tag ${CLASSES[etat]}`}>{ETATS_DU_COMPTE[etat]}</span></div>
      <Ligne nom="Type et devise">{nomDuLieu(lieuDuCompte(c.id))}, {devise}</Ligne>
      <Ligne nom="Projet">{projet(c.projetId)}</Ligne>
      <Ligne nom="Solde"><span className="num">{etat === "attente" || etat === "rejete" ? "Aucune écriture" : `${formatMontant(solde, devise)}${argent.bloque(c.id) > 0 ? `, dont ${formatMontant(argent.bloque(c.id), devise)} bloqués` : ""}`}</span></Ligne>
      <p className="note">Demandé par {c.parNom}, le {formatDate(aujourdhui(new Date(c.le)))}.{c.fermeLe !== null && ` Fermé le ${formatDate(aujourdhui(new Date(c.fermeLe)))}.`}</p>
      {decision && (decision.approuve ? <SuiteDuCircuit avis={undefined} decision={decision} /> : <p>Motif du rejet : {decision.motif}</p>)}
      <NotesAssistance objet={`comptes_speciaux/${c.id}`} dans={f.assistances} />
      {etat === "attente" && (
        <ActionsDuCircuit objet={{ genre: "comptes_speciaux", id: c.id, nom: "demande d'ouverture", auteur: c.par }} seul haut={false} avis={undefined} decision={undefined} auteurs={[c.par, c.pour]} delegations={f.delegations} cents={0}
          verbes={["Approuver le compte", "Rejeter le compte"]} />
      )}
      {message.affiche}
      {avis}
      {saisit && !form && etat !== "rejete" && (
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn s" aria-label={`Renommer : ${c.nom}`} onClick={() => { setNom(c.nom); message.effacer(); setForm("nom"); }}>Renommer</button>
          {etat === "ouvert" && <button type="button" className="btn s" aria-label={`Fermer le compte : ${c.nom}`} disabled={obstacles.length > 0} onClick={() => setForm("fermer")}>Fermer le compte</button>}
        </div>
      )}
      {saisit && etat === "ouvert" && obstacles.length > 0 && <p className="note">La fermeture est possible quand le solde est à zéro et que rien n'attend. {obstacles.join(" ")}</p>}
      {form === "nom" && (
        <>
          <label className="f">Nouveau nom<input maxLength={80} value={nom} onChange={(e) => { setNom(e.target.value); message.effacer(); }} /></label>
          <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={renommer}>Enregistrer le nom</button><button type="button" className="chip" onClick={() => setForm(null)}>Annuler</button></div>
        </>
      )}
      {form === "fermer" && (
        <div className="al warn">
          Un compte fermé ne reçoit plus d'écriture.
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <button type="button" className="btn" disabled={attente || obstacles.length > 0} onClick={() => void lancer(() => fermerCompte(u, c), "Compte fermé.").then(() => setForm(null))}>Confirmer la fermeture</button>
            <button type="button" className="chip" onClick={() => setForm(null)}>Annuler</button>
          </div>
        </div>
      )}
    </div>
  );
}

const LIEUX: Caisse[] = ["caisse", "banque", "mobile"];

function Ouvrir({ f, projets }: { f: Finances; projets: Projet[] }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier, vider } = useChamps({ nom: "", lieu: "banque", devise: "USD", projetId: "" }, message.effacer);
  function envoyer() {
    if (message.refuser(controlerNom(s.nom, f.comptes_speciaux, f.decisions_comptes))) return;
    agir(u, peutSaisirFinances, () => {
      ouvrirCompte(u, { nom: s.nom, lieu: s.lieu as Caisse, devise: s.devise as Devise, projetId: s.projetId || null });
      vider();
      message.ok("Demande envoyée au Directeur exécutif.");
    });
  }
  return (
    <div className="card">
      <h2>Ouvrir un compte spécial</h2>
      <label className="f">Nom du compte<input maxLength={80} placeholder="Exemple : fonds d'un bailleur" {...lier("nom")} /></label>
      <div className="g2 large">
        <label className="f">Type<select {...lier("lieu")}>{LIEUX.map((l) => <option key={l} value={l}>{nomDuLieu(l)}</option>)}</select></label>
        <label className="f">Devise<select {...lier("devise")}><option>USD</option><option>CDF</option></select></label>
      </div>
      <label className="f">Projet concerné (facultatif)<select {...lier("projetId")}><option value="">Aucun</option>{projets.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>
      <p className="note">Avec un projet, le compte ne paie que les dépenses de ce projet. Aucune écriture avant l'approbation du Directeur exécutif.</p>
      {message.affiche}
      <button type="button" className="btn" onClick={envoyer}>Envoyer au Directeur exécutif</button>
    </div>
  );
}

function Alimenter({ f, argent }: Partie) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const [mode, setMode] = useState<"recette" | "virement">("recette");
  const jour = aujourdhui();
  const rubriques = rubriquesASaisir(f.rubriques, "recette");
  const depart = { vers: "", de: "", provenance: "", rubrique: rubriques.find((r) => r.id === "autre_recette")?.id ?? rubriques[0]?.id ?? "", montant: "", date: jour };
  const { s, lier, poser, vider } = useChamps(depart, message.effacer);
  const [piece, setPiece] = useState<string | null>(null);
  const t = useTaux(f);
  const ouverts = f.comptes.filter((c) => estSpecial(c.id) && c.actif).map((c) => c.id);
  const devise = s.vers ? deviseDuCompte(s.vers as CompteId) : "USD";
  const montant = lireMontant(s.montant, devise);
  const fini = (texte: string) => { vider(); setPiece(null); t.remettre(); message.ok(texte); };

  function enregistrer() {
    const saisie = { rubrique: s.rubrique, libelle: s.provenance, compte: s.vers as CompteId, montant, devise, taux: t.taux, tauxConfirme: t.confirme, date: s.date } as const;
    const motifs = !s.vers ? ["Choisissez le compte spécial."] : [
      ...(s.provenance.trim() ? [] : ["Indiquez la provenance."]),
      ...(montant ? [] : ["Indiquez le montant."]),
      ...(piece ? [] : ["Photographiez le justificatif."]),
      ...controlerRecette({ ...saisie, libelle: s.provenance || "-", montant: montant || 1 }, jour).filter((m) => !(!montant && m.startsWith("La somme"))),
    ];
    if (message.refuser(motifs)) return;
    recetteDirecte(u, { ...saisie, montant: montant! }, piece!);
    fini("Recette enregistrée.");
  }
  function demander() {
    const v = { de: s.de as CompteId, vers: s.vers as CompteId, montant };
    const motifs = [...controlerVirement(v, s.de ? argent.disponible(v.de) : 0), ...(!(t.taux > 0) || !t.confirme ? ["Saisissez et confirmez le taux du jour."] : [])];
    if (message.refuser(motifs)) return;
    agir(u, peutSaisirFinances, () => { demanderVirement(u, { ...v, montant: montant!, taux: t.taux }); fini("Demande envoyée au Directeur exécutif."); });
  }

  if (!ouverts.length) return <div className="card">Aucun compte spécial ouvert.</div>;
  return (
    <div className="card">
      <h2>Alimenter un compte spécial</h2>
      <label className="f">Compte spécial<select value={s.vers} onChange={(e) => poser({ vers: e.target.value, de: "" })}><option value="">Choisir</option>{ouverts.map((c) => <option key={c} value={c}>{nomDuCompte(c)}, {formatMontant(argent.soldes[c], deviseDuCompte(c))}</option>)}</select></label>
      <Puces nom="Origine de l'argent" choix={[["recette", "Recette directe"], ["virement", "Virement depuis un compte général"]] as const} actif={mode} choisir={(m) => { setMode(m); message.effacer(); }} />
      {mode === "recette" ? (
        <>
          <label className="f">Provenance de la recette<input maxLength={300} placeholder="Exemple : versement du bailleur" {...lier("provenance")} /></label>
          <div className="g2 large">
            <label className="f">Rubrique<select {...lier("rubrique")}>{rubriques.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</select></label>
            <label className="f">Date<input type="date" max={jour} {...lier("date")} /></label>
          </div>
        </>
      ) : <label className="f">Compte général d'origine, même devise<select {...lier("de")}><option value="">Choisir</option>{s.vers && <OptionsDeCompte comptes={comptesActifs(f, devise)} disponible={argent.disponible} />}</select></label>}
      <div className="g2 large"><label className="f">Montant ({devise})<input inputMode="decimal" {...lier("montant")} /></label>{t.champ}</div>
      {t.confirmation}
      {mode === "recette" && (
        <>
          <BoutonPhoto texte={piece ? "Reprendre la photo" : "Photographier le justificatif"} choisie={(x) => { setPiece(x); message.effacer(); }} reduire={reduireSouche} />
          {piece && <p role="status" className="note">Justificatif photographié.</p>}
        </>
      )}
      <p className="note">{mode === "recette" ? "La recette est enregistrée directement sur le compte spécial, dans sa devise. Le Trésorier général peut la vérifier." : "Le virement est enregistré après l'approbation du Directeur exécutif. D'ici là, la somme est bloquée sur le compte d'origine."}</p>
      {message.affiche}
      <button type="button" className="btn" onClick={mode === "recette" ? enregistrer : demander}>{mode === "recette" ? "Enregistrer la recette" : "Envoyer au Directeur exécutif"}</button>
    </div>
  );
}

const enSaisie = (montant: number, devise: Devise) => (devise === "USD" ? (montant / 100).toFixed(2).replace(".", ",") : String(montant));

function Reverser({ f, argent, projet }: Partie) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier, poser, vider } = useChamps({ de: "", vers: "", montant: "", motif: "", accord: "" }, message.effacer);
  const [piece, setPiece] = useState<string | null>(null);
  const t = useTaux(f);
  const ouverts = f.comptes.filter((c) => estSpecial(c.id) && c.actif).map((c) => c.id);
  const de = s.de as CompteId;
  const devise = s.de ? deviseDuCompte(de) : "USD";
  const projetId = f.comptes_speciaux.find((c) => c.id === de)?.projetId ?? null;
  const choisir = (c: string) => { setPiece(null); poser({ de: c, vers: "", accord: "", montant: c ? enSaisie(Math.max(0, argent.disponible(c as CompteId)), deviseDuCompte(c as CompteId)) : "" }); };

  function demander() {
    const montant = lireMontant(s.montant, devise);
    const v = { de, vers: s.vers as CompteId, montant, motif: s.motif, accord: s.accord, projetId };
    if (message.refuser([...controlerReversement({ ...v, piece: !!piece }, s.de ? argent.disponible(de) : 0), ...(!(t.taux > 0) || !t.confirme ? ["Saisissez et confirmez le taux du jour."] : [])])) return;
    agir(u, peutSaisirFinances, () => {
      demanderReversement(u, { ...v, montant: montant!, taux: t.taux }, piece);
      vider(); setPiece(null); t.remettre();
      message.ok("Demande envoyée au Directeur exécutif.");
    });
  }

  if (!ouverts.length) return <div className="card">Aucun compte spécial ouvert.</div>;
  return (
    <div className="card">
      <h2>Reverser le reste sur un compte général</h2>
      <label className="f">Compte spécial<select value={s.de} onChange={(e) => choisir(e.target.value)}><option value="">Choisir</option><OptionsDeCompte comptes={ouverts} disponible={argent.disponible} /></select></label>
      <label className="f">Compte général qui reçoit, même devise<select {...lier("vers")}><option value="">Choisir</option>{s.de && <OptionsDeCompte comptes={comptesActifs(f, devise)} />}</select></label>
      <div className="g2 large"><label className="f">Montant ({devise})<input inputMode="decimal" {...lier("montant")} /></label>{t.champ}</div>
      {t.confirmation}
      <label className="f">Motif<input maxLength={250} placeholder="Exemple : fin du projet" {...lier("motif")} /></label>
      {projetId && (
        <>
          <div className="al warn">Ce compte est lié à un projet : {projet(projetId)}. Le reversement suppose l'accord du bailleur. Joignez cet accord ou indiquez sa référence.</div>
          <label className="f">Accord du bailleur (référence et date)<input maxLength={250} placeholder="Exemple : lettre du 10 décembre" {...lier("accord")} /></label>
        </>
      )}
      <BoutonPhoto texte={piece ? "Reprendre la photo" : projetId ? "Photographier l'accord" : "Photographier un justificatif"} choisie={(x) => { setPiece(x); message.effacer(); }} reduire={reduireSouche} />
      {piece && <p role="status" className="note">Pièce photographiée.</p>}
      <p className="note">Le reversement n'est ni une recette ni une dépense. Il est enregistré après l'approbation du Directeur exécutif. D'ici là, la somme est bloquée sur le compte spécial, qui ne peut pas être fermé.</p>
      {message.affiche}
      <button type="button" className="btn" onClick={demander}>Envoyer au Directeur exécutif</button>
    </div>
  );
}

function Payer({ f, projet }: Partie) {
  const [choix, setChoix] = useState("");
  const message = useMessage();
  const aPayer = depensesEtats(f).filter((x) => x.etat === "approuvee");
  const choisie = aPayer.find((x) => x.d.id === choix);
  return (
    <div className="card">
      <h2>Payer une dépense</h2>
      {message.affiche}
      {!aPayer.length && <p>Aucune dépense approuvée en attente de paiement.</p>}
      {aPayer.length > 0 && (
        <fieldset className="col" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend>Dépense approuvée à payer</legend>
          {aPayer.map(({ d, decision }) => (
            <label className="ck" key={d.id}>
              <input type="radio" name="depense" checked={choix === d.id} onChange={() => { setChoix(d.id); message.effacer(); }} />
              <span><b>{d.libelle}, {formatMontant(d.montant, d.devise)}</b><br /><span className="note">Projet : {projet(d.projetId ?? null)}. Approuvée par {decision!.parNom}.</span></span>
            </label>
          ))}
        </fieldset>
      )}
      {choisie && <Paiement key={choix} f={f} d={choisie.d} direct fini={() => message.ok("Paiement enregistré.")} />}
    </div>
  );
}
