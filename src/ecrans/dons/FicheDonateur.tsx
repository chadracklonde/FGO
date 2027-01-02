import { useState } from "react";
import { Liste } from "../../composants/Liste";
import { aller, Lien } from "../../composants/Route";
import { numeroDeDon, texteDuDon, type Donateur } from "../../domaine/dons";
import { formatDate } from "../../domaine/mois";
import { formatUsd } from "../../domaine/montants";
import { peutTenirDons } from "../../domaine/roles";
import { modifierDonateur } from "../../donnees/dons";
import { useMagasin } from "../../donnees/magasin";
import { Chiffres, Ligne, useChamps, useMessage } from "../modules/commun";
import { bilan, CadreDons, type DonneesDesDons } from "./commun";

export const FicheDonateur = ({ id }: { id: string | null }) => (
  <CadreDons titre="Fiche d'un donateur" chemin="/dons/donateur">
    {(d) => {
      const x = d.donateurs.find((y) => y.id === id);
      return (
        <>
          <label className="f">Donateur<select value={x?.id ?? ""} onChange={(e) => aller(`/dons/donateur?donateur=${e.target.value}`)}><option value="">Choisir</option>{[...d.donateurs].sort((a, b) => a.nom.localeCompare(b.nom, "fr")).map((y) => <option key={y.id} value={y.id}>{y.nom}</option>)}</select></label>
          {x && <Contenu key={x.id} d={d} x={x} />}
        </>
      );
    }}
  </CadreDons>
);

function Contenu({ d, x }: { d: DonneesDesDons; x: Donateur }) {
  const { utilisateur: u } = useMagasin();
  const [form, setForm] = useState(false);
  const message = useMessage();
  const { s, poser, lier } = useChamps({ contact: x.contact, telephone: x.telephone, email: x.email, adresse: x.adresse }, message.effacer);
  const siens = d.dons.filter((y) => y.donateurId === x.id).sort((a, b) => b.date.localeCompare(a.date) || b.creeLe - a.creeLe);
  const b = bilan(d, siens);
  const reserves = siens.filter((y) => d.emplois.has(y.id));
  return (
    <>
      <div className="card">
        <h2>{x.nom}</h2>
        {form ? (
          <>
            <div className="g2 large">
              <label className="f">Personne de contact<input maxLength={300} {...lier("contact")} /></label>
              <label className="f">Téléphone<input type="tel" maxLength={300} {...lier("telephone")} /></label>
              <label className="f">E-mail<input type="email" maxLength={300} {...lier("email")} /></label>
              <label className="f">Adresse<input maxLength={300} {...lier("adresse")} /></label>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn" onClick={() => { modifierDonateur(u, x, s); setForm(false); message.ok("Contacts enregistrés. La modification est au journal."); }}>Enregistrer les contacts</button>
              <button type="button" className="btn s" onClick={() => setForm(false)}>Renoncer</button>
            </div>
          </>
        ) : (
          <div>
            <Ligne nom="Personne de contact">{x.contact || "—"}</Ligne>
            <Ligne nom="Téléphone">{x.telephone || "—"}</Ligne>
            <Ligne nom="E-mail">{x.email || "—"}</Ligne>
            <Ligne nom="Adresse">{x.adresse || "—"}</Ligne>
          </div>
        )}
        {message.affiche}
        {peutTenirDons(u) && !form && <button type="button" className="btn s" style={{ alignSelf: "flex-start" }} onClick={() => { poser({ contact: x.contact, telephone: x.telephone, email: x.email, adresse: x.adresse }); setForm(true); }}>Modifier les contacts</button>}
      </div>
      <Chiffres liste={[["Dons", b.nombre], ["Argent donné", formatUsd(b.argent)], ["En nature (valeur)", formatUsd(b.nature)], ["Réservé, non dépensé", formatUsd(b.reserve)]]} />
      <Liste
        lignes={siens}
        cle={(y) => y.id}
        colonnes={[
          { titre: "Numéro", valeur: (y) => <>{numeroDeDon(y)}{d.annules.has(y.id) && <> <span className="tag bad">Annulé</span></>}</>, num: true },
          { titre: "Date", valeur: (y) => formatDate(y.date), num: true },
          { titre: "Don", valeur: texteDuDon },
          { titre: "Réservé à", valeur: d.nomDuProjet },
          { titre: "Enregistré par", valeur: (y) => y.parNom },
        ]}
        actions={(y) => <Lien a={`/dons/recu?don=${y.id}`} className="chip" titre={`Reçu ${numeroDeDon(y)}`}>Reçu</Lien>}
      />
      {reserves.map((y) => (
        <div className="card" key={y.id}>
          <h2 className="petit">Emploi du don réservé {numeroDeDon(y)}</h2>
          <div>
            <Ligne nom="Projet">{d.nomDuProjet(y)}</Ligne>
            <Ligne nom="Reçu">{formatUsd(y.cents)}</Ligne>
            <Ligne nom="Dépenses payées du projet">{formatUsd(d.emplois.get(y.id)!.depense)}</Ligne>
            <Ligne nom="Reste">{formatUsd(d.emplois.get(y.id)!.reste)}</Ligne>
          </div>
        </div>
      ))}
    </>
  );
}
