import { useEffect, useState } from "react";
import { useAbsence } from "../../composants/Absence";
import { annoncer } from "../../composants/Annonce";
import { NotesAssistance } from "../../composants/Assistance";
import { ActionsDuCircuit, Equivalence, EtapesDuCircuit, SuiteDuCircuit, texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { auDessus } from "../../domaine/circuit";
import { deviseDuCompte, estSpecial, nomDuCompte, type CompteId } from "../../domaine/comptes";
import { comptesDePaiement } from "../../domaine/comptes-speciaux";
import { controlerPaiement, ETATS_DEPENSE, type Depense, type EtatDepense } from "../../domaine/depenses";
import { nomDuDonateur, numeroDeDon, texteDuDon, type Don } from "../../domaine/dons";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatMontant } from "../../domaine/montants";
import { etatDemande } from "../../domaine/operations";
import { nomComplet } from "../../domaine/membre";
import { peutApprouverAnnulation, peutSaisirFinances, peutVoirDons, peutVoirPaie, type Utilisateur } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { agir } from "../../donnees/assistance";
import { ajouterPiece, lirePiece, payerDepense, type NatureDePiece } from "../../donnees/depenses";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { deciderAnnulationFinance } from "../../donnees/operations";
import { useAgents } from "../../donnees/suivi";
import { BoutonPhoto, CadreFinances, DemanderAnnulation, depensesEtats, equivalent, Fractionnement, nomDeRubrique, OptionsDeCompte, SommeDisponible, useDisponible, useTaux, type Finances } from "./commun";

export const AApprouver = () => <CadreFinances titre="Dépenses à approuver" chemin="/finances/approbations">{(f) => <Contenu f={f} />}</CadreFinances>;

export const CLASSES: Record<EtatDepense, string> = { a_approuver: "warn", au_president: "warn", approuvee: "ok", rejetee: "bad", payee: "ok", a_regulariser: "bad", annulee: "" };

const TRAITEES = 30;

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const seuils = useSeuils();
  const lignes = depensesEtats(f);
  // Le nom du bénéficiaire d'une avance n'est montré qu'aux personnes qui voient les agents.
  const a = useAgents(peutVoirPaie(u) && lignes.some((l) => l.d.rubrique === "avance"));
  const avance = (id: string) => a?.avances.find((x) => x.id === id);
  const pourLui = (x: Utilisateur, id: string) => !!avance(id) && a!.agents_comptes.some((c) => c.id === x.uid && c.agentId === avance(id)!.agentId);
  const beneficiaire = (d: Depense) => {
    const agent = a?.agents.find((x) => x.id === avance(d.id)?.agentId);
    return agent ? nomComplet(agent) : d.beneficiaire;
  };
  const attente = lignes.filter((l) => l.etat === "a_approuver" || l.etat === "au_president" || (l.etat === "a_regulariser" && !l.decision));
  const aPayer = lignes.filter((l) => l.etat === "approuvee");
  const faites = [...lignes.filter((l) => l.etat === "a_regulariser" && l.decision), ...lignes.filter((l) => ["payee", "rejetee", "annulee"].includes(l.etat)).slice(0, TRAITEES)];
  const demandes = f.demandes_finances.filter((x) => etatDemande(x, f.decisions_finances.find((y) => y.id === x.id)) === "demande");
  const { liste: dons } = useListe<Don>(peutVoirDons(u) && demandes.some((x) => x.cible === "dons") ? "dons" : null);
  const don = (x: { id: string; cible: string }) => (x.cible === "dons" ? dons?.find((y) => y.id === x.id) : undefined);
  const absence = useAbsence();
  const argent = useDisponible(f);
  // Annuler une entrée d'un compte spécial ne doit pas le rendre négatif : l'argent a pu être dépensé.
  const manque = (x: { id: string; cible: string }) => {
    const entree = x.cible === "mouvements" ? f.mouvements.find((m) => m.id === x.id) : undefined;
    const recette = x.cible === "ecritures" ? f.ecritures.find((e) => e.id === x.id && e.type === "recette") : undefined;
    const compte = entree?.vers ?? recette?.compte;
    return !!compte && estSpecial(compte) && argent.disponible(compte) < (entree?.montantVers ?? recette!.montant);
  };
  // L'annulation d'un reversement remettrait de l'argent sur un compte fermé, qui ne se rouvre pas.
  const ferme = (x: { id: string; cible: string }) => {
    const de = x.cible === "mouvements" ? f.mouvements.find((m) => m.id === x.id)?.de : undefined;
    return !!de && estSpecial(de) && !f.comptes.some((c) => c.id === de && c.actif);
  };
  const detail = (d: Depense) => [nomDeRubrique(f, d.rubrique), d.devise === "USD" ? "dollars" : "francs", beneficiaire(d) && `payé à ${beneficiaire(d)}`].filter(Boolean).join(" · ");
  const objet = (id: string, cible: string) => {
    if (cible === "depenses") { const d = f.depenses.find((x) => x.id === id); return d && `${d.libelle}, ${formatMontant(d.montant, d.devise)}`; }
    if (cible === "mouvements") { const m = f.mouvements.find((x) => x.id === id); return m && `${nomDuCompte(m.de)} vers ${nomDuCompte(m.vers).toLowerCase()}, ${formatMontant(m.montantDe, deviseDuCompte(m.de))}`; }
    if (cible === "dons") { const d = don({ id, cible }); return d ? `Don ${numeroDeDon(d)}, ${nomDuDonateur(d)}, ${texteDuDon(d)}` : "Don"; }
    const e = f.ecritures.find((x) => x.id === id);
    return e && `${e.libelle}, ${formatMontant(e.montant, e.devise)}`;
  };

  return (
    <>
      <div className="al info">Jusqu'à {texteDesSeuils(seuils)} : le Directeur exécutif approuve. Au-dessus : avis du Directeur, puis approbation du Président. Aucune dépense n'est payée avant cette approbation.</div>
      <h2>En attente ({attente.length})</h2>
      {!attente.length && <div className="card">Aucune dépense en attente.</div>}
      <div className="trois">
        {attente.map(({ d, avis, decision, etat }) => {
          const haut = auDessus(d.cents, seuils);
          return (
            <div className="card" key={d.id}>
              <Entete d={d} detail={detail(d)} />
              <span className={`tag ${CLASSES[etat]}`} style={{ alignSelf: "flex-start" }}>{ETATS_DEPENSE[etat]}</span>
              {d.devise === "CDF" && <Equivalence d={d} ecritures={f.ecritures} />}
              <EtapesDuCircuit piece haut={haut} avis={avis} decision={decision} derniere={{ nom: "Paiement par le comptable", fait: false }} />
              <SuiteDuCircuit avis={avis} decision={decision} />
              <Fractionnement f={f} d={d} />
              <Justificatif d={d} />
              <NotesAssistance objet={`depenses/${d.id}`} dans={f.assistances} />
              <ActionsDuCircuit objet={{ genre: "depenses", id: d.id, nom: `dépense ${d.numero}`, auteur: d.saisiPar }} haut={haut} avis={avis} decision={decision} auteurs={[d.saisiPar, d.pour]} delegations={f.delegations} cents={d.cents} concerne={(x) => pourLui(x, d.id)} />
            </div>
          );
        })}
      </div>

      {aPayer.length > 0 && (
        <>
          <h2>Approuvées, à payer ({aPayer.length})</h2>
          <div className="trois">
            {aPayer.map(({ d, avis, decision }) => (
              <div className="card" key={d.id}>
                <Entete d={d} detail={detail(d)} />
                <SuiteDuCircuit avis={avis} decision={decision} />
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
          {absence.champ}
          <div className="trois">
            {demandes.map((x) => (
              <div className="card" key={x.id}>
                <h2 className="petit">{objet(x.id, x.cible) ?? "Opération"}</h2>
                <p>Motif : {x.motif}</p>
                <p className="note">Demandée par {x.demandeeParNom}, le {formatDate(aujourdhui(new Date(x.le)))}.</p>
                {manque(x) && <div className="al warn">Cet argent est déjà dépensé : le compte spécial passerait sous zéro. Annulez d'abord la dépense.</div>}
                {ferme(x) && <div className="al warn">Le compte spécial d'où venait cet argent est fermé. Refusez l'annulation.</div>}
                {/* Sans le don, son reçu public ne serait pas marqué annulé. */}
                {(x.cible !== "dons" || don(x)) && !manque(x) && peutApprouverAnnulation(u, x.demandeePar, x.pour) && (
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn" disabled={ferme(x)} onClick={() => absence.manque() || agir(u, (y) => peutApprouverAnnulation(y, x.demandeePar, x.pour), () => x.cible === "dons" ? (deciderAnnulationFinance(u, x, true, don(x)!.codePublic), annoncer("Annulation approuvée.")) : (deciderAnnulationFinance(u, x, true), annoncer("Annulation approuvée.")))}>Approuver l'annulation</button>
                    <button type="button" className="btn s" onClick={() => absence.manque() || agir(u, (y) => peutApprouverAnnulation(y, x.demandeePar, x.pour), () => { deciderAnnulationFinance(u, x, false); annoncer("Annulation refusée. L'opération reste enregistrée."); })}>Refuser l'annulation</button>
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
        {faites.map(({ d, avis, decision, etat }) => (
          <div className="ligne8" key={d.id}>
            <div className="mt"><b>{d.libelle}</b><span className="num">{formatMontant(d.montant, d.devise)}</span></div>
            <div className="row" style={{ gap: 8 }}>
              <span className={`tag ${CLASSES[etat]}`}>{etat === "payee" ? "Approuvée et payée" : ETATS_DEPENSE[etat]}</span>
              {(etat === "a_regulariser" || etat === "payee") && <DemanderAnnulation f={f} cible="depenses" id={d.id} resume={d.numero} />}
            </div>
            <SuiteDuCircuit avis={avis} decision={decision} />
            <NotesAssistance objet={`depenses/${d.id}`} dans={f.assistances} />
            {etat === "a_regulariser" && <p className="note">Quand l'argent revient en caisse, demandez l'annulation de cette dépense.</p>}
          </div>
        ))}
      </div>
      <p className="note">Les rémunérations suivent le même circuit, sur la liste de paie.</p>
    </>
  );
}

export const Entete = ({ d, detail }: { d: Depense; detail: string }) => (
  <>
    <div className="mt"><h2 className="petit">{d.libelle}</h2><b className="num">{formatMontant(d.montant, d.devise)}</b></div>
    <div className="note">{detail}</div>
    <div className="note">N° {d.numero}, saisie par {d.saisiParNom}, le {formatDate(d.date)}</div>
  </>
);

export function Justificatif({ d }: { d: Depense }) {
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
      {image === null && nature === "facture" && peutAjouter && <BoutonPhoto texte={`Ajouter la photo : ${nom.toLowerCase()}`} reduire={reduireSouche} choisie={(x) => { ajouterPiece(u, d, x); setImage(x); }} />}
    </>
  );
}

/** `direct` : formulaire déjà ouvert, avec son propre message à la fin. */
export function Paiement({ f, d, direct = false, fini }: { f: Finances; d: Depense; direct?: boolean; fini?: () => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const comptes = comptesDePaiement(f.comptes, f.comptes_speciaux, d.devise, d.projetId);
  const [ouvert, setOuvert] = useState(direct);
  const [compte, setCompte] = useState<CompteId>(comptes[0] ?? (d.devise === "USD" ? "caisse_usd" : "caisse_cdf"));
  const [date, setDate] = useState(jour);
  const [erreur, setErreur] = useState("");
  const t = useTaux(f);
  const argent = useDisponible(f);

  function payer() {
    const s = { compte, taux: t.taux, tauxConfirme: t.confirme, date };
    const motifs = [...controlerPaiement(s, d, "approuvee", jour), ...(argent.disponible(compte) < d.montant ? ["Solde insuffisant sur ce compte."] : [])];
    if (motifs.length) return setErreur(motifs.join(" "));
    payerDepense(u, d, s);
    if (!direct) annoncer(`Paiement enregistré : ${d.libelle}, ${formatMontant(d.montant, d.devise)}.`);
    fini?.();
  }

  if (!ouvert) return <button type="button" className="btn" onClick={() => setOuvert(true)}>Payer</button>;
  return (
    <div className="col" style={{ gap: 10 }}>
      <label className="f">Compte de paiement<select value={compte} onChange={(e) => { setCompte(e.target.value as CompteId); setErreur(""); }}><OptionsDeCompte comptes={comptes} disponible={argent.disponible} /></select></label>
      <SommeDisponible d={argent} compte={compte} />
      <span className="note">Seuls les comptes dans la devise de la dépense sont proposés. Un compte lié à un autre projet n'apparaît pas.</span>
      <label className="f">Date du paiement<input type="date" max={jour} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      {t.champ}
      <span className="note num">Équivalent : {equivalent(d.montant, d.devise, t.taux)}</span>
      {t.confirmation}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <button type="button" className="btn" onClick={payer}>Enregistrer le paiement</button>
    </div>
  );
}
