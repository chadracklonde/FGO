import { useState } from "react";
import { annoncer } from "../../composants/Annonce";
import { NotesAssistance } from "../../composants/Assistance";
import { ActionsDuCircuit, Equivalence, EtapesDuCircuit, SuiteDuCircuit, texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { Liste } from "../../composants/Liste";
import { Lien } from "../../composants/Route";
import { auDessus, totalEnCents } from "../../domaine/circuit";
import { nomComplet } from "../../domaine/membre";
import type { Personne } from "../../domaine/messagerie";
import { ajouterMois, aujourdhui, formatDate, moisDe, nomLong, suiteDeMois } from "../../domaine/mois";
import { equivalentCents, formatCdf, formatMontant, lireMontant } from "../../domaine/montants";
import { agentsDejaListes, concerneLeDirecteur, controlerPaie, ecritureDePaie, ETATS_PAIE, etatPaie, netDe, preparerLignes, restesDesAvances, sommesDePaie, totauxDePaie, type ElementDePaie, type EtatPaie, type LigneDePaie, type Paie } from "../../domaine/paie";
import { calculerCnss, calculerIrpp, lireReglagesRetenues, type ReglagesRetenues } from "../../domaine/retenues";
import { peutGererPaie, peutVoirPaie, type Utilisateur } from "../../domaine/roles";
import { compteDe, type CompteId } from "../../domaine/comptes";
import type { Devise, Mois } from "../../domaine/types";
import { useListe } from "../../donnees/administration";
import { agir } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { envoyerPaie, nomDeListe, payerPaie } from "../../donnees/paie";
import { useParametre } from "../../donnees/reglages";
import { useFinances } from "../../donnees/suivi";
import { comptesDePaiement } from "../../domaine/comptes-speciaux";
import { lireNombre, OptionsDeCompte, useDisponible, useTaux, type Finances } from "../finances/commun";
import { CadreAgents, type Agents } from "./commun";

const DEVISES: Devise[] = ["USD", "CDF"];
const CLASSES: Record<EtatPaie, string> = { a_approuver: "warn", au_president: "warn", approuvee: "ok", payee: "ok", refusee: "bad", annulee: "" };

export const PaieDuMois = () => <CadreAgents titre="Paie et avances" chemin="/agents/paie" ouvert={peutVoirPaie}>{(a) => <AvecFinances a={a} />}</CadreAgents>;

function AvecFinances({ a }: { a: Agents }) {
  const f = useFinances(true);
  const r = useParametre("retenues", lireReglagesRetenues);
  return f && r ? <Contenu a={a} f={f} r={r} /> : <p role="status">Chargement des finances…</p>;
}

function Contenu({ a, f, r }: { a: Agents; f: Finances; r: ReglagesRetenues }) {
  const { utilisateur: u } = useMagasin();
  const courant = moisDe(aujourdhui());
  const [mois, setMois] = useState(courant);
  const annulees = new Set(f.annulees.keys());
  const refusees = new Set(a.refus_paies.map((x) => x.id));
  const restes = restesDesAvances(a.avances, a.paies, refusees, f.ecritures, annulees);
  const listes = a.paies.filter((p) => p.mois === mois).sort((x, y) => x.rang - y.rang);
  const deja = agentsDejaListes(mois, a.paies, refusees, annulees);
  const proposees = preparerLignes({ mois, agents: a.agents, conditions: Object.fromEntries(a.remunerations.map((x) => [x.id, x.conditions])), avances: a.avances, restes, deja });
  const aPreparer = peutGererPaie(u) && Object.keys(proposees).length > 0;
  const rang = Math.max(0, ...listes.map((p) => p.rang)) + 1;
  const enCours = a.avances.filter((x) => restes.get(x.id));

  return (
    <>
      <div className="card"><label className="f">Mois<select value={mois} onChange={(e) => setMois(e.target.value)}>{suiteDeMois(ajouterMois(courant, -12), courant).reverse().map((m) => <option key={m} value={m}>{nomLong(m)}</option>)}</select></label></div>
      {listes.map((p) => <ListeFaite key={p.id} a={a} f={f} p={p} />)}
      {aPreparer ? <Preparation key={`${mois}_${rang}_${Object.keys(proposees).join()}`} a={a} f={f} r={r} mois={mois} rang={rang} proposees={proposees} restes={restes} />
        : !listes.length && <div className="card"><h2>Paie de {nomLong(mois).toLowerCase()}</h2><p>{peutGererPaie(u) ? "Aucun agent en poste n'a de rémunération pour ce mois. Saisissez-la sur sa fiche." : "La liste de ce mois n'est pas encore préparée."}</p></div>}
      <div className="card">
        <h2 className="petit">Avances en cours</h2>
        {!enCours.length && <p>Aucune avance en cours.</p>}
        <div>{enCours.map((x) => { const agent = a.agents.find((y) => y.id === x.agentId); return <div className="dl" key={x.id}><span>{agent && nomComplet(agent)}, {formatMontant(x.montant, x.devise)} du {formatDate(x.date)}</span><span className="num">reste {formatMontant(restes.get(x.id)!, x.devise)}</span></div>; })}</div>
        {peutGererPaie(u) && <p className="note">Une avance se demande sur la fiche de l'agent.</p>}
      </div>
    </>
  );
}

const somme = (elements: ElementDePaie[], garde: (e: ElementDePaie) => boolean): string =>
  DEVISES.flatMap((d) => { const m = elements.filter((e) => e.devise === d && garde(e)).reduce((s, e) => s + e.montant, 0); return m ? [formatMontant(m, d)] : []; }).join(" et ") || "—";
const net = (l: LigneDePaie) => DEVISES.flatMap((d) => (l.net[d] ? [formatMontant(l.net[d], d)] : [])).join(" et ") || formatMontant(0, "USD");
const colonnes = [
  { titre: "Agent", valeur: ([, l]: [string, LigneDePaie]) => l.nom },
  { titre: "Salaire", num: true, valeur: ([, l]: [string, LigneDePaie]) => somme(l.elements, (e) => e.nature === "salaire") },
  { titre: "Primes", num: true, valeur: ([, l]: [string, LigneDePaie]) => somme(l.elements, (e) => e.nature === "prime") },
  { titre: "Avance déduite", num: true, valeur: ([, l]: [string, LigneDePaie]) => somme(l.elements, (e) => e.nature === "avance") },
  { titre: "IRPP", num: true, valeur: ([, l]: [string, LigneDePaie]) => somme(l.elements, (e) => e.libelle === "IRPP") },
  { titre: "CNSS", num: true, valeur: ([, l]: [string, LigneDePaie]) => somme(l.elements, (e) => e.libelle === "CNSS") },
  { titre: "Net", num: true, valeur: ([, l]: [string, LigneDePaie]) => <b>{net(l)}</b> },
];

const Entete = ({ mois, rang, etat, cls, totaux }: { mois: Mois; rang: number; etat: string; cls: string; totaux: Record<Devise, number> }) => (
  <>
    <div className="card"><div className="mt"><h2>Paie de {nomLong(mois).toLowerCase()}{rang > 1 && `, liste ${rang}`}</h2><span className={`tag ${cls}`}>{etat}</span></div></div>
    <div className="kpi"><div><span className="note">Net à payer en dollars</span><div className="big num">{formatMontant(totaux.USD, "USD")}</div></div><div><span className="note">Net à payer en francs</span><div className="big num">{formatMontant(totaux.CDF, "CDF")}</div></div></div>
  </>
);

/** Liste en préparation : elle reste sur cet écran jusqu'à son envoi. */
function Preparation({ a, f, r, mois, rang, proposees, restes }: { a: Agents; f: Finances; r: ReglagesRetenues; mois: Mois; rang: number; proposees: Record<string, LigneDePaie>; restes: Map<string, number> }) {
  const { utilisateur: u } = useMagasin();
  const [lignes, setLignes] = useState(proposees);
  const [choix, setChoix] = useState<string | null>(null);
  const [erreur, setErreur] = useState("");
  const totaux = totauxDePaie(lignes);
  const t = useTaux(f);
  const taux = totaux.CDF > 0 ? t.taux : null;
  const cents = totalEnCents(sommesDePaie(totaux), taux);

  function envoyer() {
    const motifs = controlerPaie({ lignes, totaux });
    if (motifs.length) return setErreur(motifs.join(" "));
    if (cents === null || (taux !== null && !t.confirme)) return setErreur("Saisissez et confirmez le taux du jour.");
    agir(u, peutGererPaie, () => { envoyerPaie(u, mois, rang, lignes, taux); annoncer("Liste envoyée. Elle attend l'approbation."); });
  }

  return (
    <>
      <Entete mois={mois} rang={rang} etat="À préparer" cls="warn" totaux={totaux} />
      <Liste lignes={Object.entries(lignes)} cle={([id]) => id} colonnes={colonnes} actions={([id, l]) => <button type="button" className="btn s" aria-label={`Ajuster ${l.nom}`} onClick={() => setChoix(id)}>Ajuster</button>} />
      {choix && lignes[choix] && (
        <Ajuster key={choix} a={a} r={r} mois={mois} agentId={choix} l={lignes[choix]} restes={restes} fermer={() => setChoix(null)}
          garder={(elements) => { setLignes({ ...lignes, [choix]: { ...lignes[choix]!, elements, net: netDe(elements) } }); setChoix(null); setErreur(""); }} />
      )}
      <div className="card">
        {totaux.CDF > 0 && <>{t.champ}{t.confirmation}<p className="note num">Total équivalent : {cents === null ? "—" : formatMontant(cents, "USD")}. Il décide de qui approuve.</p></>}
        {erreur && <div className="al bad" role="alert">{erreur}</div>}
        <div className="row"><button type="button" className="btn" onClick={envoyer}>Envoyer la liste à approuver</button></div>
        <p className="note">Une fois envoyée, la liste ne se modifie plus. En cas d'erreur, l'approbateur la refuse et vous en préparez une autre.</p>
      </div>
    </>
  );
}

const enTexte = (montant: number, devise: Devise) => (!montant ? "" : devise === "USD" ? (montant / 100).toFixed(2).replace(".", ",") : String(montant));

function Ajuster({ a, r, mois, agentId, l, restes, garder, fermer }: { a: Agents; r: ReglagesRetenues; mois: Mois; agentId: string; l: LigneDePaie; restes: Map<string, number>; garder: (e: ElementDePaie[]) => void; fermer: () => void }) {
  const gains = l.elements.filter((e) => e.nature === "salaire" || e.nature === "prime");
  const devise = gains[0]!.devise;
  const avances = a.avances.filter((x) => x.agentId === agentId && restes.get(x.id));
  const retenue = (nom: string) => enTexte(l.elements.find((e) => e.nature === "retenue" && e.libelle === nom)?.montant ?? 0, devise);
  const [av, setAv] = useState<Record<string, string>>(Object.fromEntries(avances.map((x) => [x.id, enTexte(l.elements.find((e) => e.avanceId === x.id)?.montant ?? 0, x.devise)])));
  const [irpp, setIrpp] = useState(retenue("IRPP"));
  const [cnss, setCnss] = useState(retenue("CNSS"));
  const [erreur, setErreur] = useState("");
  const salarie = a.agents.find((x) => x.id === agentId)?.statut === "salarie";

  function valider() {
    const lire = (t: string, d: Devise) => (t.trim() ? lireMontant(t, d) : 0);
    const [i, c] = [lire(irpp, devise), lire(cnss, devise)];
    const retenues = avances.map((x) => ({ x, montant: lire(av[x.id]!, x.devise) }));
    if (i === null || c === null || retenues.some((y) => y.montant === null)) return setErreur("Un montant est mal écrit.");
    if (retenues.some((y) => y.montant! > restes.get(y.x.id)!)) return setErreur("La retenue dépasse le reste de l'avance.");
    const elements: ElementDePaie[] = [
      ...gains,
      ...retenues.filter((y) => y.montant).map((y) => ({ nature: "avance" as const, libelle: "Retenue sur avance", montant: y.montant!, devise: y.x.devise, avanceId: y.x.id })),
      ...[["IRPP", i] as const, ["CNSS", c] as const].filter(([, m]) => m).map(([libelle, montant]) => ({ nature: "retenue" as const, libelle, montant, devise })),
    ];
    if (DEVISES.some((d) => netDe(elements)[d] < 0)) return setErreur("Les retenues dépassent les gains.");
    garder(elements);
  }

  return (
    <div className="card">
      <h2 className="petit">Retenues et avance : {l.nom}</h2>
      <div className="trois">
        {avances.map((x) => <label className="f" key={x.id}>Avance à déduire{avances.length > 1 && ` (du ${formatDate(x.date)})`}<input inputMode="decimal" value={av[x.id]} onChange={(e) => { setAv({ ...av, [x.id]: e.target.value }); setErreur(""); }} /></label>)}
        <label className="f">IRPP<input inputMode="decimal" value={irpp} onChange={(e) => { setIrpp(e.target.value); setErreur(""); }} /></label>
        <label className="f">CNSS<input inputMode="decimal" value={cnss} onChange={(e) => { setCnss(e.target.value); setErreur(""); }} /></label>
      </div>
      {salarie && <Proposition r={r} mois={mois} devise={devise} brut={gains.filter((e) => e.devise === devise).reduce((s, e) => s + e.montant, 0)} reprendre={(x) => { if (x.cnss !== null) setCnss(enTexte(x.cnss, devise)); if (x.irpp !== null) setIrpp(enTexte(x.irpp, devise)); setErreur(""); }} />}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <div className="row"><button type="button" className="btn" onClick={valider}>Garder</button><button type="button" className="chip" onClick={fermer}>Fermer</button></div>
      <p className="note">Montants en {devise === "USD" ? "dollars" : "francs"}. Ce sont les montants écrits ici qui comptent.</p>
    </div>
  );
}

/** Aide au calcul. Rien n'entre dans la paie sans que la personne reprenne les montants. */
function Proposition({ r, mois, devise, brut, reprendre }: { r: ReglagesRetenues; mois: Mois; devise: Devise; brut: number; reprendre: (x: { cnss: number | null; irpp: number | null }) => void }) {
  const [bases, setBases] = useState({ cnss: enTexte(brut, devise), irpp: enTexte(brut, devise) });
  const [personnes, setPersonnes] = useState("0");
  const [taux, setTaux] = useState("");
  const cnss = calculerCnss(lireMontant(bases.cnss, devise) ?? 0, r);
  const baseIrpp = Math.max(0, (lireMontant(bases.irpp, devise) ?? 0) - (cnss ?? 0));
  const t = lireNombre(taux);
  const enFrancs = devise === "CDF" ? baseIrpp : t > 0 ? Math.round((baseIrpp / 100) * t) : null;
  const couvert = mois >= r.irpp.de && mois <= r.irpp.a && r.irpp.tranches.length > 0;
  const impot = enFrancs === null ? null : calculerIrpp(enFrancs, lireNombre(personnes), mois, r);
  const irpp = impot === null ? null : devise === "CDF" ? impot : equivalentCents(impot, "CDF", t);
  return (
    <div className="col" style={{ gap: 10, background: "#f4f8f7", borderRadius: 8, padding: 12 }}>
      <div className="mt"><b>Aide au calcul</b>{!r.valide && <span className="tag warn">Modèle provisoire</span>}</div>
      <div className="g2 large">
        <label className="f">Rémunération soumise à la CNSS<input inputMode="decimal" value={bases.cnss} onChange={(e) => setBases({ ...bases, cnss: e.target.value })} /></label>
        <label className="f">Rémunération imposable, avant la CNSS<input inputMode="decimal" value={bases.irpp} onChange={(e) => setBases({ ...bases, irpp: e.target.value })} /></label>
        <label className="f">Personnes à charge<input inputMode="numeric" value={personnes} onChange={(e) => setPersonnes(e.target.value)} /></label>
        {devise === "USD" && <label className="f">Taux pour l'impôt (1 USD = … CDF)<input inputMode="decimal" value={taux} onChange={(e) => setTaux(e.target.value)} /></label>}
      </div>
      <div>
        <div className="dl"><span>CNSS du salarié{r.cnssSalarie !== null && `, ${String(r.cnssSalarie).replace(".", ",")} %`}</span><span className="num">{cnss === null ? "Taux à confirmer" : formatMontant(cnss, devise)}</span></div>
        <div className="dl"><span>IRPP</span><span className="num">{!couvert ? `Barème ${mois.slice(0, 4)} à confirmer` : irpp === null ? "Saisissez le taux" : `${formatMontant(irpp, devise)}${devise === "USD" ? ` (${formatCdf(impot!)})` : ""}`}</span></div>
        {r.patronales.map((p) => <div className="dl" key={p.libelle}><span>{p.libelle} de l'employeur, pour information</span><span className="num">{p.taux === null ? "Taux à confirmer" : `${formatMontant(Math.round(((lireMontant(bases.cnss, devise) ?? 0) * p.taux) / 100), devise)}${p.confirme ? "" : ", à confirmer"}`}</span></div>)}
      </div>
      <button type="button" className="btn s" style={{ alignSelf: "flex-start" }} onClick={() => reprendre({ cnss, irpp })}>Reprendre les montants proposés</button>
      <p className="note">Le logement et le transport peuvent sortir de ces bases, sous conditions. Faites vérifier les taux et la méthode par un comptable.</p>
    </div>
  );
}

function ListeFaite({ a, f, p }: { a: Agents; f: Finances; p: Paie }) {
  const { utilisateur: u } = useMagasin();
  const seuils = useSeuils();
  const { liste: annuaire } = useListe<Personne & { id: string }>("annuaire");
  const avis = a.avis_paies.find((x) => x.id === p.id);
  const decision = a.approbations_paies.find((x) => x.id === p.id) ?? a.refus_paies.find((x) => x.id === p.id);
  const etat = etatPaie(p, { avis, decision, ecritures: new Set(f.ecritures.map((e) => e.id)), annulees: new Set(f.annulees.keys()) });
  const surLaListe = (x: Utilisateur) => a.agents_comptes.some((c) => c.id === x.uid && c.agentId in p.lignes);
  const haut = auDessus(p.cents, seuils) || concerneLeDirecteur(p, a.agents_comptes, (annuaire ?? []).map((x) => ({ ...x, uid: x.id })));
  const ouverte = etat === "a_approuver" || etat === "au_president";

  return (
    <>
      <Entete mois={p.mois} rang={p.rang} etat={ETATS_PAIE[etat]} cls={CLASSES[etat]} totaux={p.totaux} />
      <Liste lignes={Object.entries(p.lignes)} cle={([id]) => id} colonnes={colonnes} actions={([id]) => <Lien a={`/agents/bulletin?paie=${p.id}&agent=${id}`} className="btn s">Bulletin</Lien>} />
      <div className="card">
        <p className="note">Préparée par {p.prepareeParNom}.</p>
        <NotesAssistance objet={`paies/${p.id}`} dans={a.assistances} />
        <Equivalence d={p} ecritures={f.ecritures} />
        <EtapesDuCircuit haut={haut} avis={avis} decision={decision} derniere={{ nom: "Paiement par le comptable", fait: etat === "payee" }} />
        <SuiteDuCircuit avis={avis} decision={decision} />
        {ouverte && (
          <ActionsDuCircuit objet={{ genre: "paies", id: p.id, nom: nomDeListe(p), auteur: p.prepareePar }} haut={haut} avis={avis} decision={decision} auteurs={[p.prepareePar, p.pour]} delegations={f.delegations} cents={p.cents} concerne={surLaListe}
            verifier={() => { const motifs = controlerPaie(p); return motifs.length ? [`Cette liste ne peut pas être approuvée. ${motifs.join(" ")}`] : []; }} />
        )}
        {etat === "approuvee" && peutGererPaie(u) && <Paiement f={f} p={p} />}
        {etat === "payee" && <div className="al ok" role="status">Payée. Une dépense « Rémunérations de {nomLong(p.mois).toLowerCase()} » a été créée dans les Finances avec le total seul. <Lien a="/finances">Voir les écritures</Lien></div>}
        <p className="note">Jusqu'à {texteDesSeuils(seuils)} au total, le Directeur exécutif approuve, sauf s'il figure sur la liste. Au-dessus, le Président approuve après son avis. La liste approuvée vaut approbation de la dépense.</p>
      </div>
    </>
  );
}

function Paiement({ f, p }: { f: Finances; p: Paie }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const [ouvert, setOuvert] = useState(false);
  const [comptes, setComptes] = useState(Object.fromEntries(DEVISES.map((d) => [d, comptesDePaiement(f.comptes, f.comptes_speciaux, d)[0] ?? compteDe("caisse", d)])) as Record<Devise, CompteId>);
  const [date, setDate] = useState(jour);
  const [erreur, setErreur] = useState("");
  const t = useTaux(f);
  const { disponible } = useDisponible(f);

  function payer() {
    if (!date || date > jour) return setErreur("Vérifiez la date du paiement.");
    if (f.exercices.some((e) => e.annee === Number(date.slice(0, 4)))) return setErreur("Cette année est close.");
    if (!(t.taux > 0) || !t.confirme) return setErreur("Saisissez et confirmez le taux du jour.");
    if (DEVISES.some((d) => p.totaux[d] > 0 && disponible(comptes[d]) < p.totaux[d])) return setErreur("Solde insuffisant sur ce compte.");
    payerPaie(u, p, { comptes, taux: t.taux, date });
    annoncer("Paiement de la liste enregistré.");
  }

  if (!ouvert) return <div className="row"><button type="button" className="btn" onClick={() => setOuvert(true)}>Marquer la liste payée</button></div>;
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="g2 large">
        {DEVISES.filter((d) => p.totaux[d]).map((d) => <label className="f" key={d}>Compte en {d === "USD" ? "dollars" : "francs"}<select value={comptes[d]} onChange={(e) => setComptes({ ...comptes, [d]: e.target.value as CompteId })}><OptionsDeCompte comptes={comptesDePaiement(f.comptes, f.comptes_speciaux, d)} disponible={disponible} /></select></label>)}
        <label className="f">Date du paiement<input type="date" max={jour} value={date} onChange={(e) => { setDate(e.target.value); setErreur(""); }} /></label>
        {t.champ}
      </div>
      {t.confirmation}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <div className="row"><button type="button" className="btn" onClick={payer}>Enregistrer le paiement</button></div>
    </div>
  );
}

export const ecrituresDePaie = (f: Finances, paieId: string) => f.ecritures.filter((e) => DEVISES.some((d) => e.id === ecritureDePaie(paieId, d)) && !f.annulees.has(e.id));
