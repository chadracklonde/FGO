import { useState } from "react";
import { Liste } from "../../composants/Liste";
import { Lien } from "../../composants/Route";
import { filtrerDons, nomDuDonateur, numeroDeDon, texteDuDon, type NatureDeDon } from "../../domaine/dons";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatUsd } from "../../domaine/montants";
import { peutTenirDons } from "../../domaine/roles";
import { useMagasin } from "../../donnees/magasin";
import { Chiffres, Ligne, Puces } from "../modules/commun";
import { bilan, CadreDons, type DonneesDesDons } from "./commun";

export const RegistreDesDons = () => <CadreDons titre="Dons et donateurs" chemin="/dons">{(d) => <Contenu d={d} />}</CadreDons>;

const PAR_PAGE = 50;

function Contenu({ d }: { d: DonneesDesDons }) {
  const { utilisateur: u } = useMagasin();
  const annee = aujourdhui().slice(0, 4);
  const [nature, setNature] = useState<NatureDeDon | "">("");
  const [q, setQ] = useState("");
  const [nombre, setNombre] = useState(PAR_PAGE);
  const b = bilan(d, d.dons, annee);
  const liste = filtrerDons(d.dons, nature, q);
  const reserves = d.dons.filter((x) => d.emplois.has(x.id));
  return (
    <>
      {peutTenirDons(u) && <div className="row"><Lien a="/dons/nouveau" className="btn">Enregistrer un don</Lien></div>}
      <Chiffres liste={[[`Dons en ${annee}`, b.nombre], ["Argent reçu (équivalent)", formatUsd(b.argent)], ["Dons en nature (valeur)", formatUsd(b.nature)], ["Réservé, non dépensé", formatUsd(b.reserve)]]} />
      <div className="card">
        <Puces nom="Nature du don" actif={nature} choisir={(x) => { setNature(x); setNombre(PAR_PAGE); }} choix={[["", "Tous"], ["argent", "Argent"], ["nature", "En nature"]]} />
        <label className="f">Rechercher<input type="search" placeholder="Donateur ou numéro" value={q} onChange={(e) => { setQ(e.target.value); setNombre(PAR_PAGE); }} /></label>
        <b className="num">{liste.length} don{liste.length > 1 ? "s" : ""}</b>
      </div>
      {liste.length > 0 && (
        <Liste
          lignes={liste.slice(0, nombre)}
          cle={(x) => x.id}
          colonnes={[
            { titre: "Donateur", valeur: (x) => <>{nomDuDonateur(x)}{d.annules.has(x.id) && <> <span className="tag bad">Annulé</span></>}</> },
            { titre: "Numéro", valeur: numeroDeDon, num: true },
            { titre: "Date", valeur: (x) => formatDate(x.date), num: true },
            { titre: "Don", valeur: texteDuDon },
            { titre: "Réservé à", valeur: d.nomDuProjet },
          ]}
          actions={(x) => (
            <>
              <Lien a={`/dons/recu?don=${x.id}`} className="chip" titre={`Reçu ${numeroDeDon(x)}`}>Reçu</Lien>
              {x.donateurId && <Lien a={`/dons/donateur?donateur=${x.donateurId}`} className="chip" titre={`Donateur ${x.donateurNom}`}>Donateur</Lien>}
            </>
          )}
        />
      )}
      {liste.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({liste.length - nombre})</button>}
      {reserves.length > 0 && (
        <div className="card">
          <h2 className="petit">Dons réservés à un projet</h2>
          {reserves.map((x) => (
            <div className="ligne8" key={x.id}>
              <div className="mt"><b>{d.nomDuProjet(x)}</b><span className="num">{numeroDeDon(x)}</span></div>
              <Ligne nom="Dépensé">{formatUsd(d.emplois.get(x.id)!.depense)}</Ligne>
              <Ligne nom="Reste">{formatUsd(d.emplois.get(x.id)!.reste)}</Ligne>
            </div>
          ))}
          <p className="note">Les dépenses payées d'un projet s'imputent d'abord au don le plus ancien.</p>
        </div>
      )}
    </>
  );
}
