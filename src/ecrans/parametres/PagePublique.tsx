import { useState } from "react";
import { useAction } from "../../composants/action";
import { VueCarte } from "../../composants/VueCarte";
import { ASSOCIATION_DE_DEPART, type Association } from "../../domaine/association";
import { copiePublique, estProtege, type CartePublique } from "../../domaine/carte";
import type { Membre } from "../../domaine/membre";
import { aujourdhui, suiteDeMois } from "../../domaine/mois";
import { peutRegler } from "../../domaine/roles";
import { useMagasin } from "../../donnees/magasin";
import { lirePhoto } from "../../donnees/membres";
import { enregistrerPublique } from "../../donnees/parametres";
import { Cadre } from "./Cadre";

export const PagePublique = () => <Cadre titre="Page publique des cartes" chemin="/parametres/page-publique">{() => <Reglages />}</Cadre>;

type Publique = Association["publique"];
const OPTIONS: [keyof Publique, string][] = [
  ["nom", "Nom"], ["photo", "Photo"], ["date", "Date d'adhésion"], ["historique", "Historique des cotisations"], ["numero", "Numéro de carte"],
  ["categorie", "Catégorie"], ["valable", "Mention « Carte valable »"], ["reste", "Reste à payer"],
];

const SILHOUETTE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 94 118"><rect width="94" height="118" fill="#cfdedb"/><circle cx="47" cy="44" r="22" fill="#5d7d84"/><path d="M10 118c2-30 18-44 37-44s35 14 37 44z" fill="#5d7d84"/></svg>')}`;

/** Membre inventé, passé par la même fonction que les vraies cartes. */
function exemple(publique: Publique): CartePublique {
  const jour = aujourdhui();
  const annee = jour.slice(0, 4);
  return copiePublique({
    membre: { type: "personne", dateNaissance: "1990-01-01", statut: "actif", numero: "A-000012", nom: "ESSAI", postnom: "Amani", prenom: "Grâce" } as Membre,
    association: { ...ASSOCIATION_DE_DEPART, publique },
    categorie: "Membre physique",
    dateAdhesion: `${Number(annee) - 1}-12-15`,
    historique: suiteDeMois(`${annee}-01`, `${annee}-10`).map((mois, i) => ({ mois, etat: i < 8 ? "paye" : i === 8 ? "partiel" : "du" })),
    resteCents: 700,
    photo: SILHOUETTE,
    aujourdhui: jour,
  });
}

function Reglages() {
  const d = useMagasin();
  const ecrit = peutRegler(d.utilisateur);
  const [f, setF] = useState<Partial<Publique>>({});
  const { lancer, attente, avis, effacer } = useAction();
  const publique = { ...d.association.publique, ...f };

  async function enregistrer() {
    await lancer(async () => {
      const copies = await Promise.all(d.cartes_membres.map(async (c) => {
        const m = d.membres.find((x) => x.id === c.membreId);
        if (!c.active || !m) return { code: c.code, copie: { active: false } };
        const photo = publique.photo && !estProtege(m, aujourdhui()) ? await lirePhoto(m.id) : null;
        return { code: c.code, copie: d.copieDe(m, photo, [], [], publique) };
      }));
      await enregistrerPublique(d.utilisateur.uid, publique, copies, d.association);
      setF({});
    }, "Réglages enregistrés. Les pages publiques de toutes les cartes sont à jour.");
  }

  return (
    <div className="grille">
      <div className="card">
        <h2>Informations montrées par le code QR</h2>
        {d.association.copiesARefaire && !attente && <div className="al bad">La dernière mise à jour des cartes a été interrompue : certaines montrent encore l'ancien réglage. Enregistrez à nouveau.</div>}
        <div>
          {OPTIONS.map(([k, nom]) => (
            <div className="inter" key={k}>
              <span>{nom}</span>
              {ecrit ? <button type="button" className={`chip ${publique[k] ? "on" : ""}`} aria-pressed={publique[k]} aria-label={`${nom} : ${publique[k] ? "montré" : "masqué"}`} onClick={() => { setF({ ...f, [k]: !publique[k] }); effacer(); }}>{publique[k] ? "montré" : "masqué"}</button> : <span className={`tag ${publique[k] ? "ok" : ""}`}>{publique[k] ? "montré" : "masqué"}</span>}
            </div>
          ))}
          <div className="inter"><span>Situation (orphelin, veuf)</span><span className="tag">jamais montrée</span></div>
        </div>
        <p className="note">Pour un membre mineur, la photo, l'historique et le reste à payer sont toujours masqués.</p>
        {avis}
        {ecrit && <button type="button" className="btn" disabled={attente || !d.charge} onClick={() => void enregistrer()}>{attente ? "Mise à jour des cartes…" : "Enregistrer"}</button>}
        {ecrit && <p className="note">L'enregistrement retire aussitôt les informations masquées de toutes les cartes déjà délivrées. Demande une connexion.</p>}
      </div>
      <div className="col apercu"><h2>Aperçu de la page publique</h2><VueCarte copie={exemple(publique)} /></div>
    </div>
  );
}
