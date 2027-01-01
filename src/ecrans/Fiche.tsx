import { useState, type ReactNode } from "react";
import { usePhoto } from "../composants/photo";
import { PhotoAbsente, Portrait } from "../composants/Portrait";
import { NotesAssistance } from "../composants/Assistance";
import { Coquille } from "../composants/Coquille";
import { GrilleDesMois } from "../composants/GrilleDesMois";
import { Lien } from "../composants/Route";
import { carteAProposer, etatDeCarte } from "../domaine/carte";
import { detailDuReste, lignesDeVersements, type ChampModifiable } from "../domaine/fiche";
import { nomComplet, numeroDeFiche, STATUTS, type Membre } from "../domaine/membre";
import { aPartirDe, categoriePrevue, exemptionEnCours, LIBELLES_DES_CHAMPS, texteDExemption } from "../domaine/modification";
import { ajouterMois, aujourdhui, finDuMois, formatDate, moisDe, nomLong } from "../domaine/mois";
import { formatUsd } from "../domaine/montants";
import { resteDu } from "../domaine/repartition";
import { peutEditerFiches, peutEncaisser, peutExempter, peutPreparerCarte, peutVoirCartes } from "../domaine/roles";
import { tarifDuMois } from "../domaine/tarifs";
import { preparerCarte } from "../donnees/cartes";
import { useMagasin } from "../donnees/magasin";
import { lirePhoto } from "../donnees/membres";
import { Carte } from "../impressions/Carte";

export function Fiche({ membreId }: { membreId: string | null }) {
  const d = useMagasin();
  const m = d.membres.find((x) => x.id === membreId);
  return (
    <Coquille titre="Fiche du membre" chemin="/membres">
      {m ? <Detail m={m} /> : (
        <div className="card">
          <p>{d.charge ? "Membre introuvable sur cet appareil." : "Chargement de la fiche…"}</p>
          <div className="row"><Lien a="/membres" className="btn">Chercher un membre</Lien></div>
        </div>
      )}
    </Coquille>
  );
}

const IDENTITE: ChampModifiable[] = ["nom", "prenom", "postnom", "sexe", "lieuNaissance", "dateNaissance", "etatCivil", "profession", "etudes", "province", "nationalite", "qualite"];
const COORDONNEES: ChampModifiable[] = ["adresse", "telephone", "email"];

function Detail({ m }: { m: Membre }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const jour = aujourdhui();
  const mois = moisDe(jour);
  const annee = mois.slice(0, 4);
  const e = d.etat(m);
  const categorie = d.categorieDe(m);
  const carte = d.carteActive(m);
  const soldee = e.adhesion.soldee;
  const reste = e.adhesion.resteCents + e.resteCents;
  const arriere = resteDu(e.mois, ajouterMois(`${annee}-01`, -1));

  const lecture = usePhoto(m.id, d.enLigne);
  const photo = lecture.photo ?? null;

  const exemption = exemptionEnCours(m.exemptions, mois);
  const prevue = categoriePrevue(m, mois);
  const lire = (k: ChampModifiable) => (k === "dateNaissance" ? m.dateNaissance && formatDate(m.dateNaissance) : m[k]);
  const champs = (liste: ChampModifiable[], classe: string): ReactNode =>
    <div className={classe}>{liste.map((k) => <div className="dl" key={k}><span>{LIBELLES_DES_CHAMPS[k]}</span><span>{lire(k)}</span></div>)}</div>;

  return (
    <>
      <div className="fiche">
        <div className="col">
          <div className="card tete">
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              <Portrait {...lecture} />
              <div className="col" style={{ gap: 5 }}>
                <h2>{nomComplet(m)}</h2>
                <span className="note num">Fiche {m.numero} / {m.annee}</span>
                <span>{categorie && `${categorie.nom} · ${formatUsd(tarifDuMois(categorie.tarifs, mois).cotisationCents)} par mois`}</span>
                <span className="row" style={{ gap: 6 }}><span className={`tag ${m.statut === "actif" ? "ok" : ""}`}>{STATUTS[m.statut]}</span>{exemption && <span className="tag">Exempté</span>}{m.situations.map((s) => <span className="tag" key={s}>{s}</span>)}</span>
              </div>
            </div>
            <PhotoAbsente {...lecture} />
            {exemption && <p className="note">Exempté de cotisation {texteDExemption(exemption)}.</p>}
            <NotesAssistance objet={`membres/${m.id}`} />
            {prevue && <p className="note">{d.categories.find((c) => c.id === prevue.categorieId)?.nom} {aPartirDe(prevue.depuis)}.</p>}
            <div className={`al ${reste > 0 ? "warn" : "ok"}`}>
              <strong className="note" style={{ color: "inherit" }}>Reste à payer au {formatDate(finDuMois(mois))}</strong>
              <div className="big num">{formatUsd(reste)}</div>
              <span className="note" style={{ color: "inherit" }}>{soldee ? detailDuReste(e.mois, mois) : `Adhésion : ${formatUsd(e.adhesion.resteCents)}.`}</span>
            </div>
            <div className="row">
              {peutEncaisser(u, jour) && <Lien a={`/encaisser?membre=${m.id}`} className="btn">Encaisser</Lien>}
              {(peutEditerFiches(u) || peutExempter(u)) && <Lien a={`/modifier-fiche?membre=${m.id}`} className="btn s">{peutEditerFiches(u) ? "Modifier" : "Exemption de cotisation"}</Lien>}
              <Lien a={`/fiche-adhesion?membre=${m.id}`} className="btn s">Imprimer la fiche</Lien>
            </div>
          </div>
          <div className="col identite">
            <div className="card"><h2>Identité</h2>{champs(IDENTITE, "deux-colonnes")}</div>
            <div className="card"><h2>Coordonnées</h2>{champs(COORDONNEES, "")}</div>
            <div className="card">
              <h2>Adhésion et carte</h2>
              <div className="dl"><span>Adhésion</span><span className="num">{soldee ? `${formatUsd(e.adhesion.duCents)}, soldée${e.adhesion.dateSolde ? ` le ${formatDate(e.adhesion.dateSolde)}` : ""}` : `${formatUsd(e.adhesion.verseCents)} sur ${formatUsd(e.adhesion.duCents)}, reste ${formatUsd(e.adhesion.resteCents)}`}</span></div>
              <div className="dl"><span>Déclaration signée</span><span className="num">{m.declarationLe ? formatDate(m.declarationLe) : "Non"}</span></div>
              <div className="dl"><span>Carte de membre</span><span className="num">{carte ? `Préparée le ${formatDate(carte.delivreeLe)}, ${{ avalider: "à valider", aimprimer: "validée", imprimee: "imprimée" }[etatDeCarte(carte.code, d)]}` : soldee ? "Non préparée" : "Après le solde de l'adhésion"}</span></div>
              {carte && m.statut === "actif" && peutVoirCartes(u) && <Lien a={`/cartes?membre=${m.id}`} className="btn s">Voir la carte</Lien>}
              {m.statut === "actif" && peutPreparerCarte(u, jour) && carteAProposer(m.id, soldee, carte ? [carte] : []) && <Preparer m={m} />}
            </div>
          </div>
        </div>
        <div className="col droite">
          <div className="card">
            <h2>Cotisations {annee}</h2>
            <GrilleDesMois etat={e} annee={annee} moisCourant={mois} />
            <p className="note">
              Vert : payé. Orange : partiel, avec le reste. Rouge : dû. Pointillé : rien de dû ou à venir.{" "}
              {e.premierMois ? `Premier mois dû : ${nomLong(e.premierMois).toLowerCase()}${e.adhesion.dateSolde ? ` (adhésion soldée le ${formatDate(e.adhesion.dateSolde)})` : ""}. ` : "Pas de cotisation due avant le solde de l'adhésion. "}
              {arriere > 0 ? `Arriéré des années passées : ${formatUsd(arriere)}.` : "Aucun arriéré d'années passées."}
            </p>
          </div>
          <Versements m={m} />
        </div>
      </div>
      <section className="card" aria-label="Aperçu de la carte">
        <h2>Aperçu de la carte</h2>
        <div className="row" style={{ gap: 20 }}>
          <Carte apercu membre={m} association={d.association} categorie={categorie?.nom ?? ""} photo={photo} />
          <div className="col" style={{ gap: 2 }}><span className="note">Reste à payer</span><strong className="big num">{formatUsd(reste)}</strong><span className="note">{soldee ? (reste > 0 ? "L'adhésion est soldée ; il reste des cotisations à payer." : "L'adhésion est soldée.") : "La carte est délivrée quand l'adhésion est entièrement payée."}</span></div>
        </div>
      </section>
    </>
  );
}

function Versements({ m }: { m: Membre }) {
  const d = useMagasin();
  const lignes = lignesDeVersements(m, d.versements, d.annules, d.carnets, (id) => d.motifDe(m, id));
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}><h2>Versements</h2><Lien a={`/versements?q=${encodeURIComponent(numeroDeFiche(m))}`} className="chip">Historique et annulation</Lien></div>
      {lignes.length === 0 && <p>Aucun versement.</p>}
      {lignes.map((l) => (
        <div className="versement" key={l.cle}>
          <div className={l.annule ? "raye" : ""}><strong>{l.motif}</strong><strong className="num">{l.somme}</strong></div>
          <div className="note num">{l.reference}</div>
        </div>
      ))}
    </div>
  );
}

function Preparer({ m }: { m: Membre }) {
  const d = useMagasin();
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");

  async function preparer() {
    setOccupe(true);
    setErreur("");
    try {
      preparerCarte(d.utilisateur, m, d.copieDe(m, await lirePhoto(m.id)));
    } catch {
      setErreur("La photo de ce membre n'est pas sur cet appareil. Préparez la carte quand vous aurez internet.");
      setOccupe(false);
    }
  }

  return (
    <>
      <button type="button" className="btn s" disabled={occupe} onClick={() => void preparer()}>Préparer la carte</button>
      {erreur && <div className="al warn" role="alert">{erreur}</div>}
    </>
  );
}
