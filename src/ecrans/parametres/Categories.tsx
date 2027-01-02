import { useState } from "react";
import { useAction } from "../../composants/action";
import { ajouterMois, aujourdhui, moisDe, nomLong } from "../../domaine/mois";
import { formatUsd, lireMontant } from "../../domaine/montants";
import { categorieDuMois } from "../../domaine/repartition";
import { peutRegler } from "../../domaine/roles";
import { changerTarif, tarifDuMois } from "../../domaine/tarifs";
import type { Categorie } from "../../domaine/types";
import { nouvelId } from "../../donnees/envoi";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerCategorie } from "../../donnees/parametres";
import { Cadre } from "./Cadre";

export const Categories = () => <Cadre titre="Catégories et tarifs" chemin="/parametres/categories">{() => <Liste />}</Cadre>;

const VIDE = { nom: "", adhesion: "", cotisation: "" };
const enDollars = (cents: number) => (cents / 100).toFixed(2).replace(".", ",").replace(",00", "");

function Liste() {
  const d = useMagasin();
  const mois = moisDe(aujourdhui());
  const ecrit = peutRegler(d.utilisateur);
  const [edite, setEdite] = useState<Categorie | "nouvelle" | null>(null);
  const [f, setF] = useState({ ...VIDE, depuis: "" });
  const { lancer, attente, avis, refuser, effacer } = useAction();
  const fiches = (id: string) => d.membres.filter((m) => m.categories.some((c) => c.categorieId === id));
  const actuelles = (id: string) => d.membres.filter((m) => categorieDuMois(m.categories, mois) === id).length;
  const categories = [...d.categories].sort((a, b) => tarifDuMois(a.tarifs, mois).cotisationCents - tarifDuMois(b.tarifs, mois).cotisationCents);

  function ouvrir(c: Categorie | "nouvelle") {
    const t = c === "nouvelle" ? null : tarifDuMois(c.tarifs, ajouterMois(mois, 1));
    setEdite(c);
    setF({ nom: c === "nouvelle" ? "" : c.nom, adhesion: t ? enDollars(t.adhesionCents) : "", cotisation: t ? enDollars(t.cotisationCents) : "", depuis: c === "nouvelle" ? mois : ajouterMois(mois, 1) });
    effacer();
    scrollTo(0, 0);
  }
  async function enregistrer() {
    const adhesionCents = lireMontant(f.adhesion, "USD");
    const cotisationCents = lireMontant(f.cotisation, "USD");
    if (!f.nom.trim() || !adhesionCents || !cotisationCents || !/^\d{4}-\d{2}$/.test(f.depuis)) return refuser("Saisissez le nom, les deux montants et le mois d'effet.");
    const avant = edite === "nouvelle" ? null : edite!;
    if (d.categories.some((c) => c.id !== avant?.id && c.nom.trim().toLowerCase() === f.nom.trim().toLowerCase())) return refuser("Une catégorie porte déjà ce nom.");
    const base: Categorie = avant ?? { id: nouvelId(), nom: "", active: true, tarifs: [] };
    await lancer(async () => {
      const c = changerTarif({ ...base, nom: f.nom.trim() }, { depuis: f.depuis, adhesionCents, cotisationCents }, { moisCourant: mois, utilisee: fiches(base.id).length > 0 });
      await enregistrerCategorie(d.utilisateur.uid, avant, c);
      setEdite(null);
    }, "Catégorie enregistrée.");
  }
  const champ = (k: "nom" | "adhesion" | "cotisation", label: string) => <label className="f">{label}<input value={f[k]} inputMode={k === "nom" ? undefined : "decimal"} onChange={(e) => { setF({ ...f, [k]: e.target.value }); effacer(); }} /></label>;

  return (
    <>
      {edite && (
        <div className="card fort">
          <h2>{edite === "nouvelle" ? "Nouvelle catégorie" : "Modifier la catégorie"}</h2>
          {champ("nom", "Nom")}
          <div className="g3 fixe">
            {champ("adhesion", "Adhésion (USD)")}
            {champ("cotisation", "Cotisation mensuelle (USD)")}
            <label className="f">À partir du mois de<input type="month" value={f.depuis} onChange={(e) => { setF({ ...f, depuis: e.target.value }); effacer(); }} /></label>
          </div>
          {avis}
          <div className="row"><button type="button" className="btn" disabled={attente} onClick={() => void enregistrer()}>Enregistrer</button><button type="button" className="btn s" onClick={() => { setEdite(null); effacer(); }}>Fermer</button></div>
        </div>
      )}
      {!edite && avis}
      {categories.map((c) => {
        const t = tarifDuMois(c.tarifs, mois);
        const n = actuelles(c.id);
        const futurs = c.tarifs.filter((x) => x.depuis > mois);
        return (
          <div className="card" style={{ gap: 6 }} key={c.id}>
            <div className="row" style={{ justifyContent: "space-between" }}><h2 className="petit">{c.nom}</h2><span className={`tag ${c.active ? "ok" : ""}`}>{c.active ? "active" : "désactivée"}</span></div>
            <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
              <span>Adhésion <b className="num">{formatUsd(t.adhesionCents)}</b> · Cotisation <b className="num">{formatUsd(t.cotisationCents)}</b> par mois</span>
              {ecrit && (
                <span className="row" style={{ gap: 8 }}>
                  <button type="button" className="chip" onClick={() => ouvrir(c)}>Modifier</button>
                  <button type="button" className="chip" disabled={attente} onClick={() => void lancer(() => enregistrerCategorie(d.utilisateur.uid, c, { ...c, active: !c.active }), c.active ? "Catégorie désactivée. Les fiches existantes la gardent." : "Catégorie réactivée.")}>{c.active ? "Désactiver" : "Réactiver"}</button>
                </span>
              )}
            </div>
            <div className="note num">{n} fiche{n > 1 ? "s" : ""} dans cette catégorie{futurs.map((x) => ` · à partir de ${nomLong(x.depuis).toLowerCase()} : adhésion ${formatUsd(x.adhesionCents)}, cotisation ${formatUsd(x.cotisationCents)}`)}</div>
          </div>
        );
      })}
      {ecrit && <button type="button" className="btn s" onClick={() => ouvrir("nouvelle")}>Ajouter une catégorie</button>}
      <p className="note">Un nouveau montant s'applique à partir de son mois d'effet. Les reçus déjà émis ne changent pas. Une catégorie utilisée se désactive, elle ne se supprime pas. Montants en USD.</p>
    </>
  );
}
