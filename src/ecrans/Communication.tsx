import { useState } from "react";
import { CANAUX, controlerEnvoi, destinataires, GROUPES, lienDEnvoi, limiteSms, MODELES, numeroInternational, remplir, type Canal, type Envoi, type GenreDEnvoi, type GroupeDeMembres } from "../domaine/envois";
import { nomComplet, numeroDeFiche } from "../domaine/membre";
import { formatUsd } from "../domaine/montants";
import { peutEnvoyer, peutVoirEnvois } from "../domaine/roles";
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
            <h3>Envois récents</h3>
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
  const [canal, setCanal] = useState<Canal>("whatsapp");
  const [envoi, setEnvoi] = useState<Pick<Envoi, "id" | "genre" | "modele" | "texte" | "canal"> | null>(null);
  const [ouverts, setOuverts] = useState<string[]>([]);
  const message = useMessage();
  const modeles = MODELES.filter((m) => m.genre === genre);
  const reclame = genre === "rappel" || texte.includes("{montant}");
  const lignes = membres.map((m) => ({ m, resteCents: etat(m).resteCents })).sort((a, b) => nomComplet(a.m).localeCompare(nomComplet(b.m), "fr"));
  const possibles = destinataires(lignes, "actifs", reclame);
  const choisis = cible === "groupe" ? destinataires(lignes, groupe, reclame) : possibles.filter((l) => l.m.id === membreId);
  const sansRetard = cible === "groupe" ? !choisis.length && (reclame || groupe === "retard") : reclame && !possibles.length;
  const pour = (l: (typeof lignes)[number], t = texte) => remplir(t, { nom: nomComplet(l.m), montant: formatUsd(l.resteCents) });
  const exemple = choisis[0] ? pour(choisis[0]) : texte;
  const faits = envois.find((e) => e.id === envoi?.id)?.confirmes ?? [];

  /** Tout changement du message commence un autre envoi. */
  const changer = (f: () => void) => { f(); setEnvoi(null); setOuverts([]); message.effacer(); };
  const choisirModele = (nom: string) => { setModele(nom); setTexte(MODELES.find((m) => m.nom === nom)!.texte); };

  function preparer() {
    if (message.refuser([...controlerEnvoi(texte), ...(choisis.length ? [] : [sansRetard ? AUCUN_RETARD : cible === "membre" ? "Choisissez le membre." : "Personne ne correspond à ce groupe."])])) return;
    setEnvoi({ id: nouvelId(), genre, modele, texte: texte.trim(), canal });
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
        <span className="etiquette">Envoyer avec</span>
        <Puces nom="Envoyer avec" actif={canal} choisir={(x) => changer(() => setCanal(x))} choix={[["whatsapp", "WhatsApp"], ["sms", "SMS"]]} />
        {message.affiche}
        {!envoi && <button type="button" className="btn" onClick={preparer}>Préparer l'envoi</button>}
      </div>
      <div className="col">
        <div className="card">
          <h3>Aperçu</h3>
          <div className="bulle" style={{ whiteSpace: "pre-wrap" }}>{exemple}</div>
          <p className="note num">{exemple.length} caractères{canal === "sms" && exemple.length > limiteSms(exemple) ? " : ce texte sera facturé comme plusieurs SMS." : "."}</p>
        </div>
        {envoi && (
          <div className="card">
            <div className="mt"><h3>Envoi, une personne à la fois</h3><b className="num">{faits.length} sur {choisis.length} confirmé{faits.length > 1 ? "s" : ""}</b></div>
            <p className="note">L'application ouvre {CANAUX[canal]} sur ce téléphone avec le message prêt. La personne connectée l'envoie elle-même, puis le confirme ici. Rien ne part automatiquement.</p>
            {choisis.map((l) => {
              const numero = numeroInternational(l.m.telephone);
              const fait = faits.includes(l.m.id);
              const nom = nomComplet(l.m);
              return (
                <div className="ligne8" key={l.m.id}>
                  <div className="mt"><b>{nom}</b><span className={`tag ${fait ? "ok" : numero ? "" : "bad"}`}>{fait ? "Envoi confirmé" : numero ? "À envoyer" : "Impossible"}</span></div>
                  {!numero ? <span className="note">Aucun numéro sur la fiche</span> : !fait && (
                    <>
                      <a className="chip" style={{ alignSelf: "flex-start" }} href={lienDEnvoi(canal, numero, pour(l, envoi.texte))} target="_blank" rel="noopener" aria-label={`Ouvrir ${CANAUX[canal]} pour ${nom}`} onClick={() => setOuverts([...ouverts, l.m.id])}>Ouvrir {CANAUX[canal]}</a>
                      {ouverts.includes(l.m.id) && (
                        <div className="row" style={{ gap: 8 }}>
                          <span>Avez-vous envoyé le message ?</span>
                          <button type="button" className="btn s" aria-label={`Oui, envoyé à ${nom}`} onClick={() => confirmerEnvoi(u, envoi, faits, l.m.id)}>Oui, envoyé</button>
                          <button type="button" className="chip" aria-label={`Non envoyé à ${nom}`} onClick={() => setOuverts(ouverts.filter((x) => x !== l.m.id))}>Non</button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
