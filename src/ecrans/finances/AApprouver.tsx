import { useEffect, useState } from "react";
import { NotesAssistance } from "../../composants/Assistance";
import { deviseDuCompte, nomDuCompte, type CompteId } from "../../domaine/comptes";
import { controlerDecision, controlerPaiement, decouvert, ETATS_DEPENSE, type Depense, type EtatDepense } from "../../domaine/depenses";
import { soldes } from "../../domaine/livre";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatMontant } from "../../domaine/montants";
import { etatDemande } from "../../domaine/operations";
import { nomComplet } from "../../domaine/membre";
import { peutApprouverAnnulation, peutApprouverDepense, peutSaisirFinances, peutVoirAgents, type Utilisateur } from "../../domaine/roles";
import { agir } from "../../donnees/assistance";
import { ajouterPiece, deciderDepense, lirePiece, payerDepense, type NatureDePiece } from "../../donnees/depenses";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { deciderAnnulationFinance } from "../../donnees/operations";
import { useAgents } from "../../donnees/suivi";
import { BoutonPhoto, CadreFinances, comptesActifs, DemanderAnnulation, depensesEtats, equivalent, nomDeRubrique, OptionsDeCompte, useTaux, type Finances } from "./commun";

export const AApprouver = () => <CadreFinances titre="Dépenses à approuver" chemin="/finances/approbations">{(f) => <Contenu f={f} />}</CadreFinances>;

const CLASSES: Record<EtatDepense, string> = { a_approuver: "", approuvee: "ok", rejetee: "bad", payee: "ok", a_confirmer: "warn", a_regulariser: "bad", annulee: "" };

const TRAITEES = 30;

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const lignes = depensesEtats(f);
  // Le nom du bénéficiaire d'une avance n'est montré qu'aux personnes qui voient les agents.
  const a = useAgents(peutVoirAgents(u) && lignes.some((l) => l.d.rubrique === "avance"));
  const avance = (id: string) => a?.avances.find((x) => x.id === id);
  const pourLui = (x: Utilisateur, id: string) => !!avance(id) && a!.agents_comptes.some((c) => c.id === x.uid && c.agentId === avance(id)!.agentId);
  const beneficiaire = (d: Depense) => {
    const agent = a?.agents.find((x) => x.id === avance(d.id)?.agentId);
    return agent ? nomComplet(agent) : d.beneficiaire;
  };
  const attente = lignes.filter((l) => l.etat === "a_approuver" || l.etat === "a_confirmer");
  const aPayer = lignes.filter((l) => l.etat === "approuvee");
  const faites = [...lignes.filter((l) => l.etat === "a_regulariser"), ...lignes.filter((l) => ["payee", "rejetee", "annulee"].includes(l.etat)).slice(0, TRAITEES)];
  const demandes = f.demandes_finances.filter((x) => etatDemande(x, f.decisions_finances.find((y) => y.id === x.id)) === "demande");
  const detail = (d: Depense) => [nomDeRubrique(f, d.rubrique), d.devise === "USD" ? "dollars" : "francs", beneficiaire(d) && `payé à ${beneficiaire(d)}`].filter(Boolean).join(" · ");
  const objet = (id: string, cible: string) => {
    if (cible === "depenses") { const d = f.depenses.find((x) => x.id === id); return d && `${d.libelle}, ${formatMontant(d.montant, d.devise)}`; }
    if (cible === "mouvements") { const m = f.mouvements.find((x) => x.id === id); return m && `${nomDuCompte(m.de)} vers ${nomDuCompte(m.vers).toLowerCase()}, ${formatMontant(m.montantDe, deviseDuCompte(m.de))}`; }
    const e = f.ecritures.find((x) => x.id === id);
    return e && `${e.libelle}, ${formatMontant(e.montant, e.devise)}`;
  };

  return (
    <>
      <h2>En attente ({attente.length})</h2>
      {!attente.length && <div className="card">Aucune dépense en attente.</div>}
      <div className="trois">
        {attente.map(({ d, etat }) => (
          <div className="card" key={d.id}>
            <Entete d={d} detail={detail(d)} />
            <span className={`tag ${CLASSES[etat]}`} style={{ alignSelf: "flex-start" }}>{etat === "a_confirmer" ? "Payée sur bon signé, à confirmer" : "À approuver avant paiement"}</span>
            <Justificatif d={d} />
            <NotesAssistance objet={`depenses/${d.id}`} dans={f.assistances} />
            {u.role !== "superadmin" && (d.saisiPar === u.uid || d.pour === u.uid) ? <div className="al warn">Vous avez saisi cette dépense : une autre personne l'approuve.</div>
              : pourLui(u, d.id) ? <div className="al warn">Cette avance est pour vous : une autre personne l'approuve.</div>
              : peutApprouverDepense(u, d.saisiPar, d.pour) && <Decision d={d} bon={etat === "a_confirmer"} permis={(x) => peutApprouverDepense(x, d.saisiPar, d.pour) && !pourLui(x, d.id)} />}
          </div>
        ))}
      </div>

      {aPayer.length > 0 && (
        <>
          <h2>Approuvées, à payer ({aPayer.length})</h2>
          <div className="trois">
            {aPayer.map(({ d, decision }) => (
              <div className="card" key={d.id}>
                <Entete d={d} detail={detail(d)} />
                <p className="note">Approuvée par {decision!.parNom}, le {formatDate(aujourdhui(new Date(decision!.le)))}.</p>
                {peutSaisirFinances(u) && <Paiement f={f} d={d} />}
                <DemanderAnnulation f={f} cible="depenses" id={d.id} resume={d.numero} />
              </div>
            ))}
          </div>
        </>
      )}

      {demandes.length > 0 && (
        <>
          <h2>Annulations demandées ({demandes.length})</h2>
          <div className="trois">
            {demandes.map((x) => (
              <div className="card" key={x.id}>
                <h3>{objet(x.id, x.cible) ?? "Opération"}</h3>
                <p>Motif : {x.motif}</p>
                <p className="note">Demandée par {x.demandeeParNom}, le {formatDate(aujourdhui(new Date(x.le)))}.</p>
                {peutApprouverAnnulation(u, x.demandeePar, x.pour) && (
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn" onClick={() => agir(u, (y) => peutApprouverAnnulation(y, x.demandeePar, x.pour), () => deciderAnnulationFinance(u, x, true))}>Approuver l'annulation</button>
                    <button type="button" className="btn s" onClick={() => agir(u, (y) => peutApprouverAnnulation(y, x.demandeePar, x.pour), () => deciderAnnulationFinance(u, x, false))}>Refuser l'annulation</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <h2>Traitées et à régulariser</h2>
      <div className="card" style={{ gap: 0 }}>
        {!faites.length && <p>Aucune dépense traitée.</p>}
        {faites.map(({ d, decision, etat }) => (
          <div className="ligne8" key={d.id}>
            <div className="mt"><b>{d.libelle}</b><span className="num">{formatMontant(d.montant, d.devise)}</span></div>
            <div className="row" style={{ gap: 8 }}>
              <span className={`tag ${CLASSES[etat]}`}>{etat === "payee" ? "Approuvée et payée" : ETATS_DEPENSE[etat]}</span>
              {decision && <span className="note">{etat === "a_regulariser" && "Déjà payée. "}{decision.approuve ? "Approuvée" : "Rejetée"} par {decision.parNom}{decision.motif && ` : ${decision.motif}`}, le {formatDate(aujourdhui(new Date(decision.le)))}.</span>}
              {(etat === "a_regulariser" || etat === "payee") && <DemanderAnnulation f={f} cible="depenses" id={d.id} resume={d.numero} />}
            </div>
            <NotesAssistance objet={`depenses/${d.id}`} dans={f.assistances} />
            {etat === "a_regulariser" && <p className="note">Quand l'argent revient en caisse, demandez l'annulation de cette dépense.</p>}
          </div>
        ))}
      </div>
      <p className="note">Les rémunérations sont approuvées sur la liste de paie et ne repassent pas ici.</p>
    </>
  );
}

const Entete = ({ d, detail }: { d: Depense; detail: string }) => (
  <>
    <div className="mt"><h3>{d.libelle}</h3><b className="num">{formatMontant(d.montant, d.devise)}</b></div>
    <div className="note">{detail}</div>
    <div className="note">N° {d.numero}, saisie par {d.saisiParNom}, le {formatDate(d.date)}</div>
  </>
);

function Decision({ d, bon, permis }: { d: Depense; bon: boolean; permis: (x: Utilisateur) => boolean }) {
  const { utilisateur: u } = useMagasin();
  const [motif, setMotif] = useState<string | null>(null);
  const [erreur, setErreur] = useState("");
  const rejeter = () => {
    const motifs = controlerDecision(false, motif!);
    if (motifs.length) return setErreur("Écrivez le motif.");
    agir(u, permis, () => deciderDepense(u, d, false, motif!));
  };
  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" onClick={() => agir(u, permis, () => deciderDepense(u, d, true, ""))}>{bon ? "Confirmer" : "Approuver"}</button>
        <button type="button" className="btn s" onClick={() => setMotif("")}>Rejeter</button>
      </div>
      {motif !== null && (
        <div className="col" style={{ gap: 8 }}>
          <label className="f">Motif du rejet<input value={motif} onChange={(e) => { setMotif(e.target.value); setErreur(""); }} /></label>
          <button type="button" className="btn s" onClick={rejeter}>Confirmer le rejet</button>
          {erreur && <div className="al bad" role="alert">{erreur}</div>}
        </div>
      )}
    </>
  );
}

function Justificatif({ d }: { d: Depense }) {
  const { utilisateur: u } = useMagasin();
  const [vu, setVu] = useState(false);
  return (
    <>
      <button type="button" className="chip" aria-expanded={vu} onClick={() => setVu(!vu)}>{vu ? "Masquer le justificatif" : "Voir le justificatif"}</button>
      {vu && (["facture", ...(d.bon ? ["bon"] : [])] as NatureDePiece[]).map((n) => <Piece key={n} d={d} nature={n} peutAjouter={peutSaisirFinances(u)} />)}
    </>
  );
}

function Piece({ d, nature, peutAjouter }: { d: Depense; nature: NatureDePiece; peutAjouter: boolean }) {
  const { utilisateur: u } = useMagasin();
  const [image, setImage] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let actif = true;
    void lirePiece(d.id, nature).then((x) => { if (actif) setImage(x); });
    return () => { actif = false; };
  }, [d.id, nature]);
  const nom = nature === "facture" ? "Facture" : "Bon signé";
  return (
    <>
      {image ? <a href={image} target="_blank" rel="noopener"><img className="souche grande" src={image} alt={nom} /></a>
        : <div className="vide"><span className="note">{image === undefined ? "Chargement…" : `${nom} : photo absente, ou pas encore reçue sur cet appareil.`}</span></div>}
      {image === null && peutAjouter && <BoutonPhoto texte={`Ajouter la photo : ${nom.toLowerCase()}`} reduire={reduireSouche} choisie={(x) => { ajouterPiece(u, d, nature, x); setImage(x); }} />}
    </>
  );
}

function Paiement({ f, d }: { f: Finances; d: Depense }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const comptes = comptesActifs(f, d.devise);
  const [ouvert, setOuvert] = useState(false);
  const [compte, setCompte] = useState<CompteId>(comptes[0] ?? (d.devise === "USD" ? "caisse_usd" : "caisse_cdf"));
  const [date, setDate] = useState(jour);
  const [erreur, setErreur] = useState("");
  const t = useTaux(f);
  const solde = soldes(f.livre.lignes, f.comptes)[compte];

  function payer() {
    const s = { compte, taux: t.taux, tauxConfirme: t.confirme, date };
    const motifs = controlerPaiement(s, d, "approuvee", jour);
    if (motifs.length) return setErreur(motifs.join(" "));
    payerDepense(u, d, s);
  }

  if (!ouvert) return <button type="button" className="btn" onClick={() => setOuvert(true)}>Payer</button>;
  return (
    <div className="col" style={{ gap: 10 }}>
      <label className="f">Compte<select value={compte} onChange={(e) => setCompte(e.target.value as CompteId)}><OptionsDeCompte comptes={comptes} /></select></label>
      <span className="note num">Solde du compte : {formatMontant(solde, d.devise)}</span>
      {decouvert(solde, d.montant) && <div className="al warn" role="status">Le montant dépasse le solde du compte.</div>}
      <label className="f">Date du paiement<input type="date" max={jour} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      {t.champ}
      <span className="note num">Équivalent : {equivalent(d.montant, d.devise, t.taux)}</span>
      {t.confirmation}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <button type="button" className="btn" onClick={payer}>Enregistrer le paiement</button>
    </div>
  );
}
