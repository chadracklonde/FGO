import { useMemo, useState } from "react";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { statutDeCotisation, type StatutCotisation } from "../domaine/cotisant";
import { initiales, nomComplet, numeroDeFiche, SITUATIONS, STATUTS } from "../domaine/membre";
import { aujourdhui, moisDe } from "../domaine/mois";
import { formatUsd } from "../domaine/montants";
import { filtrerMembres, type Filtres } from "../domaine/recherche";
import { peutEditerFiches, peutEncaisser } from "../domaine/roles";
import { tarifDuMois } from "../domaine/tarifs";
import { useMagasin } from "../donnees/magasin";

export const COULEURS: Record<StatutCotisation["cle"], string> = { jour: "ok", partiel: "warn", retard: "bad", aucun: "", adhesion: "warn" };
const PUCES: [Filtres["cotisation"], string][] = [["", "Tous"], ["jour", "À jour"], ["partiel", "Partiels"], ["retard", "En retard"]];

export function Membres() {
  const d = useMagasin();
  const [f, setF] = useState<Filtres>({ texte: "", categorieId: "", situation: "", statut: "", cotisation: "" });
  const choisir = (k: keyof Filtres) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const jour = aujourdhui();
  const mois = moisDe(jour);

  const tous = useMemo(
    () =>
      d.membres
        .map((m) => {
          const categorie = d.categorieDe(m);
          return { m, categorieId: categorie?.id ?? "", categorie: categorie?.nom ?? "", cotisation: statutDeCotisation(m, d.etat(m), mois) };
        })
        .sort((a, b) => nomComplet(a.m).localeCompare(nomComplet(b.m), "fr")),
    [d, mois],
  );
  const lignes = filtrerMembres(tous, f);
  const encaisse = peutEncaisser(d.utilisateur, jour);
  const bouton = (id: string) => encaisse && <Lien a={`/encaisser?membre=${id}`} className="btn s">Encaisser</Lien>;

  return (
    <Coquille titre="Membres" chemin="/membres">
      <div className="card">
        <div className="filtres">
          <label className="f">Rechercher<input type="search" placeholder="Nom, numéro ou téléphone" value={f.texte} onChange={choisir("texte")} /></label>
          <label className="f">Catégorie
            <select value={f.categorieId} onChange={choisir("categorieId")}>
              <option value="">Toutes</option>
              {[...d.categories].sort(parMontant(mois)).map((c) => <option key={c.id} value={c.id}>{c.nom} · {formatUsd(tarifDuMois(c.tarifs, mois).cotisationCents)}</option>)}
            </select>
          </label>
          <label className="f">Situation
            <select value={f.situation} onChange={choisir("situation")}><option value="">Toutes</option>{SITUATIONS.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <label className="f">Statut
            <select value={f.statut} onChange={choisir("statut")}><option value="">Tous</option>{Object.entries(STATUTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
          </label>
        </div>
        <div className="row">
          {PUCES.map(([k, t]) => <button key={k} type="button" className={`chip ${f.cotisation === k ? "on" : ""}`} aria-pressed={f.cotisation === k} onClick={() => setF({ ...f, cotisation: k })}>{t}</button>)}
        </div>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong className="num" role="status">{lignes.length} {lignes.length > 1 ? "membres affichés" : "membre affiché"} sur {tous.length}</strong>
        {peutEditerFiches(d.utilisateur) && <span className="row"><Lien a="/import" className="btn s">Importer une liste</Lien><Lien a="/adhesion" className="btn">Nouvelle adhésion</Lien></span>}
      </div>
      {!d.charge && <div className="card">Chargement des membres…</div>}
      {d.charge && tous.length === 0 && <div className="card">Aucun membre n'est encore enregistré.</div>}
      {tous.length > 0 && lignes.length === 0 && <div className="card">Aucun membre ne correspond. Retirez un filtre ou corrigez la recherche.</div>}

      <div className="liste-membres col">
        {lignes.map(({ m, categorie, cotisation }) => (
          <div className="card" style={{ gap: 8 }} key={m.id}>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <span className="av" aria-hidden="true">{initiales(m)}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <Lien a={`/fiche?membre=${m.id}`} className="nom">{nomComplet(m)}</Lien>
                <div className="note num">{[numeroDeFiche(m), categorie, m.telephone].filter(Boolean).join(" · ")}</div>
              </div>
            </div>
            <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
              <span className="row" style={{ gap: 6 }}><span className={`tag ${COULEURS[cotisation.cle]}`}>{cotisation.texte}</span><span className="tag">{STATUTS[m.statut]}</span></span>
              {bouton(m.id)}
            </div>
          </div>
        ))}
      </div>

      {lignes.length > 0 && (
        <table className="t table-membres">
          <thead>
            <tr>
              <th scope="col" style={{ width: "22%" }}>Membre</th><th scope="col" style={{ width: "14%" }}>Numéro</th><th scope="col" style={{ width: "18%" }}>Catégorie</th>
              <th scope="col" style={{ width: "11%" }}>Situation</th><th scope="col" style={{ width: "8%" }}>Statut</th><th scope="col" style={{ width: "16%" }}>Cotisation</th>
              {encaisse && <th scope="col" style={{ width: "11%" }}>Action</th>}
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ m, categorie, cotisation }) => (
              <tr key={m.id}>
                <td><div style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="av" aria-hidden="true">{initiales(m)}</span><div><Lien a={`/fiche?membre=${m.id}`} className="nom">{nomComplet(m)}</Lien><div className="note num">{m.telephone}</div></div></div></td>
                <td className="num" style={{ whiteSpace: "nowrap" }}>{numeroDeFiche(m)}</td>
                <td>{categorie}</td>
                <td>{m.situations.join(", ")}</td>
                <td>{STATUTS[m.statut]}</td>
                <td><span className={`tag ${COULEURS[cotisation.cle]}`}>{cotisation.texte}</span></td>
                {encaisse && <td>{bouton(m.id)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Coquille>
  );
}

export const parMontant = (mois: string) => (a: { tarifs: Parameters<typeof tarifDuMois>[0] }, b: { tarifs: Parameters<typeof tarifDuMois>[0] }) =>
  tarifDuMois(a.tarifs, mois).adhesionCents - tarifDuMois(b.tarifs, mois).adhesionCents;
