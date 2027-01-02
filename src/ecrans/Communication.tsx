import { useState } from "react";
import { CANAUX, controlerEnvoi, destinataires, GROUPES, lienDEnvoi, MODELES, nombreDeSms, numeroInternational, remplir, type Canal, type Envoi, type GenreDEnvoi, type GroupeDeMembres } from "../domaine/envois";
import { nomComplet, numeroDeFiche } from "../domaine/membre";
import { formatUsd } from "../domaine/montants";
import { peutEnvoyer, peutVoirEnvois } from "../domaine/roles";
import { surTelephone } from "../domaine/telephone";
import { useListe } from "../donnees/administration";
import { nouvelId } from "../donnees/envoi";
import { confirmerEnvoi } from "../donnees/envois";
import { useMagasin } from "../donnees/magasin";
import { Cadre, leJour, Puces, useMessage } from "./modules/commun";

const RECENTS = 30;
const AUCUN_RETARD = "Aucun membre en retard.";

export function Communication() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirEnvois(u);
  const { liste } = useListe<Envoi>(ouvert ? "envois" : null, "le", RECENTS);
  return (
    <Cadre titre="Communication" chemin="/communication" ouvert={ouvert} donnees={liste ?? null}>
      {(envois) => (
        <>
          {peutEnvoyer(u) ? <Preparer envois={envois} /> : <div className="al info">Le comptable et le secrétaire administratif envoient les messages. Votre rôle consulte les envois.</div>}
          <div className="card">
            <h2 className="petit">Envois récents</h2>
            {!envois.length && <p>Aucun envoi.</p>}
            {[...envois].sort((a, b) => b.le - a.le).map((e) => (
              <div className="ligne8" key={e.id}>
                <div className="mt"><span>{leJour(e.le)} · {e.modele} · {CANAUX[e.canal]} · {e.parNom}</span><b className="num">{e.confirmes.length} confirmé{e.confirmes.length > 1 ? "s" : ""}</b></div>
              </div>
            ))}
          </div>
        </>
      )}
    </Cadre>
  );
}

function Preparer({ envois }: { envois: Envoi[] }) {
  const { utilisateur: u, membres, etat } = useMagasin();
  const [genre, setGenre] = useState<GenreDEnvoi>("annonce");
  const [modele, setModele] = useState(MODELES[0]!.nom);
  const [texte, setTexte] = useState(MODELES[0]!.texte);
  const [cible, setCible] = useState<"membre" | "groupe">("groupe");
  const [groupe, setGroupe] = useState<GroupeDeMembres>("actifs");
  const [membreId, setMembreId] = useState("");
  /** Le registre garde un envoi par moyen : WhatsApp et SMS ont chacun leur identifiant. */
  const [envoi, setEnvoi] = useState<(Pick<Envoi, "genre" | "modele" | "texte"> & { ids: Record<Canal, string> }) | null>(null);
  const message = useMessage();
  const modeles = MODELES.filter((m) => m.genre === genre);
  const reclame = genre === "rappel" || texte.includes("{montant}");
  const lignes = membres.map((m) => ({ m, resteCents: etat(m).resteCents })).sort((a, b) => nomComplet(a.m).localeCompare(nomComplet(b.m), "fr"));
  const possibles = destinataires(lignes, "actifs", reclame);
  const choisis = cible === "groupe" ? destinataires(lignes, groupe, reclame) : possibles.filter((l) => l.m.id === membreId);
  const sansRetard = cible === "groupe" ? !choisis.length && (reclame || groupe === "retard") : reclame && !possibles.length;
  const pour = (l: (typeof lignes)[number], t = texte) => remplir(t, { nom: nomComplet(l.m), montant: formatUsd(l.resteCents) });
  const exemple = choisis[0] ? pour(choisis[0]) : texte;
  const faitsPar = (canal: Canal) => envois.find((e) => e.id === envoi?.ids[canal])?.confirmes ?? [];
  const faits = [...new Set([...faitsPar("whatsapp"), ...faitsPar("sms")])];
  const telephone = surTelephone();

  /** Tout changement du message commence un autre envoi. */
  const changer = (f: () => void) => { f(); setEnvoi(null); message.effacer(); };
  const choisirModele = (nom: string) => { setModele(nom); setTexte(MODELES.find((m) => m.nom === nom)!.texte); };

  function preparer() {
    if (message.refuser([...controlerEnvoi(texte), ...(choisis.length ? [] : [sansRetard ? AUCUN_RETARD : cible === "membre" ? "Choisissez le membre." : "Personne ne correspond à ce groupe."])])) return;
    setEnvoi({ ids: { whatsapp: nouvelId(), sms: nouvelId() }, genre, modele, texte: texte.trim() });
  }

  return (
    <div className="cote">
      <div className="card">
        <Puces nom="Genre de message" actif={genre} choisir={(x) => changer(() => { setGenre(x); choisirModele(MODELES.find((m) => m.genre === x)!.nom); setGroupe(x === "rappel" ? "retard" : "actifs"); setMembreId(""); })} choix={[["annonce", "Annonce"], ["rappel", "Rappel de cotisation"]]} />
        <label className="f">Modèle<select value={modele} onChange={(e) => changer(() => choisirModele(e.target.value))}>{modeles.map((m) => <option key={m.nom}>{m.nom}</option>)}</select></label>
        <span className="etiquette">Pour</span>
        <Puces nom="Pour" actif={cible} choisir={(x) => changer(() => setCible(x))} choix={[["membre", "Un membre"], ["groupe", "Un groupe"]]} />
        {cible === "groupe"
          ? <label className="f">Groupe<select value={groupe} onChange={(e) => changer(() => setGroupe(e.target.value as GroupeDeMembres))}>{Object.entries(GROUPES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          : <label className="f">Membre<select value={membreId} onChange={(e) => changer(() => setMembreId(e.target.value))}><option value="">Choisir</option>{possibles.map((l) => <option key={l.m.id} value={l.m.id}>{nomComplet(l.m)} · {numeroDeFiche(l.m)}</option>)}</select></label>}
        {sansRetard && !message.affiche && <div className="al info">{AUCUN_RETARD}</div>}
        <label className="f">Texte<textarea rows={5} maxLength={1000} value={texte} onChange={(e) => { const t = e.target.value; changer(() => setTexte(t)); }} /></label>
        <p className="note">{"{nom} et {montant} sont remplacés pour chaque destinataire."}</p>
        {message.affiche}
        {!envoi && <button type="button" className="btn" onClick={preparer}>Préparer l'envoi</button>}
      </div>
      <div className="col">
        <div className="card">
          <h2 className="petit">Aperçu</h2>
          <div className="bulle" style={{ whiteSpace: "pre-wrap" }}>{exemple}</div>
          <p className="note num">Par SMS, ce texte part en {nombreDeSms(exemple)} SMS ({exemple.length} caractères).</p>
        </div>
        {envoi && (
          <div className="card">
            <div className="mt"><h2 className="petit">Envoi, une personne à la fois</h2><b className="num">{faits.length} sur {choisis.length} confirmé{faits.length > 1 ? "s" : ""}</b></div>
            <div className="al info">Le message part de votre téléphone et de votre numéro, avec votre propre forfait, pas de la plateforme. Envoyez-le vous-même, puis confirmez-le ici. Si la personne n'est pas sur WhatsApp, envoyez-lui le même message par SMS.</div>
            {choisis.map((l) => <Destinataire key={`${envoi.ids.sms}${l.m.id}`} nom={nomComplet(l.m)} telephoneDeLaFiche={l.m.telephone} texte={pour(l, envoi.texte)} fait={faits.includes(l.m.id)} telephone={telephone}
              confirmer={(canal) => { const { ids, ...e } = envoi; confirmerEnvoi(u, { ...e, id: ids[canal], canal }, faitsPar(canal), l.m.id); }} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Une ligne par personne. Le numéro saisi ici sert à cet envoi seulement : la fiche ne change pas. */
function Destinataire({ nom, telephoneDeLaFiche, texte, fait, telephone, confirmer }: { nom: string; telephoneDeLaFiche: string; texte: string; fait: boolean; telephone: boolean; confirmer: (canal: Canal) => void }) {
  const surLaFiche = numeroInternational(telephoneDeLaFiche) !== null;
  const [saisi, setSaisi] = useState<string | null>(surLaFiche ? null : "");
  const [ouvert, setOuvert] = useState<Canal | null>(null);
  const numero = numeroInternational(saisi ?? telephoneDeLaFiche);
  return (
    <div className="ligne8">
      <div className="mt"><b>{nom}</b><span className={`tag ${fait ? "ok" : numero ? "" : "warn"}`}>{fait ? "Envoi confirmé" : numero ? "À envoyer" : "Numéro à saisir"}</span></div>
      {!fait && (
        <>
          {saisi === null
            ? <div className="row" style={{ gap: 8 }}><span className="num">+{numero}</span><button type="button" className="chip" aria-label={`Autre numéro pour ${nom}`} onClick={() => setSaisi("")}>Autre numéro</button></div>
            : <label className="f">{surLaFiche ? "Autre numéro" : "Numéro absent de la fiche"}<input type="tel" aria-label={`Numéro de ${nom}`} value={saisi} onChange={(e) => setSaisi(e.target.value)} /><small>{saisi.trim() && !numero ? "Ce numéro n'est pas complet." : "Pour cet envoi seulement. La fiche ne change pas."}</small></label>}
          <div className="row" style={{ gap: 8 }}>
            {(Object.keys(CANAUX) as Canal[]).map((canal) => telephone && numero
              ? <a key={canal} className="chip" href={lienDEnvoi(canal, numero, texte)} {...(canal === "whatsapp" ? { target: "_blank", rel: "noopener" } : {})} aria-label={`${CANAUX[canal]} pour ${nom}`} onClick={() => setOuvert(canal)}>{CANAUX[canal]}</a>
              : <button key={canal} type="button" className="chip" disabled aria-label={`${CANAUX[canal]} pour ${nom}`}>{CANAUX[canal]}</button>)}
            {!telephone && <span className="note">Envoyez depuis votre téléphone</span>}
          </div>
          {ouvert && (
            <div className="row" style={{ gap: 8 }}>
              <span>Avez-vous envoyé le message par {CANAUX[ouvert]} ?</span>
              <button type="button" className="btn s" aria-label={`Oui, envoyé à ${nom}`} onClick={() => confirmer(ouvert)}>Oui, envoyé</button>
              <button type="button" className="chip" aria-label={`Non envoyé à ${nom}`} onClick={() => setOuvert(null)}>Non</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
