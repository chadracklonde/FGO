import { useState } from "react";
import { Liste } from "../../composants/Liste";
import { aller, Lien } from "../../composants/Route";
import { controlerAchat, filtrerBiens, nonRetrouves, numeroDeBien, type Bien } from "../../domaine/inventaire";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatUsd } from "../../domaine/montants";
import { peutTenirInventaire } from "../../domaine/roles";
import { agir } from "../../donnees/assistance";
import { cloreInventaire, inscrireAchat, ouvrirInventaire, pointer } from "../../donnees/inventaire";
import { useMagasin } from "../../donnees/magasin";
import { ChampsDuLieu } from "../dons/NouveauDon";
import { Chiffres, leJour, Puces, useChamps, useMessage } from "../modules/commun";
import { CadreInventaire, EtatDuBien, useBiensCoches, type Parc } from "./commun";

export const Biens = () => <CadreInventaire titre="Inventaire des biens" chemin="/inventaire">{(d) => <Contenu d={d} />}</CadreInventaire>;

const PAR_PAGE = 50;

function Contenu({ d }: { d: Parc }) {
  const { utilisateur: u } = useMagasin();
  const tient = peutTenirInventaire(u);
  const annee = Number(aujourdhui().slice(0, 4));
  const [etat, setEtat] = useState<"service" | "demandee" | "sorti" | "">("service");
  const [q, setQ] = useState("");
  const [form, setForm] = useState(false);
  const [suspendu, setSuspendu] = useState(false);
  const [choisis, setChoisis] = useBiensCoches();
  const [nombre, setNombre] = useState(PAR_PAGE);
  const message = useMessage();

  const situation = (b: Bien) => d.situations.get(b.id)!;
  const inscrits = d.biens.filter((b) => ["service", "demandee"].includes(situation(b).etat));
  const sortis = d.biens.filter((b) => situation(b).etat === "sorti" && aujourdhui(new Date(situation(b).sortiLe!)).startsWith(String(annee)));
  const liste = filtrerBiens(d.biens, d.situations, etat, q);
  // Un inventaire resté ouvert l'an dernier se termine avant d'en ouvrir un autre.
  const ouvert = [...d.inventaires].sort((a, b) => a.annee - b.annee).find((i) => i.closLe === null);
  const clos = [...d.inventaires].filter((i) => i.closLe !== null).sort((a, b) => b.annee - a.annee)[0];
  const campagne = tient && ouvert && !suspendu ? ouvert : null;
  const vus = new Set(d.pointages.filter((p) => p.annee === ouvert?.annee && p.vu).map((p) => p.bienId));
  const coches = inscrits.filter((b) => vus.has(b.id)).length;
  const manquants = clos ? nonRetrouves(clos, d.biens, d.situations, d.pointages) : [];
  const libres = d.achats.filter((a) => !d.annules.has(a.id) && !d.biens.some((b) => b.id === a.id)).sort((a, b) => b.date.localeCompare(a.date));
  const aEtiqueter = choisis.filter((id) => inscrits.some((b) => b.id === id));

  function terminer() {
    const reste = inscrits.length - coches;
    if (!confirm(`Terminer l'inventaire ${ouvert!.annee} ? ${reste ? `${reste} bien(s) non coché(s) seront signalés « non retrouvé ».` : "Tous les biens sont cochés."} Les cases ne se changeront plus.`)) return;
    agir(u, peutTenirInventaire, () => cloreInventaire(u, ouvert!.annee));
  }

  return (
    <>
      {tient && (
        <div className="row">
          <button type="button" className="btn" aria-expanded={form} onClick={() => { setForm(!form); message.effacer(); }}>Ajouter un bien acheté</button>
          {ouvert ? <button type="button" className="btn s" onClick={() => setSuspendu(!suspendu)}>{campagne ? "Suspendre l'inventaire" : `Reprendre l'inventaire ${ouvert.annee}`}</button>
            : clos?.annee !== annee && <button type="button" className="btn s" onClick={() => agir(u, peutTenirInventaire, () => ouvrirInventaire(u, annee))}>Faire l'inventaire annuel</button>}
          {aEtiqueter.length > 0 && <Lien a={`/inventaire/etiquettes?biens=${aEtiqueter.join(",")}`} className="btn s">Imprimer les étiquettes cochées ({aEtiqueter.length})</Lien>}
        </div>
      )}
      {message.affiche}
      {form && <Achat d={d} libres={libres} fini={(numero) => { setForm(false); if (numero) message.ok(`Bien inscrit sous le numéro ${numero}.`); }} />}
      <Chiffres liste={[["Biens en service", inscrits.length], ["Valeur d'acquisition", formatUsd(inscrits.reduce((t, b) => t + b.cents, 0))], ["Sorties à approuver", inscrits.filter((b) => situation(b).etat === "demandee").length], [`Sortis en ${annee}`, sortis.length]]} />
      {ouvert && (
        <div className="card">
          <div className="al info">Inventaire {ouvert.annee} en cours. {coches} bien{coches > 1 ? "s" : ""} coché{coches > 1 ? "s" : ""} sur {inscrits.length}. Un bien non coché à la clôture est signalé « non retrouvé » ; il reste à l'inventaire jusqu'à une sortie approuvée.</div>
          {campagne && <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={terminer}>Terminer l'inventaire</button>}
        </div>
      )}
      {clos && !ouvert && <div className={`al ${manquants.length ? "warn" : "ok"}`}>Inventaire {clos.annee} terminé le {leJour(clos.closLe!)} par {clos.closParNom}. Biens non retrouvés : {manquants.length}.{manquants.length > 0 && ` ${manquants.map((b) => `${b.designation} (${numeroDeBien(b)})`).join(", ")}.`}</div>}
      <div className="card">
        <Puces nom="Situation" actif={etat} choisir={(x) => { setEtat(x); setNombre(PAR_PAGE); }} choix={[["service", "En service"], ["demandee", "Sortie demandée"], ["sorti", "Sortis"], ["", "Tous"]]} />
        <label className="f">Rechercher<input type="search" placeholder="Bien ou numéro" value={q} onChange={(e) => { setQ(e.target.value); setNombre(PAR_PAGE); }} /></label>
      </div>
      {liste.length ? (
        <Liste
          lignes={liste.slice(0, nombre)}
          cle={(b) => b.id}
          colonnes={[
            { titre: "Bien", valeur: (b) => b.designation },
            { titre: "Numéro", valeur: numeroDeBien, num: true },
            { titre: "Valeur", valeur: (b) => formatUsd(b.cents), num: true },
            { titre: "Emplacement", valeur: (b) => (situation(b).sortiLe ? `Sorti le ${leJour(situation(b).sortiLe!)}` : b.emplacement) },
            { titre: "Détenteur", valeur: (b) => b.detenteur },
            { titre: "État", valeur: (b) => (situation(b).etat === "service" ? b.etat : <EtatDuBien s={situation(b)} />) },
          ]}
          actions={(b) => {
            const inscrit = inscrits.includes(b);
            return (
              <>
                {campagne && inscrit && <label className="ck"><input type="checkbox" aria-label={`Vu : ${numeroDeBien(b)}`} checked={vus.has(b.id)} onChange={(e) => { const vu = e.target.checked; agir(u, peutTenirInventaire, () => pointer(u, campagne.annee, b, vu)); }} />Vu</label>}
                {tient && !campagne && inscrit && <label className="ck"><input type="checkbox" aria-label={`Choisir ${numeroDeBien(b)}`} checked={choisis.includes(b.id)} onChange={() => setChoisis(choisis.includes(b.id) ? choisis.filter((x) => x !== b.id) : [...choisis, b.id])} />Choisir</label>}
                <button type="button" className="chip" aria-label={`Fiche ${numeroDeBien(b)}`} onClick={() => aller(`/inventaire/bien?bien=${b.id}`)}>Fiche</button>
              </>
            );
          }}
        />
      ) : <div className="card">Aucun bien pour ce choix.</div>}
      {liste.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({liste.length - nombre})</button>}
    </>
  );
}

function Achat({ d, libres, fini }: { d: Parc; libres: Parc["achats"]; fini: (numero?: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier, poser } = useChamps({ depenseId: "", designation: "", emplacement: "", detenteur: "", etat: "Neuf" }, message.effacer);
  const achat = d.achats.find((a) => a.id === s.depenseId);
  function inscrire() {
    if (message.refuser(controlerAchat(s))) return;
    agir(u, peutTenirInventaire, () => fini(`INV-${inscrireAchat(u, achat!, s)}`));
  }
  return (
    <div className="card">
      <h2 className="petit">Bien acheté</h2>
      {!libres.length && <div className="al warn">Aucune dépense payée n'attend d'être inscrite. Un achat s'inscrit après l'approbation et le paiement de sa dépense.</div>}
      <label className="f">Dépense approuvée et payée<select value={s.depenseId} onChange={(e) => poser({ depenseId: e.target.value, designation: s.designation || (libres.find((a) => a.id === e.target.value)?.libelle ?? "") })}><option value="">Choisir</option>{libres.map((a) => <option key={a.id} value={a.id}>DEP-{a.numero} · {a.libelle} · {formatUsd(a.cents)}</option>)}</select></label>
      <label className="f">Désignation<input maxLength={300} {...lier("designation")} /></label>
      <ChampsDuLieu lier={lier} />
      {achat && <p className="note num">Valeur d'acquisition : {formatUsd(achat.cents)}, payée le {formatDate(achat.date)}.</p>}
      <p className="note">La valeur et la date viennent de la dépense. Un bien reçu en don s'enregistre depuis Dons.</p>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={inscrire}>Inscrire à l'inventaire</button><button type="button" className="btn s" onClick={() => fini()}>Renoncer</button></div>
    </div>
  );
}
