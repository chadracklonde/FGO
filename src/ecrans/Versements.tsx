import { useMemo, useState } from "react";
import { NotesAssistance } from "../composants/Assistance";
import { useAbsence } from "../composants/Absence";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { effetDeLAnnulation, filtrerRecus, lireRecus, signataire, type FiltreRecus, type Recu } from "../domaine/annulations";
import { nomComplet } from "../domaine/membre";
import { aujourdhui, formatDate, moisDe } from "../domaine/mois";
import { peutApprouverAnnulation, peutDemanderAnnulation, type Utilisateur } from "../domaine/roles";
import { agir } from "../donnees/assistance";
import { useMagasin } from "../donnees/magasin";
import { approuverAnnulation, demanderAnnulation, refuserAnnulation } from "../donnees/versements";
import { ETATS } from "./Souches";

const PUCES: [FiltreRecus, string][] = [["tous", "Tous"], ["elec", "Électroniques"], ["carnet", "Carnet"], ["demande", "Annulation demandée"], ["annule", "Annulés"]];
const MOTIFS = ["Montant saisi par erreur", "Mauvais membre", "Taux de change erroné", "Versement saisi deux fois", "Écart avec la souche"];

const auteur = (r: Recu) => r.demande && `${r.demande.demandeeParNom}, ${formatDate(aujourdhui(new Date(r.demande.le)))}`;

export function Versements({ recherche = "" }: { recherche?: string }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const [q, setQ] = useState(recherche);
  const [filtre, setFiltre] = useState<FiltreRecus>("tous");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [fait, setFait] = useState("");

  const recus = useMemo(() => lireRecus(d), [d]);
  const membres = useMemo(() => new Map(d.membres.map((m) => [m.id, m])), [d.membres]);
  const lignes = filtrerRecus(recus, filtre, q, (id) => membres.get(id));
  const attente = recus.filter((r) => r.etat === "demande" && peutApprouverAnnulation(u, r.demande!.demandeePar, r.demande!.pour));
  const approbateur = peutApprouverAnnulation(u, "");
  const choisi = recus.find((r) => r.recuId === ouvert);

  const membreDe = (r: Recu) => membres.get(r.v.membreId);
  const nomDe = (r: Recu) => { const m = membreDe(r); return m ? nomComplet(m) : ""; };
  const motifDe = (r: Recu) => { const m = membreDe(r); return m ? d.motifDe(m, r.recuId) : r.v.type === "adhesion" ? "Adhésion" : "Cotisation"; };
  const effetDe = (r: Recu) => { const m = membreDe(r); return m ? effetDeLAnnulation(d.etat(m), d.etat(m, [], [r.recuId]), moisDe(aujourdhui())) : ""; };
  const peutDemander = (x: Utilisateur, r: Recu) => peutDemanderAnnulation(x, r.v.pour ?? r.v.encaissePar);
  const demandable = (r: Recu) => (r.etat === "valable" || r.etat === "refus") && peutDemander(u, r);
  const absence = useAbsence();
  const juger = (r: Recu, decider: () => void) => absence.manque() || agir(u, (x) => peutApprouverAnnulation(x, r.demande!.demandeePar, r.demande!.pour), decider);

  function approuver(r: Recu) {
    const m = membreDe(r);
    const carte = m && d.carteActive(m);
    approuverAnnulation(u, r.v, r.demande!, carte ? { code: carte.code, copie: d.copieDe(m, null, [], [r.recuId]) } : null);
    setFait(`Reçu ${r.v.numero} annulé. Il reste visible, barré ; la recette liée est annulée.`);
  }
  function refuser(r: Recu) {
    refuserAnnulation(u, r.v, r.demande!);
    setFait(`Demande refusée. Le reçu ${r.v.numero} reste valable.`);
  }
  const ouvrir = (r: Recu) => { setOuvert(r.recuId); setFait(""); };

  const mode = (r: Recu) => (r.carnet === null ? "Électronique" : `Carnet ${r.carnet}`);
  const souche = (r: Recu) => { const [texte, cls] = r.souche ? ETATS[r.souche] : ["envoyé ou imprimé", ""]; return <span className={`tag ${cls}`}>{texte}</span>; };
  const annulation = (r: Recu) => `Annulé : ${r.demande!.motif}. Demandé par ${auteur(r)}, approuvé ${signataire(r.decision)}.`;
  const refus = (r: Recu) => `Demande d'annulation refusée ${signataire(r.decision)}.`;
  const ticket = (r: Recu) => r.carnet === null && r.etat !== "annule" && <Lien a={`/ticket?recu=${r.recuId}`} className="lien">Ticket</Lien>;
  const barre = (r: Recu) => (r.etat === "annule" ? "raye" : "");

  return (
    <Coquille titre="Versements" chemin="/versements">
      {approbateur && (
        <section className="card" style={{ border: "2px solid #b98900" }} aria-label="Annulations à approuver">
          <h2>Annulations à approuver ({attente.length})</h2>
          {attente.length === 0 ? <p>Aucune demande en attente.</p> : absence.champ}
          {attente.map((r) => (
            <div className="col" style={{ gap: 6, borderTop: "1px solid #d3dfdc", paddingTop: 10 }} key={r.recuId}>
              <div className="dl"><span>Reçu</span><span className="num">{r.v.numero} · {formatDate(r.v.date)}</span></div>
              <div className="dl"><span>Membre</span><span>{nomDe(r)}</span></div>
              <div className="dl"><span>Somme</span><span className="num">{r.somme}</span></div>
              <div className="dl"><span>Versement</span><span>{motifDe(r)}</span></div>
              <div className="dl"><span>Raison</span><span>{r.demande!.motif}</span></div>
              <div className="dl"><span>Demandée par</span><span>{auteur(r)}</span></div>
              <div className="al warn">Si vous approuvez : {effetDe(r)} La recette liée est annulée aussi.</div>
              <div className="row"><button type="button" className="btn rouge" onClick={() => juger(r, () => approuver(r))}>Approuver l'annulation</button><button type="button" className="btn s" onClick={() => juger(r, () => refuser(r))}>Refuser</button></div>
            </div>
          ))}
        </section>
      )}
      <div className="card">
        <label className="f">Rechercher (membre, reçu, carnet)<input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="row">{PUCES.map(([k, t]) => <button key={k} type="button" className={`chip ${filtre === k ? "on" : ""}`} aria-pressed={filtre === k} onClick={() => setFiltre(k)}>{t}</button>)}</div>
        <strong className="num">{d.charge ? `${lignes.length} ${lignes.length > 1 ? "reçus affichés" : "reçu affiché"} sur ${recus.length}` : "Chargement des versements…"}</strong>
        <p className="note">Un reçu ne s'efface pas. Le comptable demande l'annulation avec un motif, le Directeur exécutif l'approuve (le secrétaire général en son absence). Le versement compte jusqu'à l'approbation.</p>
      </div>
      {fait && <div className="al ok" role="status">{fait}</div>}
      {choisi && demandable(choisi) && (
        <Demande
          key={choisi.recuId}
          r={choisi} membre={nomDe(choisi)} motif={motifDe(choisi)} effet={effetDe(choisi)}
          fermer={() => setOuvert(null)}
          envoyer={(motif) => agir(u, (x) => peutDemander(x, choisi), () => {
            demanderAnnulation(u, choisi.v, motif, (choisi.demande?.rang ?? 0) + 1);
            setOuvert(null);
            setFait(`Demande envoyée pour le reçu ${choisi.v.numero}. Le versement compte jusqu'à l'approbation.`);
          })}
        />
      )}

      <div className="liste-membres">
        {lignes.map((r) => (
          <div className="card" style={{ gap: 6 }} key={r.recuId}>
            <div className={`dl ${barre(r)}`} style={{ border: 0, padding: 0 }}><strong>{nomDe(r)}</strong><strong className="num">{r.somme}</strong></div>
            <div className={barre(r)}>{motifDe(r)}</div>
            <div className="note num">{formatDate(r.v.date)} · reçu {r.v.numero} · {mode(r)}</div>
            {r.etat === "annule" && <div className="al bad" style={{ fontSize: 14 }}>{annulation(r)}</div>}
            {r.etat === "refus" && <div className="note">{refus(r)}</div>}
            <NotesAssistance objet={`versements/${r.recuId}`} />
            {r.etat === "demande" && <div className="al warn" style={{ fontSize: 14 }}>Annulation demandée : {r.demande!.motif}. {auteur(r)}. Le versement compte encore.</div>}
            {r.etat !== "annule" && <div className="row" style={{ justifyContent: "space-between" }}>{souche(r)}<span className="row" style={{ gap: 6 }}>{ticket(r)}{demandable(r) && <button type="button" className="chip" onClick={() => ouvrir(r)}>Demander l'annulation</button>}</span></div>}
          </div>
        ))}
      </div>

      {lignes.length > 0 && (
        <table className="t table-membres">
          <thead>
            <tr>
              <th scope="col" style={{ width: "11%" }}>Date</th><th scope="col" style={{ width: "10%" }}>Reçu</th><th scope="col" style={{ width: "18%" }}>Membre</th><th scope="col" style={{ width: "27%" }}>Motif</th>
              <th scope="col" style={{ width: "12%" }}>Somme</th><th scope="col" style={{ width: "12%" }}>Mode</th><th scope="col" style={{ width: "10%" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((r) => (
              <tr key={r.recuId}>
                <td className={`num ${barre(r)}`}>{formatDate(r.v.date)}</td>
                <td className={`num ${barre(r)}`} style={{ whiteSpace: "nowrap" }}>{r.v.numero}</td>
                <td className={barre(r)}><Lien a={`/fiche?membre=${r.v.membreId}`} className="nom leger">{nomDe(r)}</Lien></td>
                <td>
                  <span className={barre(r)}>{motifDe(r)}</span>
                  {r.etat === "annule" && <div className="detail" style={{ color: "#8f1f14" }}>{annulation(r)}</div>}
                  {r.etat === "refus" && <div className="note">{refus(r)}</div>}
                  <NotesAssistance objet={`versements/${r.recuId}`} />
                  {r.etat === "demande" && <div className="detail" style={{ color: "#6b4700" }}><span className="tag warn">annulation demandée</span> {r.demande!.motif}. {auteur(r)}.</div>}
                </td>
                <td className={`num ${barre(r)}`}>{r.somme}</td>
                <td><span className={barre(r)}>{mode(r)}</span>{r.etat !== "annule" && <div>{souche(r)}</div>}</td>
                <td><span className="row" style={{ gap: 6 }}>{demandable(r) && <button type="button" className="chip" aria-label={`Demander l'annulation du reçu ${r.v.numero}`} onClick={() => ouvrir(r)}>Demander</button>}{ticket(r)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Coquille>
  );
}

/** Le formulaire s'ouvre en haut de la liste : l'écran y remonte. */
const montrer = (e: HTMLElement | null) => e?.scrollIntoView?.({ block: "center" });

function Demande({ r, membre, motif, effet, envoyer, fermer }: { r: Recu; membre: string; motif: string; effet: string; envoyer: (motif: string) => void; fermer: () => void }) {
  const [raison, setRaison] = useState("");
  const [detail, setDetail] = useState("");
  const [erreur, setErreur] = useState(false);

  return (
    <div className="card" style={{ border: "2px solid #8f1f14" }} ref={montrer}>
      <h2>Demander l'annulation du reçu {r.v.numero}</h2>
      <div className="dl"><span>Membre</span><span>{membre}</span></div>
      <div className="dl"><span>Somme</span><span className="num">{r.somme}</span></div>
      <div className="dl"><span>Motif du versement</span><span>{motif}</span></div>
      <div className="al warn">Le versement compte tant que la demande n'est pas approuvée. Après approbation : {effet} La recette liée est annulée aussi.</div>
      <label className="f">Motif de l'annulation *<select value={raison} onChange={(e) => { setRaison(e.target.value); setErreur(false); }}><option value="">Choisir</option>{MOTIFS.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="f">Précision<textarea rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
      {erreur && <div className="al bad" role="alert">Choisissez le motif de l'annulation.</div>}
      <div className="row">
        <button type="button" className="btn rouge" onClick={() => (raison ? envoyer(raison + (detail.trim() ? ` (${detail.trim()})` : "")) : setErreur(true))}>Envoyer la demande</button>
        <button type="button" className="btn s" onClick={fermer}>Fermer sans demander</button>
      </div>
    </div>
  );
}
