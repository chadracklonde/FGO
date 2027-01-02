import { useEffect, useRef, useState } from "react";
import { useAbsence } from "../../composants/Absence";
import { NotesAssistance } from "../../composants/Assistance";
import { Portrait } from "../../composants/Portrait";
import { numeroDAgent, type Agent, type FicheAgent } from "../../domaine/agents";
import { titreDe } from "../../domaine/association";
import { signataireDeLaCarte } from "../../domaine/carte";
import { nomComplet } from "../../domaine/membre";
import { aujourdhui, formatDate, formatInstant } from "../../domaine/mois";
import { peutPreparerService, peutImprimerSignee, peutValiderCarte } from "../../domaine/roles";
import { controlerImpression, ETATS_SERVICE, finDeValidite, lireReglagesAgents, manquesDeLaCarte, numeroDeService, SUPPORTS, supportEnregistre, SUPPORTS_IMPRIMES, type ChoixSupport, type ReglagesAgents } from "../../domaine/service";
import { modifierAgent } from "../../donnees/agents";
import { agir, auNom } from "../../donnees/assistance";
import { lireImages } from "../../donnees/cartes";
import { reduirePhoto } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { useParametre } from "../../donnees/reglages";
import { changerEtatService, noterImpressionService, preparerCarteService, remplacerCarteService, validerCarteService } from "../../donnees/service";
import { CarteDeServiceImprimee, PlancheService, type DonneesService } from "../../impressions/CarteService";
import { APRES_EPSON, CONSIGNE_EPSON, preparerFichiers } from "../../impressions/fichiers";
import { imprimer } from "../../impressions/imprimer";
import { BoutonPhoto } from "../finances/commun";
import { APRES_RECTO, directPossible, ReglagePlateau, usePlateau } from "../ImpressionDirecte";
import { CadreAgents, carteEtEtat, ChoisirAgent, useImageAgent, type Agents } from "./commun";

export const CarteService = ({ agentId }: { agentId: string | null }) => (
  <CadreAgents titre="Carte de service" chemin="/agents/carte">
    {(a) => { const agent = a.agents.find((x) => x.id === agentId); return agent ? <AvecReglages a={a} agent={agent} /> : <ChoisirAgent a={a} chemin="/agents/carte" />; }}
  </CadreAgents>
);

function AvecReglages({ a, agent }: { a: Agents; agent: Agent }) {
  const r = useParametre("agents", lireReglagesAgents);
  return r ? <Contenu a={a} agent={agent} r={r} /> : <p role="status">Chargement…</p>;
}

const CHAMPS = ["fonction", "service", "lieuNaissance", "dateNaissance", "adresse"] as const;
const CONSIGNES: Record<Exclude<ChoixSupport, "direct">, string> = {
  pvc: "Format CR80, 54 × 85,6 mm, recto puis verso, à 100 %, sans marge.",
  epson: CONSIGNE_EPSON,
  a4: "Recto et verso côte à côte avec repères de coupe, à 100 %, à plier puis plastifier.",
};

function Contenu({ a, agent, r }: { a: Agents; agent: Agent; r: ReglagesAgents }) {
  const { utilisateur: u, association } = useMagasin();
  const jour = aujourdhui();
  const { carte, etat } = carteEtEtat(a, agent.id);
  const active = carte?.etat === "active";
  const enCours = active || carte?.etat === "suspendue";
  const validation = a.validations_service.find((v) => v.id === carte?.code);
  const gere = peutPreparerService(u);

  const [v, setV] = useState<Partial<FicheAgent>>({});
  const [dates, setDates] = useState<{ delivreeLe?: string; expireLe?: string }>({});
  const [nouvellePhoto, setNouvellePhoto] = useState<string | null>(null);
  const [support, setSupport] = useState<ChoixSupport | null>(null);
  const [question, setQuestion] = useState<"perdue" | "annulee" | null>(null);
  const [message, setMessage] = useState<{ cls: "ok" | "warn" | "bad"; texte: string } | null>(null);
  const [tirage, setTirage] = useState<{ signature?: string; sceau?: string; signataire?: { nom?: string; fonction?: string }; support: ChoixSupport; face?: "recto" | "verso" } | null>(null);
  const plateau = usePlateau();
  // Le verso qui suit son recto est la même impression : il n'est pas noté deux fois.
  const [rectoDe, setRectoDe] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const dite = (texte: string, cls: "ok" | "warn" | "bad" = "ok") => setMessage({ cls, texte });
  const photoDeLaFiche = useImageAgent("photos_agents", agent.id);

  const fiche: Agent = { ...agent, ...v };
  const ficheChangee = CHAMPS.some((k) => fiche[k] !== agent[k]);
  // La carte garde le contenu du jour de sa préparation.
  const ancienne = enCours && !!carte.copie.fonction && (carte.copie.nom !== nomComplet(agent) || carte.copie.fonction !== agent.fonction || carte.copie.service !== agent.service);
  const delivreeLe = dates.delivreeLe ?? (enCours ? carte.delivreeLe : jour);
  const expireLe = dates.expireLe ?? (enCours && !dates.delivreeLe ? carte.expireLe : finDeValidite(delivreeLe, r.validiteMois, agent.fin));
  const datesChangees = enCours && (delivreeLe !== carte.delivreeLe || expireLe !== carte.expireLe);
  const aRefaire = ficheChangee || !!nouvellePhoto || ancienne || datesChangees;
  const photo = nouvellePhoto ?? (enCours ? carte.copie.photo : photoDeLaFiche);
  const remettre = () => { setV({}); setDates({}); setNouvellePhoto(null); };

  function preparer(motif?: "perdue" | "annulee") {
    const manques = manquesDeLaCarte(fiche, photo ?? null);
    if (manques.length) return dite(`Il manque : ${manques.join(", ")}.`, "bad");
    const debut = motif && !dates.delivreeLe ? jour : delivreeLe;
    const fin = motif && !dates.expireLe ? finDeValidite(debut, r.validiteMois, agent.fin) : expireLe;
    if (!debut || debut > jour || !fin || fin < debut) return dite("Vérifiez la date de délivrance et la fin de validité.", "bad");
    if (ficheChangee || nouvellePhoto) modifierAgent(u, agent, Object.fromEntries(CHAMPS.filter((k) => fiche[k] !== agent[k]).map((k) => [k, fiche[k]])), nouvellePhoto ? { photo: nouvellePhoto } : {});
    if (!motif) {
      preparerCarteService(u, fiche, photo!, debut, fin);
      dite("Carte préparée. Elle est à valider.");
    } else {
      const neuve = remplacerCarteService(u, carte!, fiche, photo!, debut, fin, motif);
      dite(motif === "perdue" ? `Nouvelle carte${neuve ? ` n° ${numeroDeService(neuve.numero)}` : ""}. L'ancien code QR n'est plus valable.` : "Carte modifiée : elle repasse à valider, sous un nouveau numéro.", "warn");
    }
    setQuestion(null);
    remettre();
  }

  // La carte est redessinée avec ou sans signature, puis imprimée quand ses images sont prêtes.
  useEffect(() => {
    if (!tirage) return;
    let actuel = true;
    const element = ref.current!.firstElementChild as HTMLElement;
    void Promise.allSettled([...element.querySelectorAll("img")].map((i) => i.decode?.())).then(async () => {
      const epson = tirage.support === "epson";
      const enregistrer = epson ? await preparerFichiers(element, `carte-service-${numeroDeService(carte!.numero)}`) : null;
      if (!actuel) return;
      const signee = !!tirage.signature;
      const { face } = tirage;
      if (face !== "verso" || rectoDe !== carte!.code) noterImpressionService(u, carte!, signee, supportEnregistre(tirage.support));
      setRectoDe(face === "recto" ? carte!.code : null);
      if (enregistrer) enregistrer();
      else if (face) plateau.imprimerFace(element, face);
      else imprimer(element, tirage.support === "pvc" ? "size:54mm 85.6mm;margin:0" : "size:A4;margin:0");
      setTirage(null);
      if (face) return dite(face === "recto" ? `Recto envoyé à l'impression, ${signee ? "avec signature et sceau" : "à signer à la main"}. L'impression est enregistrée. ${APRES_RECTO}` : "Verso envoyé à l'impression. Laissez sécher 24 heures avant d'empiler les cartes.");
      dite(`${epson ? "Recto et verso téléchargés" : `Envoyée à l'impression sur ${SUPPORTS_IMPRIMES[supportEnregistre(tirage.support)]}`}, ${signee ? "avec signature et sceau" : "à signer à la main"}. L'impression est enregistrée.${epson ? ` ${APRES_EPSON}` : ""}`);
    }).catch(() => {
      if (!actuel) return;
      setTirage(null);
      dite("Les fichiers n'ont pas pu être préparés. Rien n'est enregistré. Réessayez avec internet.", "bad");
    });
    return () => { actuel = false; };
    // Un tirage part une seule fois, même si les données changent pendant ce temps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tirage]);

  async function lancer(signee: boolean, face?: "recto" | "verso") {
    const motifs = controlerImpression(support);
    if (motifs.length) return dite("Cochez d'abord le support d'impression.", "bad");
    if (!signee) return setTirage({ support: support!, face });
    const { signature, sceau, ...signataire } = await lireImages(validation!);
    if (signature && sceau) setTirage({ signature, sceau, signataire, support: support!, face });
    else dite("Les images de la signature et du sceau ne sont pas enregistrées, ou pas sur cet appareil. Imprimez sans, ou réessayez avec internet.", "bad");
  }

  const donnees: DonneesService = {
    agent: fiche, association, telephonePerte: r.telephonePerte, photo: photo ?? null, delivreeLe, expireLe, matricule: agent.matricule,
    numero: carte?.numero && enCours ? numeroDeService(carte.numero) : "à venir", nom: nomComplet(fiche), fonction: fiche.fonction, service: fiche.service,
    ...(active && { code: carte.code }),
    ...(validation && !aRefaire && { signataire: signataireDeLaCarte(validation) }),
    ...(tirage && { signature: tirage.signature, sceau: tirage.sceau, ...(tirage.signataire && { signataire: tirage.signataire }) }),
  };
  const champ = (k: (typeof CHAMPS)[number], nom: string, type = "text") => <label className="f">{nom}<input type={type} readOnly={!gere} value={fiche[k] ?? ""} onChange={(e) => { setV({ ...v, [k]: e.target.value || (k === "dateNaissance" ? null : "") }); setMessage(null); }} /></label>;
  const imprimable = active && !!validation && !aRefaire && peutValiderCarte(u);
  const recto = support === "direct" ? "recto" as const : undefined;
  const bloque = !!recto && !directPossible();
  const absence = useAbsence();
  const signable = peutImprimerSignee(u, validation);
  const suivi: [string, string][] = [
    ...a.cartes_service.filter((c) => c.agentId === agent.id && c !== carte).map((c): [string, string] => [`N° ${numeroDeService(c.numero)}`, ETATS_SERVICE[c.etat === "active" ? "a_valider" : c.etat][0].toLowerCase()]),
    ...(carte ? [[formatDate(carte.delivreeLe), `N° ${numeroDeService(carte.numero)} ${validation ? "délivrée" : "préparée, à valider"}`] as [string, string]] : []),
    ...(validation?.le ? [[formatInstant(validation.le), `Validée par ${[validation.nom, validation.fonction?.replace(/^(le|la|par le|pour le) /i, "")].filter(Boolean).join(", ")}${validation.absenceDirecteur ? ", en l'absence du Directeur exécutif" : ""}`] as [string, string]] : []),
    ...a.impressions_service.filter((i) => i.code === carte?.code).sort((x, y) => x.le - y.le).map((i): [string, string] => [formatInstant(i.le), `Imprimée sur ${SUPPORTS_IMPRIMES[i.support]}${i.signee ? "" : ", à signer à la main"}`]),
  ];

  return (
    <div className="cote" style={{ "--cote": "minmax(0,11fr) minmax(0,10fr)" } as never}>
      <div className="col">
        <div className="card">
          <div className="mt"><h2>Ce que la carte demande</h2><span className={`tag ${ETATS_SERVICE[etat][1]}`}>{ETATS_SERVICE[etat][0]}</span></div>
          <div className="row" style={{ flexWrap: "nowrap" }}><Portrait photo={photo} absente={false} nom="Photo de l'agent" />{gere && <BoutonPhoto texte={photo ? "Reprendre la photo" : "Photographier l'agent"} reduire={reduirePhoto} choisie={(x) => { setNouvellePhoto(x); setMessage(null); }} />}</div>
          <label className="f">Noms<input readOnly value={nomComplet(agent)} /></label>
          <div className="g2 large">
            {champ("fonction", "Fonction")}{champ("service", "Service")}
            <label className="f">Matricule<input readOnly value={numeroDAgent(agent.matricule)} /></label>
            <label className="f">Numéro de carte<input readOnly value={enCours ? numeroDeService(carte.numero) : "Donné à la préparation"} /></label>
            {champ("lieuNaissance", "Lieu de naissance")}{champ("dateNaissance", "Date de naissance", "date")}
            <label className="f">Date de délivrance<input type="date" max={jour} value={delivreeLe} onChange={(e) => { setDates({ ...dates, delivreeLe: e.target.value }); setMessage(null); }} /></label>
            <label className="f">Fin de validité<input type="date" min={delivreeLe} value={expireLe} onChange={(e) => { setDates({ ...dates, expireLe: e.target.value }); setMessage(null); }} /></label>
          </div>
          {champ("adresse", "Adresse")}
          <p className="note">Un nom ou une adresse longs sont réduits sur la carte. Les noms se corrigent sur la fiche de l'agent.</p>
          {ancienne && !ficheChangee && <div className="al warn">La fiche a changé depuis la préparation de cette carte.</div>}
          {!enCours && <button type="button" className="btn" onClick={() => preparer()}>Préparer la carte</button>}
          {enCours && aRefaire && <div className="row"><button type="button" className="btn" onClick={() => preparer("annulee")}>Enregistrer et refaire la carte</button>{(ficheChangee || nouvellePhoto || datesChangees) && <button type="button" className="chip" onClick={remettre}>Abandonner</button>}</div>}
          {message && <div className={`al ${message.cls}`} role={message.cls === "bad" ? "alert" : "status"}>{message.texte}</div>}
        </div>
        {carte && (
          <div className="card">
            {active && !validation && !aRefaire && (peutValiderCarte(u)
              ? <>{absence.champ}<button type="button" className="btn" onClick={() => absence.manque() || agir(u, peutValiderCarte, () => { validerCarteService(u, carte, titreDe(auNom(u), association.signataires)); dite("Carte validée. Elle peut être imprimée."); })}>Valider la carte</button></>
              : <p className="note">La carte attend la validation du Directeur exécutif, ou du secrétaire général en son absence.</p>)}
            {imprimable && (
              <>
                <fieldset>
                  <legend>Support d'impression, à cocher</legend>
                  <div className="col" style={{ gap: 10 }}>{(Object.keys(SUPPORTS) as ChoixSupport[]).map((k) => <label className="ck" key={k}><input type="radio" name="support" checked={support === k} onChange={() => { setSupport(k); setMessage(null); }} /><span>{SUPPORTS[k]}</span></label>)}</div>
                </fieldset>
                {support === "direct" ? <ReglagePlateau p={plateau} /> : <p className="note">{support ? CONSIGNES[support] : "Cochez le support pour voir la consigne et l'aperçu."}</p>}
                <div className="row">
                  {signable && <button type="button" className="btn" disabled={!!tirage || bloque} onClick={() => void lancer(true, recto)}>{support === "epson" ? "Télécharger le recto et le verso" : recto ? "1. Imprimer le recto" : "Imprimer la carte"}</button>}
                  <button type="button" className="btn s" disabled={!!tirage || bloque} onClick={() => void lancer(false, recto)}>{support === "epson" ? "Télécharger" : recto ? "1. Imprimer le recto" : "Imprimer"} sans signature ni sceau</button>
                  {recto && <button type="button" className="btn s" disabled={!!tirage || bloque} onClick={() => void lancer(false, "verso")}>2. Imprimer le verso</button>}
                </div>
                {!signable && <p className="note">La signature et le sceau sortent pour {validation.nom ?? "la personne qui a validé cette carte"}.</p>}
              </>
            )}
            {active && validation && !peutValiderCarte(u) && <p className="note">L'impression revient au Directeur exécutif ou au secrétaire général.</p>}
            {enCours && (
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="chip" onClick={() => changerEtatService(u, carte, active ? "suspendue" : "active", !!validation)}>{active ? "Suspendre" : "Rétablir"}</button>
                {validation && <button type="button" className="chip" onClick={() => setQuestion("perdue")}>Déclarer perdue et remplacer</button>}
                <button type="button" className="chip" onClick={() => setQuestion("annulee")}>Annuler la carte</button>
              </div>
            )}
            {question && (
              <div className="al bad">
                <p>{question === "perdue" ? "L'ancien code QR ne sera plus valable. La nouvelle carte sera à valider." : "La carte ne pourra plus être rétablie et son code QR ne sera plus valable."}</p>
                <div className="row">
                  <button type="button" className="btn" onClick={() => { if (question === "perdue") return preparer("perdue"); changerEtatService(u, carte, "annulee", !!validation); setQuestion(null); dite("Carte annulée.", "warn"); }}>{question === "perdue" ? "Confirmer la perte" : "Confirmer l'annulation"}</button>
                  <button type="button" className="btn s" onClick={() => setQuestion(null)}>Garder la carte</button>
                </div>
              </div>
            )}
            <h2 className="petit">Suivi</h2>
            <div>{suivi.map(([k, t], i) => <div className="dl" key={i}><span>{k}</span><span className="num">{t}</span></div>)}</div>
            <NotesAssistance objet={`agents/${agent.id}`} seulement={/^carte/} dans={a.assistances} />
          </div>
        )}
      </div>
      <div className="card">
        <h2>Aperçu, 54 × 85,6 mm</h2>
        <div ref={ref} className={(tirage?.support ?? support) === "a4" ? "apercu-a4" : "service-detail"}>{(tirage?.support ?? support) === "a4" ? <PlancheService {...donnees} /> : <CarteDeServiceImprimee {...donnees} />}</div>
        {enCours && <p style={{ textAlign: "center" }}><a href={`/s/${carte.code}`} target="_blank" rel="noopener">Page ouverte par le code QR</a></p>}
      </div>
    </div>
  );
}
