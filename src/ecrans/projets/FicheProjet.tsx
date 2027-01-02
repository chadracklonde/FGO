import { useEffect, useRef, useState } from "react";
import { telecharger } from "../../composants/partage";
import { texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { Lien } from "../../composants/Route";
import type { Avis, DecisionDuCircuit, Delegation } from "../../domaine/circuit";
import { nommerComptes } from "../../domaine/comptes";
import type { CompteSpecial } from "../../domaine/comptes-speciaux";
import type { Controle } from "../../domaine/controle";
import type { Depense } from "../../domaine/depenses";
import { depensesDuProjet, nomDePeriode, tableurDesDepenses } from "../../domaine/depenses-projet";
import type { Ecriture, Mouvement } from "../../domaine/livre";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatMontant, formatUsd, lireMontant } from "../../domaine/montants";
import { equivalent, lireNombre } from "../finances/commun";
import { controlerProjet, etatActivite, ETATS_PROJET, lireBudgetProjet, resultat, totalPrevu, type Activite, type DemandeDeFinancement, type EtatProjet, type Indicateur, type Mesure, type Projet, type ValidationActivite } from "../../domaine/projets";
import { nomDeFichier, periodesDeRapport, type Rapport, type Reception } from "../../domaine/rapports";
import { peutTenirProjets, peutVoirControle, peutVoirFinances, peutVoirProjets } from "../../domaine/roles";
import { lireEntier } from "../../domaine/social";
import type { Devise } from "../../domaine/types";
import { useListe } from "../../donnees/administration";
import { agir, auNom } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { ajouterMesure, demanderFinancement, enregistrerActivite, enregistrerIndicateur, enregistrerProjet, transmettreRapport, validerActivite } from "../../donnees/projets";
import { DepensesImprimees, Reversements, TableDesDepenses } from "../../impressions/Depenses";
import { imprimer } from "../../impressions/imprimer";
import { Cadre, EtatDeValidation, leJour, Ligne, Puces, SuiteDeValidation, useChamps, useMessage, Valider } from "../modules/commun";
import { Chiffrage, DepensesDeLaPeriode, RapportsTransmis, telechargerRapport } from "../modules/Rapports";
import { Financement } from "./Financement";
import { CLASSES_PROJET, imputeAu, useImputees, useReversements, voitDepenses } from "./Projets";

export function FicheProjet({ id }: { id: string | null }) {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirProjets(u);
  const { liste } = useListe<Projet>(ouvert ? "projets" : null);
  return (
    <Cadre titre="Fiche d'un projet" chemin="/projets/fiche" ouvert={ouvert} donnees={liste ?? null}>
      {(projets) => {
        const p = projets.find((x) => x.id === id);
        return p ? <Contenu key={p.id} p={p} /> : <div className="card">Choisissez un projet dans <Lien a="/projets">la liste</Lien>.</div>;
      }}
    </Cadre>
  );
}

type Onglet = "budget" | "activites" | "indicateurs" | "depenses" | "financement" | "rapport";

function Contenu({ p }: { p: Projet }) {
  const { utilisateur: u } = useMagasin();
  const [onglet, setOnglet] = useState<Onglet>("budget");
  const [corrige, setCorrige] = useState(false);
  const imputees = useImputees(u);
  const { liste: activites = [] } = useListe<Activite>("activites");
  const { liste: validations = [] } = useListe<ValidationActivite>("validations_activites");
  const { liste: indicateurs = [] } = useListe<Indicateur>("indicateurs");
  const { liste: mesures = [] } = useListe<Mesure>("mesures");
  const { liste: demandees } = useListe<Depense>(voitDepenses(u) ? "depenses" : null, undefined, undefined, "projets");
  // Un compte spécial s'affiche par son nom chez qui lit les finances, et par son type chez le chargé des projets.
  const { liste: speciaux } = useListe<CompteSpecial>(peutVoirFinances(u) ? "comptes_speciaux" : null);
  nommerComptes(speciaux ?? []);
  const reversements = useReversements(u);
  const payees = imputees && demandees && reversements ? { imputees, demandees, reversements } : null;
  const tient = peutTenirProjets(u);
  const siennes = activites.filter((a) => a.projetId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const siens = indicateurs.filter((i) => i.projetId === p.id);
  const depense = imputees && imputeAu(p.id, imputees);
  return (
    <>
      <div className="card">
        <div className="mt"><h2>{p.nom}</h2><span className={`tag ${CLASSES_PROJET[p.etat]}`}>{ETATS_PROJET[p.etat]}</span></div>
        {p.objectif && <p>{p.objectif}</p>}
        <Ligne nom="Responsable">{p.responsable}</Ligne>
        <Ligne nom="Période">Du {formatDate(p.debut)}{p.fin && ` au ${formatDate(p.fin)}`}</Ligne>
        <Ligne nom="Budget prévu"><span className="num">{formatUsd(totalPrevu(p.budget))}</span></Ligne>
        {depense !== null && <Ligne nom="Dépenses imputées"><span className="num">{formatUsd(depense)}</span></Ligne>}
        {p.bilan && <Ligne nom="Bilan">{p.bilan}</Ligne>}
        {tient && !corrige && <button type="button" className="btn s" onClick={() => setCorrige(true)}>Modifier le projet</button>}
        {corrige && <Modifier p={p} fini={() => setCorrige(false)} />}
      </div>
      <Puces nom="Parties du projet" actif={onglet} choisir={setOnglet} choix={[["budget", "Budget prévisionnel"], ["activites", "Activités"], ["indicateurs", "Indicateurs"], ...(voitDepenses(u) ? [["depenses", "Dépenses"] as const] : []), ["financement", "Financement"], ["rapport", "Rapport technique"]] as const} />
      {onglet === "budget" && <Budget key={JSON.stringify(p.budget)} p={p} />}
      {onglet === "activites" && <Activites p={p} liste={siennes} validations={validations} />}
      {onglet === "indicateurs" && <Indicateurs p={p} liste={siens} mesures={mesures} />}
      {onglet === "depenses" && <Depenses p={p} payees={payees} />}
      {onglet === "financement" && <Financements p={p} />}
      {onglet === "rapport" && <Technique p={p} payees={payees} chiffres={{
        "Budget prévu": formatUsd(totalPrevu(p.budget)),
        ...(depense !== null ? { "Dépenses imputées": formatUsd(depense) } : {}),
        "Activités validées": siennes.filter((a) => etatActivite(a, validations.find((v) => v.id === a.id)) === "validee").length,
        ...Object.fromEntries(siens.slice(0, 30).map((i) => [i.nom, atteint(i, mesures)])),
      }} />}
    </>
  );
}

const atteint = (i: Indicateur, mesures: Mesure[]) => `${resultat(i, mesures).valeur ?? 0} sur ${i.cible}${i.unite && ` ${i.unite}`}`;

function Modifier({ p, fini }: { p: Projet; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ nom: p.nom, objectif: p.objectif, responsable: p.responsable, debut: p.debut, fin: p.fin ?? "", etat: p.etat as string, bilan: p.bilan }, message.effacer);
  function enregistrer() {
    const x = { nom: s.nom.trim(), objectif: s.objectif.trim(), responsable: s.responsable.trim(), debut: s.debut, fin: s.fin || null, etat: s.etat as EtatProjet, bilan: s.bilan.trim(), budget: p.budget };
    if (message.refuser(controlerProjet(x))) return;
    enregistrerProjet(u, x, p);
    fini();
  }
  return (
    <div className="encart col">
      <label className="f">Nom<input maxLength={300} {...lier("nom")} /></label>
      <label className="f">Objectif<textarea maxLength={4000} {...lier("objectif")} /></label>
      <div className="g2 large">
        <label className="f">Responsable<input maxLength={300} {...lier("responsable")} /></label>
        <label className="f">État<select {...lier("etat")}>{Object.entries(ETATS_PROJET).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Début<input type="date" {...lier("debut")} /></label>
        <label className="f">Fin<input type="date" min={s.debut} {...lier("fin")} /></label>
      </div>
      <label className="f">Bilan<textarea maxLength={4000} {...lier("bilan")} /></label>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={enregistrer}>Enregistrer</button><button type="button" className="btn s" onClick={fini}>Renoncer</button></div>
    </div>
  );
}

const texteDe = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

function Budget({ p }: { p: Projet }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const [lignes, setLignes] = useState(() => p.budget.map((l) => ({ libelle: l.libelle, montant: texteDe(l.cents) })));
  if (!peutTenirProjets(u)) return (
    <div className="card">
      <h2 className="petit">Budget prévisionnel</h2>
      {!p.budget.length && <p>Aucune ligne.</p>}
      {p.budget.map((l, i) => <Ligne key={i} nom={l.libelle}><span className="num">{formatUsd(l.cents)}</span></Ligne>)}
      <Ligne nom={<b>Total prévu</b>}><b className="num">{formatUsd(totalPrevu(p.budget))}</b></Ligne>
    </div>
  );
  const poser = (i: number, x: Partial<(typeof lignes)[number]>) => { setLignes(lignes.map((l, j) => (j === i ? { ...l, ...x } : l))); message.effacer(); };
  const lu = lireBudgetProjet(lignes);
  function enregistrer() {
    if (message.refuser(lu.motifs)) return;
    const { id: _id, creePar: _par, creeLe: _le, ...reste } = p;
    enregistrerProjet(u, { ...reste, budget: lu.lignes }, p);
    message.ok("Budget prévisionnel enregistré.");
  }
  return (
    <div className="card">
      <h2 className="petit">Budget prévisionnel</h2>
      {lignes.map((l, i) => (
        <div className="g2 large" key={i}>
          <label className="f">Ligne {i + 1}<input maxLength={300} value={l.libelle} onChange={(e) => poser(i, { libelle: e.target.value })} /></label>
          <label className="f">Montant {i + 1} ($)<input inputMode="decimal" value={l.montant} onChange={(e) => poser(i, { montant: e.target.value })} /></label>
        </div>
      ))}
      {lignes.length < 100 && <button type="button" className="btn s" onClick={() => setLignes([...lignes, { libelle: "", montant: "" }])}>Ajouter une ligne</button>}
      <Ligne nom={<b>Total prévu</b>}><b className="num">{formatUsd(totalPrevu(lu.lignes))}</b></Ligne>
      {message.affiche}
      <button type="button" className="btn" onClick={enregistrer}>Enregistrer le budget</button>
      <p className="note">Une ligne vidée disparaît. Le budget prévisionnel n'autorise aucune dépense : chaque dépense passe par le circuit.</p>
    </div>
  );
}

function Activites({ p, liste, validations }: { p: Projet; liste: Activite[]; validations: ValidationActivite[] }) {
  const { utilisateur: u } = useMagasin();
  const tient = peutTenirProjets(u);
  const [reprise, setReprise] = useState<Activite | null>(null);
  const message = useMessage();
  return (
    <div className="cote">
      <div className="col">
        {message.affiche}
        {!liste.length && <div className="card">Aucune activité.</div>}
        {liste.map((a) => {
          const v = validations.find((x) => x.id === a.id);
          const etat = etatActivite(a, v);
          return (
            <div className="card" key={a.id}>
              <div className="mt"><h2 className="petit">{a.titre}</h2><EtatDeValidation etat={etat} /></div>
              <p className="note">{[formatDate(a.date), a.lieu, a.parNom].filter(Boolean).join(", ")}</p>
              {a.compteRendu && <p>{a.compteRendu}</p>}
              {etat !== "a_valider" && <SuiteDeValidation v={v} />}
              {etat === "a_valider" && <Valider remplacable permis={(x) => x.role === "directeur" || x.role === "secretaire_general"} auteurs={[a.par]} objet={a.titre} decider={(oui, motif) => { validerActivite(u, a, oui, motif, auNom(u).role === "directeur" ? "directeur" : "absence"); message.ok(oui ? "Activité validée." : "Activité renvoyée."); }} />}
              {etat === "renvoyee" && tient && <button type="button" className="btn s" aria-label={`Corriger : ${a.titre}`} onClick={() => setReprise(a)}>Corriger</button>}
            </div>
          );
        })}
      </div>
      {tient && <SaisieActivite key={`${reprise?.id}_${liste.length}`} projetId={p.id} avant={reprise} fini={() => { setReprise(null); message.ok("Activité soumise au Directeur exécutif."); }} />}
    </div>
  );
}

function SaisieActivite({ projetId, avant, fini }: { projetId: string; avant: Activite | null; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const { s, lier, vider } = useChamps({ titre: avant?.titre ?? "", date: avant?.date ?? jour, lieu: avant?.lieu ?? "", compteRendu: avant?.compteRendu ?? "" }, message.effacer);
  function soumettre() {
    if (message.refuser([...(s.titre.trim() ? [] : ["Décrivez l'activité."]), ...(!s.date || s.date > jour ? ["La date est à corriger."] : [])])) return;
    enregistrerActivite(u, { projetId, titre: s.titre.trim(), date: s.date, lieu: s.lieu.trim(), compteRendu: s.compteRendu.trim() }, avant ?? undefined);
    vider();
    fini();
  }
  return (
    <div className="card">
      <h2 className="petit">{avant ? "Corriger l'activité" : "Nouvelle activité"}</h2>
      <label className="f">Activité réalisée<input maxLength={300} {...lier("titre")} /></label>
      <div className="g2 large">
        <label className="f">Date<input type="date" max={jour} {...lier("date")} /></label>
        <label className="f">Lieu<input maxLength={300} {...lier("lieu")} /></label>
      </div>
      <label className="f">Compte rendu<textarea maxLength={4000} rows={4} {...lier("compteRendu")} /></label>
      {message.affiche}
      <button type="button" className="btn" onClick={soumettre}>Enregistrer et soumettre au Directeur</button>
    </div>
  );
}

function Indicateurs({ p, liste, mesures }: { p: Projet; liste: Indicateur[]; mesures: Mesure[] }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier, vider } = useChamps({ nom: "", unite: "", cible: "" }, message.effacer);
  const tient = peutTenirProjets(u);
  function ajouter() {
    const cible = lireEntier(s.cible);
    if (message.refuser([...(s.nom.trim() ? [] : ["Nommez l'indicateur."]), ...(cible ? [] : ["Indiquez la cible."])])) return;
    enregistrerIndicateur(u, { projetId: p.id, nom: s.nom.trim(), unite: s.unite.trim(), cible: cible! });
    vider();
    message.ok("Indicateur ajouté.");
  }
  return (
    <div className="cote">
      <div className="card">
        <h2 className="petit">Indicateurs et résultats</h2>
        {!liste.length && <p>Aucun indicateur.</p>}
        {liste.map((i) => (
          <div className="ligne8" key={i.id}>
            <div className="mt"><b>{i.nom}</b><span className="num">{atteint(i, mesures)}</span></div>
            <div className="bar"><i style={{ width: `${Math.min(100, Math.round(resultat(i, mesures).part * 100))}%` }} /></div>
            {tient && <NouvelleMesure i={i} />}
          </div>
        ))}
      </div>
      {tient && (
        <div className="card">
          <h2 className="petit">Nouvel indicateur</h2>
          <label className="f">Indicateur<input maxLength={300} {...lier("nom")} /></label>
          <div className="g2 large">
            <label className="f">Cible<input inputMode="numeric" {...lier("cible")} /></label>
            <label className="f">Unité, facultatif<input maxLength={300} {...lier("unite")} /></label>
          </div>
          {message.affiche}
          <button type="button" className="btn" onClick={ajouter}>Ajouter l'indicateur</button>
        </div>
      )}
    </div>
  );
}

function NouvelleMesure({ i }: { i: Indicateur }) {
  const { utilisateur: u } = useMagasin();
  const [valeur, setValeur] = useState("");
  const message = useMessage();
  function ajouter() {
    const v = valeur.trim() ? lireEntier(valeur) : null;
    if (message.refuser(v === null ? ["Saisissez un nombre entier."] : [])) return;
    ajouterMesure(u, i, { date: aujourdhui(), valeur: v! });
    setValeur("");
    message.ok("Résultat ajouté.");
  }
  return (
    <>
      <label className="f">Nouveau résultat : {i.nom}<input inputMode="numeric" value={valeur} onChange={(e) => { setValeur(e.target.value); message.effacer(); }} /></label>
      {message.affiche}
      <button type="button" className="btn s" aria-label={`Ajouter le résultat : ${i.nom}`} onClick={ajouter}>Ajouter le résultat</button>
    </>
  );
}

interface Payees {
  imputees: Ecriture[];
  reversements: Mouvement[];
  demandees: Depense[];
}

function Depenses({ p, payees }: { p: Projet; payees: Payees | null }) {
  const { association } = useMagasin();
  const [periode, setPeriode] = useState({ de: "", a: "" });
  const [impression, setImpression] = useState(false);
  const papier = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!impression) return;
    imprimer(papier.current!, "size:A4;margin:12mm");
    setImpression(false);
  }, [impression]);
  if (!payees) return <div className="card">Chargement des dépenses.</div>;
  const r = depensesDuProjet(p.id, payees.imputees, payees.demandees, periode, payees.reversements);
  const nom = nomDeFichier(`depenses ${p.nom}`, [periode.de, periode.a].filter(Boolean).join(" ")).replace(/html$/, "csv");
  return (
    <div className="card">
      <h2 className="petit">Dépenses imputées au projet</h2>
      <div className="g2 large">
        <label className="f">Du<input type="date" max={periode.a || undefined} value={periode.de} onChange={(e) => setPeriode({ ...periode, de: e.target.value })} /></label>
        <label className="f">Au<input type="date" min={periode.de || undefined} value={periode.a} onChange={(e) => setPeriode({ ...periode, a: e.target.value })} /></label>
      </div>
      <p className="note">Sans date, toutes les dépenses payées.</p>
      {r.lignes.length ? <div className="defile"><TableDesDepenses r={r} /></div> : <p>Aucune dépense payée.</p>}
      <div className="dl"><b>Total</b><b className="num">{formatUsd(r.cents)}</b></div>
      <Reversements r={r} />
      {r.lignes.length + r.reversements!.length > 0 && (
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn s" onClick={() => telecharger(nom, tableurDesDepenses(r), "text/csv;charset=utf-8")}>Exporter vers un tableur</button>
          <button type="button" className="btn s" onClick={() => setImpression(true)}>Document à imprimer (PDF)</button>
        </div>
      )}
      {impression && <div hidden><div ref={papier}><DepensesImprimees association={association} projet={p.nom} periode={nomDePeriode(periode)} r={r} jour={formatDate(aujourdhui())} /></div></div>}
      <p className="note">Consultation seule. Les écritures sont tenues par le comptable. Le taux et le compte sont ceux du paiement.</p>
    </div>
  );
}

function Financements({ p }: { p: Projet }) {
  const { utilisateur: u } = useMagasin();
  const seuils = useSeuils();
  const message = useMessage();
  const { liste: demandes = [] } = useListe<DemandeDeFinancement>("demandes_financement");
  const { liste: avis = [] } = useListe<Avis>("avis_financements");
  const { liste: decisions = [] } = useListe<DecisionDuCircuit>("decisions_financements");
  const { liste: delegations = [] } = useListe<Delegation>("delegations");
  const { s, lier, vider } = useChamps({ montant: "", devise: "USD", taux: "", objet: "" }, message.effacer);
  const siennes = demandes.filter((d) => d.projetId === p.id).sort((a, b) => b.le - a.le);
  function soumettre() {
    const devise = s.devise as Devise;
    const montant = lireMontant(s.montant, devise);
    const taux = devise === "CDF" ? lireNombre(s.taux) : null;
    if (message.refuser([...(montant ? [] : ["Saisissez le montant demandé."]), ...(s.objet.trim() ? [] : ["Indiquez l'objet."]), ...(devise === "CDF" && !(taux! > 0) ? ["Saisissez le taux du jour."] : [])])) return;
    agir(u, (x) => x.role === "charge_projets", () => {
      demanderFinancement(u, { projetId: p.id, montant: montant!, devise, taux, objet: s.objet.trim() });
      vider();
      message.ok("Demande soumise.");
    });
  }
  return (
    <div className="cote">
      <div className="col">
        {!siennes.length && <div className="card">Aucune demande de financement.</div>}
        {siennes.map((d) => <div className="card" key={d.id}><h2 className="petit num">{formatMontant(d.montant, d.devise)}</h2><Financement d={d} seuils={seuils} avis={avis.find((x) => x.id === d.id)} decision={decisions.find((x) => x.id === d.id)} delegations={delegations} /></div>)}
      </div>
      {peutTenirProjets(u) && (
        <div className="card">
          <h2 className="petit">Demander un financement</h2>
          <div className="g2 large">
            <label className="f">Montant demandé<input inputMode="decimal" {...lier("montant")} /></label>
            <label className="f">Devise<select {...lier("devise")}><option value="USD">Dollars</option><option value="CDF">Francs</option></select></label>
          </div>
          {s.devise === "CDF" && <label className="f">Taux du jour (1 USD = … CDF)<input inputMode="decimal" {...lier("taux")} /></label>}
          {s.devise === "CDF" && <p className="note num">Équivalent : {equivalent(lireMontant(s.montant, "CDF"), "CDF", lireNombre(s.taux))}</p>}
          <label className="f">Objet<input maxLength={300} {...lier("objet")} /></label>
          {message.affiche}
          <button type="button" className="btn" onClick={soumettre}>Soumettre la demande</button>
          <p className="note">Jusqu'à {texteDesSeuils(seuils)}, le Directeur exécutif approuve. Au-dessus, il donne son avis et le Président approuve. L'accord porte sur le budget : chaque dépense est ensuite demandée par le comptable.</p>
        </div>
      )}
    </div>
  );
}

function Technique({ p, payees, chiffres }: { p: Projet; payees: Payees | null; chiffres: Record<string, string | number> }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const jour = aujourdhui();
  const periodes = periodesDeRapport(jour);
  const { liste: rapports = [] } = useListe<Rapport>("rapports");
  const { liste: receptions = [] } = useListe<Reception>("receptions_rapports");
  const { liste: controles = [] } = useListe<Controle>(peutVoirControle(u) || u.role === "charge_projets" ? "controles" : null, undefined, undefined, "rapports");
  const { s, lier, poser } = useChamps({ periode: periodes[0]!.nom, texte: "" }, message.effacer);
  const r = { type: "projet" as const, projetId: p.id, periode: s.periode, texte: s.texte.trim(), chiffres };
  const depenses = payees && depensesDuProjet(p.id, payees.imputees, payees.demandees, periodes.find((x) => x.nom === s.periode), payees.reversements);
  const incomplet = () => message.refuser([...(r.texte ? [] : ["Écrivez les résultats et les difficultés."]), ...(depenses ? [] : ["Les dépenses du projet arrivent. Recommencez dans un instant."])]);
  return (
    <div className="cote">
      {peutTenirProjets(u) && (
        <div className="card">
          <h2 className="petit">Rapport technique</h2>
          <label className="f">Période<select {...lier("periode")}>{periodes.map((x) => <option key={x.nom}>{x.nom}</option>)}</select></label>
          <label className="f">Résultats et difficultés<textarea maxLength={4000} rows={6} {...lier("texte")} /></label>
          <Chiffrage r={{ chiffres, texte: "" }} />
          <p className="note">Chiffres du projet au {leJour(Date.now())}.</p>
          {depenses && <DepensesDeLaPeriode r={depenses} />}
          {message.affiche}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn s" onClick={() => { if (!incomplet()) telechargerRapport({ ...r, depenses: depenses!, parNom: auNom(u).nom, date: jour }, p.nom); }}>Télécharger le rapport</button>
            <button type="button" className="btn" onClick={() => { if (incomplet()) return; transmettreRapport(u, r, depenses!); poser({ texte: "" }); message.ok("Rapport transmis au Directeur exécutif. Le Trésorier général et le Président peuvent le lire."); }}>Transmettre au Directeur</button>
          </div>
        </div>
      )}
      <RapportsTransmis rapports={rapports.filter((x) => x.type === "projet" && x.projetId === p.id)} receptions={receptions} controles={controles} projet={p.nom} />
    </div>
  );
}
