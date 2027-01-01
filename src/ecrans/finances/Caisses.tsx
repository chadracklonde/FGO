import { useState } from "react";
import { useAction } from "../../composants/action";
import { Lien } from "../../composants/Route";
import type { AppareilEnregistre } from "../../domaine/administration";
import { appareilsNonSynchronises, caissesACompter, controlerComptage, obstaclesALaCloture, souchesARegler } from "../../domaine/cloture";
import { deviseDuCompte, nomDuCompte, type CompteId } from "../../domaine/comptes";
import { decouvert } from "../../domaine/depenses";
import { soldes } from "../../domaine/livre";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { equivalentCents, formatCdf, formatMontant, lireMontant } from "../../domaine/montants";
import { controlerMouvement, estUnChange } from "../../domaine/operations";
import { peutCloturer, peutRegler, peutSaisirFinances } from "../../domaine/roles";
import { lireSouches } from "../../domaine/souches";
import { dernierTaux } from "../../domaine/versement";
import { useListe } from "../../donnees/administration";
import { cloturer, enregistrerComptage } from "../../donnees/finances";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerMouvement } from "../../donnees/operations";
import { CadreFinances, comptesActifs, DemanderAnnulation, depensesEtats, lireNombre, OptionsDeCompte, type Finances } from "./commun";
import { Reglages } from "./Reglages";

export const Caisses = () => <CadreFinances titre="Caisses et change" chemin="/finances/caisses">{(f) => <Contenu f={f} />}</CadreFinances>;

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const s = soldes(f.livre.lignes, f.comptes);
  return (
    <>
      <div className="kpi">
        {f.comptes.filter((c) => c.actif || s[c.id]).map((c) => <div key={c.id}><span className="note">{nomDuCompte(c.id)}</span><div className="big num">{formatMontant(s[c.id], deviseDuCompte(c.id))}</div></div>)}
      </div>
      <div className="cote">
        <div className="col">
          <Change f={f} soldesDuJour={s} />
          <Comptages f={f} />
        </div>
        <div className="col">
          <Cloture key={f.exercices.length} f={f} />
          {peutRegler(u) && <Reglages f={f} />}
        </div>
      </div>
    </>
  );
}

function Change({ f, soldesDuJour }: { f: Finances; soldesDuJour: Record<CompteId, number> }) {
  const { utilisateur: u, versements } = useMagasin();
  const jour = aujourdhui();
  const comptes = comptesActifs(f);
  const ancien = dernierTaux([...versements, ...f.ecritures]);
  const [de, setDe] = useState<CompteId>(comptes.find((c) => deviseDuCompte(c) === "CDF") ?? "caisse_cdf");
  const [vers, setVers] = useState<CompteId>(comptes.find((c) => deviseDuCompte(c) === "USD") ?? "caisse_usd");
  const [texte, setTexte] = useState("");
  const [tx, setTx] = useState(ancien ? String(ancien) : "");
  const [date, setDate] = useState(jour);
  const [avis, setAvis] = useState<{ cls: string; texte: string } | null>(null);
  const change = estUnChange({ de, vers });
  const taux = lireNombre(tx);
  const sorti = lireMontant(texte, deviseDuCompte(de));
  const entre = !sorti ? null : !change ? sorti : !(taux > 0) ? null : deviseDuCompte(de) === "CDF" ? equivalentCents(sorti, "CDF", taux) : Math.round((sorti * taux) / 100);

  function enregistrer() {
    const s = { de, vers, montantDe: sorti, montantVers: entre, taux, date, libelle: "" };
    const motifs = controlerMouvement(s, jour);
    if (motifs.length) return setAvis({ cls: "bad", texte: motifs.join(" ") });
    enregistrerMouvement(u, { ...s, montantDe: sorti!, montantVers: entre! });
    setTexte("");
    setAvis({ cls: "ok", texte: change ? "Change enregistré." : "Virement enregistré." });
  }

  const historique = [...f.mouvements].sort((a, b) => b.date.localeCompare(a.date) || (b.creeLe ?? 0) - (a.creeLe ?? 0)).slice(0, 10);
  const changer = <T,>(poser: (x: T) => void) => (x: T) => { poser(x); setAvis(null); };
  return (
    <div className="card">
      <h2>Change et virement entre deux caisses</h2>
      {peutSaisirFinances(u) && (
        <>
          <div className="g2 large">
            <label className="f">De<select value={de} onChange={(e) => changer(setDe)(e.target.value as CompteId)}><OptionsDeCompte comptes={comptes} /></select></label>
            <label className="f">Vers<select value={vers} onChange={(e) => changer(setVers)(e.target.value as CompteId)}><OptionsDeCompte comptes={comptes} /></select></label>
            <label className="f">Montant sorti ({deviseDuCompte(de)})<input inputMode="decimal" value={texte} onChange={(e) => changer(setTexte)(e.target.value)} /></label>
            <label className="f">{change ? "Taux obtenu" : "Taux du jour"} (1 USD = … CDF)<input inputMode="decimal" value={tx} onChange={(e) => changer(setTx)(e.target.value)} /></label>
            <label className="f">Date<input type="date" max={jour} value={date} onChange={(e) => changer(setDate)(e.target.value)} /></label>
          </div>
          <p className="num">Montant entré : <b>{entre ? formatMontant(entre, deviseDuCompte(vers)) : "—"}</b></p>
          {sorti !== null && decouvert(soldesDuJour[de], sorti) && <div className="al warn" role="status">Le montant dépasse le solde : {nomDuCompte(de).toLowerCase()}.</div>}
          {avis && <div className={`al ${avis.cls}`} role={avis.cls === "bad" ? "alert" : "status"}>{avis.texte}</div>}
          <button type="button" className="btn" onClick={enregistrer}>{change ? "Enregistrer le change" : "Enregistrer le virement"}</button>
        </>
      )}
      <p className="note">Un change n'est ni une recette ni une dépense.</p>
      <div>
        {historique.map((m) => (
          <div className="ligne8" key={m.id}>
            <div className="mt"><span>{nomDuCompte(m.de)} vers {nomDuCompte(m.vers).toLowerCase()}</span><span className="num">{formatDate(m.date)}</span></div>
            <span className="note num">{formatMontant(m.montantDe, deviseDuCompte(m.de))}{m.type === "change" && ` = ${formatMontant(m.montantVers, deviseDuCompte(m.vers))} au taux de ${formatCdf(m.taux).replace(" CDF", "")}`}</span>
            <div><DemanderAnnulation f={f} cible="mouvements" id={m.id} resume={`${m.type} du ${formatDate(m.date)}`} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Comptages({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const [compte, setCompte] = useState<CompteId>("caisse_usd");
  const [date, setDate] = useState(jour);
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  const devise = deviseDuCompte(compte);
  const liste = [...f.comptages].sort((a, b) => b.date.localeCompare(a.date) || b.le - a.le).slice(0, 5);

  function enregistrer() {
    const s = { compte, date, montant: lireMontant(texte, devise) };
    const motifs = controlerComptage(s, jour);
    if (motifs.length) return setErreur(motifs.join(" "));
    enregistrerComptage(u, { ...s, montant: s.montant! });
    setTexte("");
  }

  return (
    <div className="card">
      <h2>Caisses comptées</h2>
      {peutSaisirFinances(u) && (
        <>
          <div className="g3 fixe">
            <label className="f">Caisse comptée<select value={compte} onChange={(e) => setCompte(e.target.value as CompteId)}><OptionsDeCompte comptes={["caisse_usd", "caisse_cdf"]} /></select></label>
            <label className="f">À la fin du<input type="date" max={jour} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="f">Somme comptée ({devise})<input inputMode="decimal" value={texte} onChange={(e) => { setTexte(e.target.value); setErreur(""); }} /></label>
          </div>
          {erreur && <div className="al bad" role="alert">{erreur}</div>}
          <button type="button" className="btn s" onClick={enregistrer}>Enregistrer le comptage</button>
        </>
      )}
      <div>
        {liste.map((c) => {
          const ecart = c.montant - soldes(f.livre.lignes, f.comptes, { date: c.date })[c.compte];
          const d = deviseDuCompte(c.compte);
          return (
            <div className="inter" key={c.id}>
              <span>{nomDuCompte(c.compte)}, le {formatDate(c.date)} : <span className="num">{formatMontant(c.montant, d)}</span><br /><span className="note">Par {c.parNom}</span></span>
              <span className={`tag ${ecart ? "bad" : "ok"}`}>{ecart ? `Écart : ${ecart < 0 ? "− " : "+ "}${formatMontant(Math.abs(ecart), d)}` : "Juste"}</span>
            </div>
          );
        })}
        {!liste.length && <p className="note">Aucun comptage.</p>}
      </div>
    </div>
  );
}

function Cloture({ f }: { f: Finances }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const jour = aujourdhui();
  const courante = Number(jour.slice(0, 4));
  const close = (a: number) => f.exercices.some((e) => e.annee === a);
  const annees = [...new Set(f.livre.lignes.map((l) => l.annee))].sort();
  const annee = annees.find((a) => a < courante && !close(a)) ?? (close(courante - 1) ? courante : courante - 1);
  const { liste: appareils } = useListe<AppareilEnregistre>("appareils");
  const { lancer, attente, avis } = useAction();
  const [confirmer, setConfirmer] = useState(false);
  const [tx, setTx] = useState("");
  const fin = `${annee}-12-31`;
  const etats = depensesEtats(f).filter((x) => x.d.date <= fin);
  const souches = souchesARegler(lireSouches(d), annee);
  const sansDecision = etats.filter((x) => x.etat === "a_confirmer").length;
  const aRegulariser = etats.filter((x) => x.etat === "a_regulariser").length;
  const enAttente = d.saisies.filter((s) => s.etat === "attente").length;
  const absents = appareilsNonSynchronises(appareils ?? [], annee);
  const caisses = caissesACompter({ annee, lignes: f.livre.lignes, comptes: f.comptes, comptages: f.comptages });
  const obstacles = obstaclesALaCloture({
    annee, jour, exercices: f.exercices, anneesAvecLignes: annees, depensesSansDecision: sansDecision, depensesARegulariser: aRegulariser, saisiesEnAttente: enAttente, souches, appareils: absents, caisses,
  });
  const points: [nom: string, reste: string][] = [
    ["Souches photographiées et vérifiées", souches ? `${souches} à traiter` : ""],
    ["Dépenses payées approuvées ou rejetées", sansDecision ? `${sansDecision} en attente` : ""],
    ["Dépenses rejetées régularisées", aRegulariser ? `${aRegulariser} à régulariser` : ""],
    ["Saisies de tous les appareils envoyées", [enAttente && `${enAttente} sur cet appareil`, !appareils ? "lecture des appareils…" : absents.length && `pas synchronisé depuis la fin de ${annee} : ${absents.join(", ")}`].filter(Boolean).join(" ; ")],
    ["Caisses comptées et justes", caisses.length ? `à compter : ${caisses.map(nomDuCompte).join(" ; ")}` : ""],
  ];
  const autres = obstacles.filter((o) => /terminée|d'abord/.test(o));
  const taux = lireNombre(tx);
  const bloque = obstacles.length > 0 || !appareils || !d.enLigne || attente;
  const derniere = [...f.exercices].sort((a, b) => b.annee - a.annee)[0];

  return (
    <div className="card">
      <h2>Clôture de l'année {annee}</h2>
      <div>{points.map(([nom, reste]) => <div className="inter" key={nom}><span>{nom}</span><span className={`tag ${reste ? "warn" : "ok"}`}>{reste || "Réglé"}</span></div>)}</div>
      {autres.map((o) => <div className="al info" key={o}>{o}</div>)}
      {peutCloturer(u) ? (
        <>
          <label className="f">Taux de clôture au {formatDate(fin)} (1 USD = … CDF)<input inputMode="decimal" value={tx} onChange={(e) => setTx(e.target.value)} /></label>
          {confirmer && (
            <div className="al warn">
              Après la clôture, l'année {annee} ne se modifie plus et les soldes sont reportés sur {annee + 1}.
              <div className="row" style={{ gap: 8, marginTop: 8 }}>
                <button type="button" className="btn" disabled={bloque} onClick={() => void lancer(() => cloturer(u, annee, soldes(f.livre.lignes, f.comptes, { annee }), taux, obstacles), `Année ${annee} close. Soldes reportés au 01/01/${annee + 1}.`).then(() => setConfirmer(false))}>Clôturer définitivement</button>
                <button type="button" className="btn s" onClick={() => setConfirmer(false)}>Renoncer</button>
              </div>
            </div>
          )}
          {avis}
          <button type="button" className="btn" disabled={bloque || !(taux > 0) || confirmer} onClick={() => setConfirmer(true)}>Clôturer {annee}</button>
          {!d.enLigne && <p className="note">La clôture demande internet.</p>}
        </>
      ) : <p className="note">L'année est close par le super admin, une fois chaque point réglé.</p>}
      <p className="note">La clôture reste bloquée tant qu'un point n'est pas réglé.</p>
      {derniere && <div className="al ok">Année {derniere.annee} close le {formatDate(aujourdhui(new Date(derniere.le)))}. <Lien a="/finances/etats">Préparer les états annuels</Lien></div>}
    </div>
  );
}
