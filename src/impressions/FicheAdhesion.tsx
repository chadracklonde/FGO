import { Logo } from "../composants/Logo";
import type { Association } from "../domaine/association";
import { nomComplet, numeroDeFiche, type Membre } from "../domaine/membre";
import { formatDate } from "../domaine/mois";
import { formatUsd } from "../domaine/montants";

const POINTS = "……………………………………………";

/** Fiche d'adhésion au format A4, remplie ou vierge (sans membre), à signer à la main. */
export function FicheAdhesion({ association: a, membre: m, categorie, photo }: { association: Association; membre?: Membre; categorie?: string; photo?: string | null }) {
  const date = (d: string | null | undefined) => (d ? formatDate(d) : "");
  const noms: [string, string | undefined][] = [["Nom", m?.nom.toUpperCase()], ["Post-nom", m?.postnom], ["Prénom", m?.prenom]];
  const champs: [string, string | undefined][] = [
    ["Lieu et date de naissance", m && [m.lieuNaissance, date(m.dateNaissance)].filter(Boolean).join(", le ")],
    ["Sexe", m?.sexe], ["État civil", m?.etatCivil], ["Profession", m?.profession], ["Niveau d'études", m?.etudes], ["Adresse", m?.adresse], ["Téléphone", m?.telephone], ["E-mail", m?.email],
    ["Province d'origine", m?.province], ["Nationalité", m?.nationalite], ["Qualité ou fonction", m?.qualite], ["Catégorie", m && [categorie, formatUsd(m.adhesionCents)].filter(Boolean).join(", ")],
  ];
  const ligne = ([k, v]: [string, string | undefined]) => <div className="champ" key={k}><b>{k}</b><span>{v}</span></div>;
  return (
    <div className="a4 fiche-adhesion">
      <div className="sigle-fond" aria-hidden="true">F.G.O</div>
      <header>
        <Logo variante="complet" source={a.logo} />
        <div>
          <strong className="nom-fondation">{a.nom.toUpperCase()} asbl</strong>
          <span>{[a.sousTitre, a.lieu].filter(Boolean).join(" · ")}</span>
          <strong className="titre">FICHE D'ADHÉSION</strong>
        </div>
      </header>
      <div className="haut">
        <div className="noms"><strong className="num">N° {m ? numeroDeFiche(m) : "…………………"}</strong>{noms.map(ligne)}</div>
        <div className="photo-a4">{photo ? <img src={photo} alt="" /> : "Photo"}</div>
      </div>
      <div className="champs">{champs.map(ligne)}</div>
      <p>Je soussigné(e) {m ? nomComplet(m) : POINTS}<br />déclare avoir lu le statut et le règlement de la {a.nom}.</p>
      <p>Fait à {a.lieu}, le {date(m?.declarationLe) || "……… / ……… / …………"}</p>
      <div className="signatures"><div>Signature du membre</div><div>Pour la Direction Exécutive</div></div>
      <footer><b>{a.adresse}</b><span>{[a.telephone, a.email].filter(Boolean).join(" · ")}</span></footer>
    </div>
  );
}
