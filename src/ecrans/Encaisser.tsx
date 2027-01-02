import { useRef, useState } from "react";
import { Coquille } from "../composants/Coquille";
import { partager } from "../composants/partage";
import { aller, Lien, useRetenue } from "../composants/Route";
import { correspond } from "../domaine/recherche";
import { carnetDejaUtilise } from "../domaine/carnet";
import type { CarteMembre } from "../domaine/carte";
import { statutDeCotisation } from "../domaine/cotisant";
import { civilite, initiales, nomComplet, numeroDeFiche, type Membre } from "../domaine/membre";
import { aujourdhui, finDuMois, formatDate, moisDe, nomCourt, nomLong } from "../domaine/mois";
import { ecartDeTaux, equivalentCents, formatCdf, formatMontant, formatUsd, lireMontant } from "../domaine/montants";
import { formatNumero } from "../domaine/numeros";
import { detailDuMois, apercu, libelleDuMotif, libelleDuReste, resumeDesMois, type DonneesRecu } from "../domaine/recu";
import { resteDuMois } from "../domaine/repartition";
import { peutEncaisser, peutPreparerCarte } from "../domaine/roles";
import { tarifDuMois } from "../domaine/tarifs";
import type { Devise } from "../domaine/types";
import { CAISSES, controler, dernierTaux, preparerVersements, type Caisse, type Nature, type SaisieVersement } from "../domaine/versement";
import { lireAppareil } from "../donnees/appareil";
import { preparerCarte } from "../donnees/cartes";
import { reduireSouche } from "../donnees/images";
import { useMagasin } from "../donnees/magasin";
import { lirePhoto } from "../donnees/membres";
import { agir, auNom } from "../donnees/assistance";
import { ajouterSouche, passerAuCarnet } from "../donnees/souches";
import { encaisser, type RecuEmis } from "../donnees/versements";
import { Carte } from "../impressions/Carte";
import { imprimer } from "../impressions/imprimer";
import { Recu, texteDuRecu } from "../impressions/Recu";
import { COULEURS } from "./Membres";

type Etape = "saisie" | "question" | "electronique" | "carnet";
interface Message { cls: string; texte: string }

const grouper = (n: number) => formatCdf(n).replace(" CDF", "");

export function Encaisser({ membreId }: { membreId: string | null }) {
  const d = useMagasin();
  const membre = d.membres.find((m) => m.id === membreId);
  const [serie, setSerie] = useState(0);
  let refus: string | null = null;
  if (!peutEncaisser(d.utilisateur, aujourdhui())) refus = "Votre rôle ne permet pas d'encaisser.";
  else if (!d.complet || !d.serie) refus = "Cet appareil doit se connecter une première fois à internet pour recevoir les données et sa série de numéros. Ensuite, il encaisse aussi hors ligne.";
  else if (!d.charge) refus = "Chargement des données…";

  return (
    <Coquille titre="Encaisser" chemin="/encaisser">
      {refus ? (
        <div className="card">{refus}</div>
      ) : membre ? (
        <Versement key={serie} m={membre} recommencer={() => { setSerie(serie + 1); scrollTo(0, 0); }} />
      ) : (
        <ChoisirMembre />
      )}
    </Coquille>
  );
}

const AFFICHES = 20;

function ChoisirMembre() {
  const d = useMagasin();
  const [texte, setTexte] = useState("");
  const mois = moisDe(aujourdhui());
  const trouves = texte.trim().length < 2 ? [] : d.membres.filter((m) => correspond(m, texte)).sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr"));
  return (
    <div className="card">
      <h2>Choisissez le membre</h2>
      <label className="f">Nom, numéro ou téléphone<input type="search" autoComplete="off" value={texte} onChange={(e) => setTexte(e.target.value)} /></label>
      {texte.trim().length >= 2 && <p className="note" role="status">{trouves.length === 0 ? "Aucun membre trouvé." : trouves.length > AFFICHES ? `${trouves.length} membres trouvés, les ${AFFICHES} premiers sont affichés. Précisez le nom.` : `${trouves.length} membre${trouves.length > 1 ? "s trouvés" : " trouvé"}`}</p>}
      {trouves.slice(0, AFFICHES).map((m) => {
        const s = statutDeCotisation(m, d.etat(m), mois);
        return (
          <button type="button" className="ligne" key={m.id} onClick={() => aller(`/encaisser?membre=${m.id}`)}>
            <span><b>{nomComplet(m)}</b><br /><span className="note num">{[numeroDeFiche(m), d.categorieDe(m)?.nom, m.telephone].filter(Boolean).join(" · ")}</span></span>
            <span className={`tag ${COULEURS[s.cle]}`}>{s.texte}</span>
          </button>
        );
      })}
      <div className="row"><Lien a="/membres" className="chip">Ouvrir la liste des membres</Lien></div>
    </div>
  );
}

function Versement({ m, recommencer }: { m: Membre; recommencer: () => void }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const jour = aujourdhui();
  const mois = moisDe(jour);
  const ancienTaux = dernierTaux(d.versements);
  // La situation d'avant le versement reste figée une fois le reçu émis.
  const courant = d.etat(m);
  const [fige, setFige] = useState<{ avant: typeof courant; apres: typeof courant } | null>(null);
  const avant = fige?.avant ?? courant;

  const [nature, setNature] = useState<Nature>(courant.adhesion.soldee ? "cotisation" : "adhesion");
  const [texte, setTexte] = useState("");
  const [devise, setDevise] = useState<Devise>("USD");
  const [taux, setTaux] = useState(ancienTaux ? String(ancienTaux) : "");
  const [tauxConfirme, setTauxConfirme] = useState(false);
  const [date, setDate] = useState(jour);
  const [caisse, setCaisse] = useState<Caisse>("caisse");
  const [etape, setEtape] = useState<Etape>("saisie");
  const [erreur, setErreur] = useState("");

  const [emis, setEmis] = useState<{ recu: RecuEmis; donnees: DonneesRecu; soldee: boolean } | null>(null);

  const t = Number(taux.replace(/\s/g, "").replace(",", ".")) || 0;
  const montant = lireMontant(texte, devise);
  const saisie: SaisieVersement = { nature, montant, devise, taux: t, tauxConfirme, date, caisse, recu: "electronique", numeroCarnet: null };
  const valable = montant !== null && montant > 0 && t > 0;
  const cents = valable ? equivalentCents(montant, devise, t) : 0;
  const estAdh = nature === "adhesion";
  const bloque = estAdh ? avant.adhesion.soldee : !avant.adhesion.soldee;

  const appareil = lireAppareil(u.uid)!;
  const prevus = cents && !bloque
    ? preparerVersements({ ...saisie, montant: montant! }, m.id, avant.adhesion.resteCents, d.association.seuilResteCdf, {
        recuId: "apercu", numero: formatNumero(appareil.serie, appareil.recu + 1), encaissePar: u.uid, encaisseParNom: auNom(u).nom, codePublic: "",
      })
    : [];
  const apres = fige?.apres ?? d.etat(m, prevus);
  const a = apercu(avant, apres, cents);

  const categorie = d.categorieDe(m);
  const cotisation = categorie ? tarifDuMois(categorie.tarifs, mois).cotisationCents : 0;
  const statut = statutDeCotisation(m, avant, mois);
  const fin = formatDate(finDuMois(mois));
  const resteLibelle = libelleDuReste(estAdh, mois);
  const resteCents = estAdh ? a.resteAdhesionCents : apres.resteCents;
  const touches = resumeDesMois(a.parts);
  const surplus = estAdh && a.surplusCents > 0;
  const somme = valable ? formatMontant(montant, devise) : "";

  const changer = <T,>(f: (x: T) => void) => (x: T) => { f(x); setErreur(""); setEtape("saisie"); };

  function enregistrer() {
    const motifs = controler(saisie, jour, avant.adhesion.soldee);
    if (motifs.length) return setErreur(motifs[0]!);
    if (!peutEncaisser(u, date)) return setErreur("Votre remplacement ne couvre pas cette date.");
    if (a.nonAffecteCents > 0) return setErreur(`${formatUsd(a.nonAffecteCents)} ne correspondent à aucun mois dû : ce membre ne doit pas de cotisation.`);
    setErreur("");
    agir(u, (x) => peutEncaisser(x, date), () => setEtape("question"));
  }

  function emettre(numeroCarnet: string | null, souche: string | null): RecuEmis {
    const s = { ...saisie, montant: montant!, recu: numeroCarnet ? ("manuel" as const) : ("electronique" as const), numeroCarnet };
    const active = d.carteActive(m);
    const recu = encaisser(u, m.id, s, avant.adhesion.resteCents, d.association.seuilResteCdf, souche, active ? { code: active.code, copie: d.copieDe(m, null, prevus) } : null, d.detailDe(m, prevus));
    setFige({ avant, apres });
    setEmis({
      recu,
      soldee: a.vientDeSolder,
      donnees: {
        numero: recu.numero, codePublic: recu.codePublic, recuDe: civilite(m) + nomComplet(m), montant: montant!, devise, taux: t, cents,
        motif: libelleDuMotif(a, estAdh, categorie?.nom ?? ""),
        surplus: surplus ? { adhesionCents: a.partAdhesionCents, cotisationsCents: a.surplusCents, parts: a.parts } : null,
        parts: a.parts, resteLibelle, resteCents, date, encaissePar: auNom(u).nom,
      },
    });
    return recu;
  }

  const suite = emis && (
    <>
      {emis.soldee && <div className="al ok">Adhésion entièrement payée.</div>}
      {emis.soldee && peutPreparerCarte(u, jour) && <PreparerCarte m={m} />}
      <div className="row"><Lien a="/membres" className="btn s">Retour aux membres</Lien><button type="button" className="chip" onClick={recommencer}>Nouveau versement</button></div>
    </>
  );

  // Une fois le versement enregistré, la saisie se replie : ses montants d'avant ne doivent pas se lire comme un reste dû.
  const entete = (
    <>
      {!emis && <div className="card" style={{ gap: 8 }} role="group" aria-label="Nature du versement">
        <span className="etiquette">Nature du versement</span>
        <div className="row" style={{ gap: 8 }}>
          {(["adhesion", "cotisation"] as const).map((n) => (
            <button key={n} type="button" className={`chip ${nature === n ? "on" : ""}`} aria-pressed={nature === n} onClick={() => changer(setNature)(n)}>{n === "adhesion" ? "Adhésion" : "Cotisation"}</button>
          ))}
        </div>
      </div>}
      <div className="card">
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span className="av" aria-hidden="true">{initiales(m)}</span>
          <div><h2>{nomComplet(m)}</h2><div className="note num">{numeroDeFiche(m)} · {categorie?.nom} · {formatUsd(cotisation)} par mois</div></div>
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}>{emis ? null : <span className={`tag ${COULEURS[statut.cle]}`}>{statut.texte}</span>}{!emis && <Lien a="/encaisser" className="lien">Changer de membre</Lien>}</div>
        {emis ? <div className="al ok" role="status">Versement enregistré : {somme}, reçu {emis.recu.numero}.</div>
          : <div className="dl"><span>{estAdh ? "Reste dû sur l'adhésion" : `Dû au ${fin}`}</span><span className="num">{formatUsd(estAdh ? avant.adhesion.resteCents : avant.resteCents)}</span></div>}
      </div>
      {bloque && <div className="al warn">{estAdh ? "L'adhésion de ce membre est déjà payée. Choisissez « Cotisation »." : "L'adhésion de ce membre n'est pas encore payée. Les cotisations commencent le mois qui suit l'adhésion."}</div>}
    </>
  );
  if (bloque) return entete;

  return (
    <>
      {entete}
      <div className="grille encaissement">
        {!emis && <fieldset className="card zone-saisie" disabled={etape !== "saisie"}>
          <h2>Versement</h2>
          <div className="g2">
            <label className="f">Somme reçue<input inputMode="decimal" autoComplete="off" value={texte} onChange={(e) => changer(setTexte)(e.target.value)} /></label>
            <div className="col" style={{ gap: 4 }} role="group" aria-label="Devise">
              <span className="etiquette">Devise</span>
              <div className="row" style={{ gap: 8 }}>
                {(["USD", "CDF"] as const).map((x) => <button key={x} type="button" className={`chip ${devise === x ? "on" : ""}`} aria-pressed={devise === x} onClick={() => { if (x !== devise) { changer(setDevise)(x); setTexte(""); } }}>{x}</button>)}
              </div>
            </div>
          </div>
          <label className="f">Taux du jour : 1 USD = combien de CDF ?<input inputMode="decimal" autoComplete="off" value={taux} onChange={(e) => { changer(setTaux)(e.target.value); setTauxConfirme(false); }} /></label>
          <label className="ck"><input type="checkbox" checked={tauxConfirme} onChange={(e) => changer(setTauxConfirme)(e.target.checked)} /><span>Je confirme ce taux{ancienTaux ? ` (dernier saisi : ${grouper(ancienTaux)})` : ""}</span></label>
          {t > 0 && ecartDeTaux(t, ancienTaux) && <div className="al bad" role="alert">Ce taux s'écarte de plus de 10 % du dernier taux ({grouper(ancienTaux!)}). Vérifiez-le.</div>}
          <div className="g2">
            <label className="f">Date<input type="date" max={jour} value={date} onChange={(e) => changer(setDate)(e.target.value)} /></label>
            <label className="f">Caisse<select value={caisse} onChange={(e) => changer(setCaisse)(e.target.value as Caisse)}>{Object.entries(CAISSES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          </div>
          <div className="al info">Équivalent : <strong className="num">{t <= 0 ? "saisissez le taux" : !valable ? "saisissez la somme" : devise === "USD" ? `${somme} = ${formatCdf((montant * t) / 100)}` : `${somme} = ${formatUsd(cents)}`}</strong></div>
        </fieldset>}

        {!emis && <div className="col zone-calcul">
          {estAdh ? (
            <div className="card">
              <h2>Adhésion</h2>
              <div className="dl"><span>Montant dû, {categorie?.nom}</span><span className="num">{formatUsd(avant.adhesion.duCents)}</span></div>
              <div className="dl"><span>Déjà versé</span><span className="num">{formatUsd(avant.adhesion.verseCents)}</span></div>
              <div className="dl"><span>Ce versement</span><span className="num">{formatUsd(cents)}</span></div>
              <div className="dl"><span>Part pour l'adhésion</span><span className="num">{formatUsd(a.partAdhesionCents)}</span></div>
              <div className="dl gros"><span>Reste après ce versement</span><span className="num">{formatUsd(a.resteAdhesionCents)}</span></div>
              {surplus && (
                <div className="col" style={{ gap: 4, borderTop: "2px solid #083a4c", paddingTop: 10 }}>
                  <div className="dl"><span>Surplus reporté sur les cotisations</span><span className="num">{formatUsd(a.surplusCents)}</span></div>
                  {a.parts.map((p) => <div className="dl" key={p.mois}><span>{nomLong(p.mois)}</span><span className="num">{detailDuMois(p)}</span></div>)}
                </div>
              )}
              <div className={`al ${a.vientDeSolder ? "ok" : "warn"}`}>{a.vientDeSolder ? "Adhésion entièrement payée après ce versement : la carte de membre sera proposée." : "La carte de membre sera proposée quand l'adhésion sera entièrement payée."}</div>
              <p className="note">{a.vientDeSolder && apres.premierMois ? `Cotisations à partir de ${nomLong(apres.premierMois).toLowerCase()}.` : "Les cotisations commencent le mois qui suit l'adhésion."}</p>
            </div>
          ) : (
            <div className="card">
              <h2>Répartition par mois</h2>
              <p className="note">Le mois impayé le plus ancien est soldé en premier.</p>
              <div className="mois">
                {apres.mois.slice(-Math.max(12, apres.mois.length - Math.max(0, avant.mois.findIndex((x) => x.etat !== "paye")))).map((x) => {
                  const touche = a.parts.some((p) => p.mois === x.mois);
                  const [cls, txt] = x.etat === "paye" ? (touche ? ["solde", "soldé"] : ["paye", "payé"]) : x.etat === "partiel" ? ["reste", `reste ${formatUsd(resteDuMois(x)).replace(" $", "")}`] : ["", `dû ${formatUsd(x.duCents).replace(" $", "")}`];
                  return <div key={x.mois} className={cls}><strong>{nomCourt(x.mois)}{x.mois.slice(0, 4) !== mois.slice(0, 4) && ` ${x.mois.slice(2, 4)}`}</strong><small>{txt}</small></div>;
                })}
              </div>
              <p className="note">Vert : déjà payé. Bleu : soldé par ce versement. Orange : partiel. Blanc : dû.</p>
              {a.parts.map((p) => <div className="dl" key={p.mois}><span>{nomLong(p.mois)}</span><span className="num">{detailDuMois(p)}</span></div>)}
              <div className="dl gros"><span>Reste dû après ce versement</span><span className="num">{formatUsd(resteCents)}</span></div>
            </div>
          )}
        </div>}

        <div className="col zone-suite">
          {etape === "saisie" && (
            <div className="col" style={{ gap: 8 }}>
              {erreur && <div className="al bad" role="alert">{erreur}</div>}
              <button type="button" className="btn" onClick={enregistrer}>Enregistrer le versement</button>
            </div>
          )}
          {etape === "question" && (
            <div className="card" style={{ border: "2px solid #083a4c" }}>
              <h2>Voulez-vous un reçu électronique ?</h2>
              <p>
                {surplus ? `Adhésion ${formatUsd(a.partAdhesionCents)}, cotisations ${formatUsd(a.surplusCents)} (${touches}). ` : estAdh ? "Adhésion. " : "Cotisation. "}
                {somme} reçus de {nomComplet(m)}, taux {grouper(t)}. Équivalent {formatUsd(cents)}.
              </p>
              <div className="row">
                <button type="button" className="btn" onClick={() => { emettre(null, null); setEtape("electronique"); }}>Oui, reçu électronique</button>
                <button type="button" className="btn s" onClick={() => setEtape("carnet")}>Non, reçu du carnet</button>
                <button type="button" className="chip" onClick={() => setEtape("saisie")}>Corriger la saisie</button>
              </div>
            </div>
          )}
          {etape === "electronique" && emis && <RecuElectronique donnees={emis.donnees} recuId={emis.recu.recuId} titre={estAdh ? "Reçu électronique d'adhésion" : "Reçu électronique"} versCarnet={() => setEtape("carnet")}>{suite}</RecuElectronique>}
          {etape === "carnet" && <RecuDuCarnet emis={emis?.recu ?? null} prochain={formatNumero(appareil.serie, appareil.recu + 1)} emettre={emettre} corriger={() => setEtape("saisie")}>{suite}</RecuDuCarnet>}
        </div>
      </div>
    </>
  );
}

function RecuElectronique({ donnees, recuId, titre, versCarnet, children }: { donnees: DonneesRecu; recuId: string; titre: string; versCarnet: () => void; children: React.ReactNode }) {
  const { association } = useMagasin();
  const ref = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState<Message | null>(null);

  async function envoyer() {
    const text = texteDuRecu(donnees, association);
    try {
      if ((await partager(`Reçu ${donnees.numero}`, text)) === "copie") setMessage({ cls: "ok", texte: "Texte du reçu copié. Collez-le dans WhatsApp ou un SMS." });
    } catch {
      setMessage({ cls: "bad", texte: "L'envoi n'est pas possible sur cet appareil." });
    }
  }

  return (
    <div className="card" style={{ borderColor: "#1b7a2f" }}>
      <h2>{titre}</h2>
      <div ref={ref}><Recu recu={donnees} association={association} /></div>
      <div className="row" style={{ justifyContent: "center" }}>
        <button type="button" className="btn" onClick={() => imprimer(ref.current!.firstElementChild as HTMLElement, "margin:3mm")}>Imprimer (ticket)</button>
        <button type="button" className="btn" onClick={() => void envoyer()}>Envoyer</button>
        <Lien a={`/ticket?recu=${recuId}`} className="btn s">Petite imprimante, 58 ou 80 mm</Lien>
        <button type="button" className="btn s" onClick={versCarnet}>Impression impossible : reçu du carnet</button>
      </div>
      {message && <div className={`al ${message.cls}`} role="status">{message.texte}</div>}
      {children}
    </div>
  );
}

function RecuDuCarnet({ emis, prochain, emettre, corriger, children }: {
  emis: RecuEmis | null;
  prochain: string;
  emettre: (numeroCarnet: string, souche: string | null) => RecuEmis;
  corriger: () => void;
  children: React.ReactNode;
}) {
  const d = useMagasin();
  const [carnet, setCarnet] = useState("");
  const [signe, setSigne] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [lisible, setLisible] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  /** Ce qui est déjà enregistré : rien, le numéro seul, ou le numéro et la photo. */
  const [fait, setFait] = useState<"" | "numero" | "photo">("");
  const doublon = carnetDejaUtilise(d.carnets, carnet, emis?.recuId);
  useRetenue(emis ? null : "Quitter sans enregistrer ce versement ?");

  async function photographier(fichier: File | undefined) {
    if (!fichier) return;
    try {
      setPhoto(await reduireSouche(fichier));
      setLisible(false);
      setMessage(null);
    } catch {
      setMessage({ cls: "bad", texte: "Cette image n'a pas pu être lue. Prenez une autre photo." });
    }
  }

  function valider() {
    if (!carnet.trim() || doublon) return setMessage({ cls: "bad", texte: "Saisissez un numéro de carnet qui n'est pas déjà utilisé." });
    if (photo && !(signe && lisible)) return setMessage({ cls: "bad", texte: "Cochez la signature de la souche et la lisibilité de la photo." });
    if (fait === "numero") ajouterSouche(d.utilisateur, { recuId: emis!.recuId, numeroCarnet: carnet.trim(), par: d.utilisateur.uid, photo: false }, photo!);
    else if (emis) passerAuCarnet(d.utilisateur, emis, carnet.trim(), photo);
    else emettre(carnet.trim(), photo);
    setFait(photo ? "photo" : "numero");
    setMessage(photo ? { cls: "ok", texte: "Reçu du carnet enregistré. Il attend la vérification." } : { cls: "warn", texte: "Versement enregistré, marqué « souche manquante » jusqu'à la photo." });
  }

  return (
    <div className="card" style={{ borderColor: "#b98900" }}>
      <div className="row" style={{ justifyContent: "space-between" }}><h2>Reçu du carnet</h2><span className={`tag ${photo ? "ok" : "warn"}`}>{photo ? "photo ajoutée" : "souche manquante"}</span></div>
      <p>Remplissez le reçu du carnet, signez la souche, puis photographiez-la.</p>
      <div className="dl"><span>Numéro du système</span><span className="num">{emis?.numero ?? prochain}</span></div>
      <label className="f">Numéro du reçu du carnet<input inputMode="numeric" autoComplete="off" disabled={fait !== ""} value={carnet} onChange={(e) => { setCarnet(e.target.value); setMessage(null); }} /></label>
      {doublon && <div className="al bad" role="alert">Le numéro de carnet {carnet} est déjà enregistré. Vérifiez la souche.</div>}
      {fait !== "photo" && (
        <>
          <label className="ck"><input type="checkbox" checked={signe} onChange={(e) => { setSigne(e.target.checked); setMessage(null); }} /><span>J'ai signé la souche</span></label>
          <label className="btn s fichier">{photo ? "Reprendre la photo" : "Photographier la souche"}<input type="file" accept="image/*" capture="environment" onChange={(e) => void photographier(e.target.files?.[0])} /></label>
        </>
      )}
      {photo && <img className="souche" src={photo} alt="Photo de la souche" />}
      {photo && fait !== "photo" && <label className="ck fort"><input type="checkbox" checked={lisible} onChange={(e) => { setLisible(e.target.checked); setMessage(null); }} /><span>La photo est lisible</span></label>}
      {(fait === "" || (fait === "numero" && photo)) && (
        <div className="row">
          <button type="button" className="btn" onClick={valider}>{photo ? "Valider le reçu du carnet" : "Enregistrer sans photo"}</button>
          {!emis && <button type="button" className="chip" onClick={corriger}>Corriger la saisie</button>}
        </div>
      )}
      {message && <div className={`al ${message.cls}`} role="status">{message.texte}</div>}
      <p className="note">Le Directeur exécutif compare la souche au montant saisi.</p>
      {children}
    </div>
  );
}

function PreparerCarte({ m }: { m: Membre }) {
  const d = useMagasin();
  const ref = useRef<HTMLDivElement>(null);
  const [carte, setCarte] = useState<{ carte: CarteMembre; photo: string | null } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  async function preparer() {
    setOccupe(true);
    try {
      const photo = await lirePhoto(m.id);
      setCarte({ carte: preparerCarte(d.utilisateur, m, d.copieDe(m, photo)), photo });
    } catch {
      setErreur("La photo de ce membre n'est pas sur cet appareil. Préparez la carte quand vous aurez internet.");
    }
    setOccupe(false);
  }

  if (!carte)
    return (
      <>
        <button type="button" className="btn s" disabled={occupe} onClick={() => void preparer()}>Préparer la carte de membre</button>
        {erreur && <div className="al warn" role="alert">{erreur}</div>}
      </>
    );
  return (
    <div className="col" style={{ gap: 10 }}>
      <div ref={ref}><Carte membre={m} association={d.association} categorie={d.categorieDe(m)?.nom ?? ""} code={carte.carte.code} delivreeLe={carte.carte.delivreeLe} photo={carte.photo} /></div>
      <p className="note">Carte préparée. Sans la validation du Directeur exécutif, elle s'imprime sans signature ni sceau, pour être signée à la main.</p>
      <div className="row"><button type="button" className="btn s" onClick={() => imprimer(ref.current!.firstElementChild as HTMLElement, "size:85.6mm 54mm;margin:0")}>Imprimer la carte</button></div>
    </div>
  );
}
