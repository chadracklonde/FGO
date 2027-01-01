import { useState, type HTMLInputTypeAttribute, type ReactNode } from "react";
import { Coquille } from "../composants/Coquille";
import { usePhoto } from "../composants/photo";
import { Lien } from "../composants/Route";
import { dateDeMiseEnService } from "../domaine/association";
import type { ChampModifiable } from "../domaine/fiche";
import { estMineur, nomComplet, SITUATIONS, STATUTS, type Membre, type Statut } from "../domaine/membre";
import {
  aPartirDe, categoriePrevue, champsDeLaModification, controlerSaisie, enToutesLettres, exemptionEnCours, LIBELLES_DES_CHAMPS, lignesDeChangements, saisieDepuis, texteDExemption, type SaisieDeFiche,
} from "../domaine/modification";
import { ajouterMois, aujourdhui, moisDe, nomLong, suiteDeMois } from "../domaine/mois";
import { formatUsd, lireMontant } from "../domaine/montants";
import { categorieDuMois } from "../domaine/repartition";
import { peutEditerFiches, peutExempter, peutModifierAdhesion } from "../domaine/roles";
import { tarifDuMois } from "../domaine/tarifs";
import type { Mois } from "../domaine/types";
import { reduirePhoto } from "../donnees/images";
import { useMagasin } from "../donnees/magasin";
import { modifierMembre } from "../donnees/membres";
import { Silhouette } from "../impressions/Carte";
import { ETATS_CIVILS, ETUDES, SEXES } from "./Adhesion";
import { parMontant } from "./Membres";

export function ModifierFiche({ membreId }: { membreId: string | null }) {
  const d = useMagasin();
  const m = d.membres.find((x) => x.id === membreId);
  return (
    <Coquille titre="Modifier la fiche" chemin="/membres">
      {m ? <Formulaire m={m} /> : (
        <div className="card">
          <p>{d.charge ? "Membre introuvable sur cet appareil." : "Chargement de la fiche…"}</p>
          <div className="row"><Lien a="/membres" className="btn">Chercher un membre</Lien></div>
        </div>
      )}
    </Coquille>
  );
}

const TYPES: Partial<Record<ChampModifiable, HTMLInputTypeAttribute | string[]>> = {
  dateNaissance: "date", declarationLe: "date", telephone: "tel", email: "email", sexe: SEXES, etatCivil: ETATS_CIVILS, etudes: ETUDES,
};
const IDENTITE: ChampModifiable[] = ["nom", "postnom", "prenom", "lieuNaissance", "dateNaissance", "sexe", "etatCivil", "profession", "etudes", "province", "nationalite", "qualite", "declarationLe"];

function Bloc({ titre, zone, verrou, children }: { titre: string; zone: string; verrou: boolean; children: ReactNode }) {
  return (
    <section className={`card zone-${zone}`} aria-label={titre}>
      <h2>{titre}</h2>
      {verrou && <p className="note">Lecture seule pour ce rôle.</p>}
      <fieldset disabled={verrou} className="bloc">{children}</fieldset>
    </section>
  );
}

function ChoixDuMois({ label, valeur, liste, change }: { label: string; valeur: Mois; liste: Mois[]; change: (m: Mois) => void }) {
  return <label className="f">{label}<select value={valeur} onChange={(e) => change(e.target.value)}>{liste.map((x) => <option key={x} value={x}>{enToutesLettres(x)}</option>)}</select></label>;
}

function Formulaire({ m }: { m: Membre }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const jour = aujourdhui();
  const mois = moisDe(jour);
  const fiche = peutEditerFiches(u);
  const adhesion = peutModifierAdhesion(u);
  const exempte = peutExempter(u);

  // La saisie part de la fiche à l'ouverture : ce qu'une autre personne change entre-temps reste intact.
  const [depart, setDepart] = useState(() => saisieDepuis(m, mois));
  const [f, setF] = useState(depart);
  const [photo, setPhoto] = useState<string | null>(null);
  /** Photo déjà enregistrée ici, avant que la lecture de la fiche la retrouve. */
  const [envoyee, setEnvoyee] = useState<string | null>(null);
  const [message, setMessage] = useState<{ cls: string; texte: string } | null>(null);
  const [exDe, setExDe] = useState(mois);
  const [exA, setExA] = useState("");
  const [exErreur, setExErreur] = useState("");
  const { photo: lue } = usePhoto(m.id, d.enLigne);
  const actuelle = envoyee ?? lue ?? null;

  const mettre = (o: Partial<SaisieDeFiche>) => { setF((x) => ({ ...x, ...o })); setMessage(null); };
  const champ = (k: ChampModifiable) => {
    const type = TYPES[k] ?? "text";
    const valeur = { value: f[k], onChange: (e: { target: { value: string } }) => mettre({ [k]: e.target.value }) };
    return (
      <label className="f" key={k}>{LIBELLES_DES_CHAMPS[k]}
        {typeof type === "string" ? <input type={type} max={type === "date" ? jour : undefined} {...valeur} /> : <select {...valeur}><option value="">Choisir</option>{type.map((o) => <option key={o}>{o}</option>)}</select>}
      </label>
    );
  };

  const prochains = suiteDeMois(mois, ajouterMois(mois, 2));
  const nomDeCategorie = (id: string) => d.categories.find((c) => c.id === id)?.nom ?? "";
  const cotisation = (id: string, x: Mois) => formatUsd(tarifDuMois(d.categories.find((c) => c.id === id)?.tarifs ?? [], x).cotisationCents);
  const prevue = categoriePrevue(m, mois);
  const bascule = (f.statut === "actif") !== (depart.statut === "actif");
  const mineur = m.type === "personne" && f.dateNaissance !== "" && estMineur(f.dateNaissance, jour);
  const exemption = f.exemption === undefined ? exemptionEnCours(m.exemptions, mois) : f.exemption;
  const retiree = f.exemption === null;
  const lignes = lignesDeChangements(m, depart, f, { nomDeCategorie, moisCourant: mois, photo: photo !== null });

  // Corriger l'adhésion peut déplacer le premier mois dû.
  const change = f.adhesion !== depart.adhesion || f.dateAdhesion !== depart.dateAdhesion;
  const lisible = change && f.dateAdhesion !== "" && lireMontant(f.adhesion, "USD") !== null;
  const premierAvant = d.etat(m).premierMois;
  const premierApres = lisible ? d.etat({ ...m, ...champsDeLaModification(m, depart, { ...depart, dateAdhesion: f.dateAdhesion, adhesion: f.adhesion }, mois) }).premierMois : premierAvant;
  const nomDuMois = (x: Mois | null) => (x ? enToutesLettres(x) : "aucun avant le solde de l'adhésion");

  async function choisirPhoto(fichier: File | undefined) {
    if (!fichier) return;
    try {
      setPhoto(await reduirePhoto(fichier));
      setMessage(null);
    } catch {
      setMessage({ cls: "bad", texte: "Cette image n'a pas pu être lue. Prenez une autre photo." });
    }
  }

  function annuler() {
    const s = saisieDepuis(m, mois);
    setDepart(s);
    setF(s);
    setPhoto(null);
    setMessage(null);
    setExErreur("");
  }

  function accorder() {
    if (exA && exA < exDe) return setExErreur("Le dernier mois précède le premier.");
    setExErreur("");
    mettre({ exemption: { de: exDe, a: exA || null } });
  }

  function enregistrer() {
    if (!lignes.length) return setMessage({ cls: "bad", texte: "Aucun changement à enregistrer." });
    if (!d.complet) return setMessage({ cls: "bad", texte: "Cet appareil doit se connecter une première fois à internet pour recevoir les données." });
    const manque = fiche ? controlerSaisie(m, depart, f, { jour, miseEnService: dateDeMiseEnService(d.association), moisCourant: mois, peutModifierAdhesion: adhesion }) : [];
    if (manque.length) return setMessage({ cls: "bad", texte: `Pour enregistrer, complétez : ${manque.join(", ")}.` });
    const champs = champsDeLaModification(m, depart, f, mois);
    const apres = { ...m, ...champs };
    const carte = d.carteActive(m);
    modifierMembre(u.uid, m, champs, {
      ...(photo && { photo }),
      ...(carte && { carte: { code: carte.code, avant: d.copieDe(m, actuelle), apres: d.copieDe(apres, photo ?? actuelle) } }),
    });
    const s = saisieDepuis(apres, mois);
    setDepart(s);
    setF(s);
    setMessage({ cls: "ok", texte: "Fiche enregistrée. L'ancienne valeur reste dans le journal." });
    if (photo) setEnvoyee(photo);
    setPhoto(null);
  }
  const visible = photo ?? actuelle;

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <div><h2>{nomComplet(m)}</h2><span className="note num">{m.numero} / {m.annee}</span></div>
        <Lien a={`/fiche?membre=${m.id}`}>Retour à la fiche</Lien>
      </div>
      <div className={`al ${fiche || exempte ? "ok" : "warn"}`}>
        {adhesion ? "Vous modifiez la fiche et l'adhésion." : fiche ? "Vous modifiez la fiche. L'adhésion et les exemptions sont réservées à d'autres rôles." : exempte ? "Vous consultez la fiche et décidez des exemptions de cotisation." : "Lecture seule : ce rôle ne modifie pas les fiches."}
      </div>
      <div className="modifier">
        <div className="col">
          <Bloc titre="Photo" zone="photo" verrou={!fiche}>
            <div className="row" style={{ gap: 14 }}>
              <div className="portrait">{visible ? <img src={visible} alt="Photo du membre" /> : <Silhouette />}</div>
              {fiche && <label className="btn s fichier">{visible ? "Changer la photo" : "Ajouter une photo"}<input type="file" accept="image/*" onChange={(e) => { void choisirPhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>}
            </div>
            <p className="note">La photo est réduite sur l'appareil avant l'envoi.</p>
          </Bloc>
          <Bloc titre="Coordonnées" zone="texte" verrou={!fiche}>{(["adresse", "telephone", "email"] as const).map(champ)}</Bloc>
          <Bloc titre="Identité" zone="texte" verrou={!fiche}>
            <div className="g2 large">{IDENTITE.map(champ)}</div>
            {mineur && <div className="al warn">Personne mineure : la photo, l'historique et le reste à payer sont masqués sur la page publique du code QR.</div>}
          </Bloc>
        </div>
        <div className="col">
          <Bloc titre="Statut" zone="statut" verrou={!fiche}>
            <label className="f">Statut<select value={f.statut} onChange={(e) => mettre({ statut: e.target.value as Statut })}>{Object.entries(STATUTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
            {bascule && <ChoixDuMois label="À partir de" valeur={f.moisStatut} liste={prochains} change={(moisStatut) => mettre({ moisStatut })} />}
            {f.statut !== depart.statut && (
              <div className="al warn">
                {f.statut === "actif" ? `Les cotisations reprennent ${aPartirDe(f.moisStatut)}.` : bascule ? `Aucune cotisation due ${aPartirDe(f.moisStatut)}. Les mois impayés avant restent dus.` : "Les mois sans cotisation ne changent pas."}
                {f.statut === "sorti" && " La fiche et ses reçus sont conservés."}
                {bascule && d.carteActive(m) && (f.statut === "actif" ? " La carte redevient valable dès l'enregistrement." : " La carte n'est plus valable dès l'enregistrement.")}
              </div>
            )}
          </Bloc>
          <Bloc titre="Catégorie" zone="statut" verrou={!fiche}>
            <label className="f">Catégorie
              <select value={f.categorieId} onChange={(e) => mettre({ categorieId: e.target.value, annulerPrevu: false })}>
                {d.categories.filter((c) => c.active || c.id === depart.categorieId).sort(parMontant(mois)).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </label>
            {f.categorieId !== depart.categorieId && (
              <>
                <ChoixDuMois label="Mois d'effet" valeur={f.moisCategorie} liste={prochains} change={(moisCategorie) => mettre({ moisCategorie })} />
                <div className="al warn">{nomLong(f.moisCategorie)} et après : {cotisation(f.categorieId, f.moisCategorie)} par mois. Avant ce mois : {cotisation(categorieDuMois(m.categories, ajouterMois(f.moisCategorie, -1)), ajouterMois(f.moisCategorie, -1))}.</div>
              </>
            )}
            {prevue && f.categorieId === depart.categorieId && (
              <div className="al info">
                Changement déjà prévu : {nomDeCategorie(prevue.categorieId)}, {aPartirDe(prevue.depuis)}.{" "}
                {fiche && <button type="button" className="chip" aria-pressed={f.annulerPrevu} onClick={() => mettre({ annulerPrevu: !f.annulerPrevu })}>{f.annulerPrevu ? "Garder ce changement" : "Annuler ce changement"}</button>}
              </div>
            )}
            <p className="note">Un mois en retard reste dû à la catégorie et au tarif de ce mois.</p>
          </Bloc>
          <Bloc titre="Situation" zone="statut" verrou={!fiche}>
            <div className="row" style={{ gap: 6 }}>
              {SITUATIONS.map((s) => {
                const on = f.situations.includes(s);
                return <button key={s} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => mettre({ situations: on ? f.situations.filter((x) => x !== s) : [...f.situations, s] })}>{s}</button>;
              })}
            </div>
            <p className="note">La situation n'apparaît jamais sur la page publique.</p>
          </Bloc>
          {exempte && (
            <section className="card zone-statut exemption" aria-label="Exemption de cotisation">
              <h2>Exemption de cotisation</h2>
              {exemption ? (
                <>
                  <div className="al ok">Exempté de cotisation {texteDExemption(exemption)}.</div>
                  <button type="button" className="btn s" onClick={() => mettre({ exemption: f.exemption ? undefined : null })}>Retirer cette exemption</button>
                </>
              ) : retiree ? (
                <>
                  <div className="al warn">L'exemption prend fin : les cotisations sont dues {aPartirDe(mois)}. Les mois déjà exemptés le restent.</div>
                  <button type="button" className="btn s" onClick={() => mettre({ exemption: undefined })}>Garder l'exemption</button>
                </>
              ) : (
                <>
                  <div className="g2">
                    <ChoixDuMois label="Du mois" valeur={exDe} liste={suiteDeMois(mois, ajouterMois(mois, 11))} change={(x) => { setExDe(x); setExErreur(""); }} />
                    <label className="f">Au mois
                      <select value={exA} onChange={(e) => { setExA(e.target.value); setExErreur(""); }}><option value="">sans date de fin</option>{suiteDeMois(mois, ajouterMois(mois, 23)).map((x) => <option key={x} value={x}>{enToutesLettres(x)}</option>)}</select>
                    </label>
                  </div>
                  <button type="button" className="btn s" onClick={accorder}>Accorder l'exemption</button>
                </>
              )}
              {exErreur && <div className="al bad" role="alert">{exErreur}</div>}
              <p className="note">Décidée par le Directeur exécutif. Les mois couverts ne sont pas dus ; les mois impayés avant restent dus.</p>
            </section>
          )}
          <Bloc titre="Adhésion" zone="texte" verrou={!adhesion}>
            <div className="g2 large">
              <label className="f">Date d'adhésion<input type="date" max={jour} value={f.dateAdhesion} onChange={(e) => mettre({ dateAdhesion: e.target.value })} /></label>
              <label className="f">Montant de l'adhésion (USD)<input inputMode="decimal" autoComplete="off" value={f.adhesion} onChange={(e) => mettre({ adhesion: e.target.value })} /></label>
            </div>
            {premierApres !== premierAvant && <div className="al warn">Premier mois dû : {nomDuMois(premierAvant)} → {nomDuMois(premierApres)}.</div>}
            <p className="note">Réservée au super admin et au conseil d'administration en modification. Les reçus déjà émis ne changent pas.</p>
          </Bloc>
        </div>
      </div>
      {(fiche || exempte) && (
        <section className="card" aria-label="Changements">
          <h2>Changements</h2>
          {lignes.map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span>{v}</span></div>)}
          {!lignes.length && <p className="note">Aucun changement.</p>}
          {message && <div className={`al ${message.cls}`} role={message.cls === "bad" ? "alert" : "status"}>{message.texte}</div>}
          <div className="row"><button type="button" className="btn" onClick={enregistrer}>Enregistrer</button><button type="button" className="btn s" onClick={annuler}>Annuler les changements</button></div>
          <p className="note">Le journal garde l'auteur, la date et l'ancienne valeur. L'ancienne photo n'est pas gardée.</p>
        </section>
      )}
    </>
  );
}
