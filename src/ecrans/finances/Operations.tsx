import { useRef, useState } from "react";
import { Liste } from "../../composants/Liste";
import { telecharger } from "../../composants/partage";
import { Lien } from "../../composants/Route";
import { VoirImage } from "../../composants/Image";
import { deviseDuCompte, estSpecial, nomDuCompte, type CompteId } from "../../domaine/comptes";
import { totaux, type LigneDuLivre } from "../../domaine/livre";
import { aujourdhui, formatDate, moisDe, nomLong } from "../../domaine/mois";
import { formatUsd, lireMontant } from "../../domaine/montants";
import { controlerRecette } from "../../domaine/operations";
import { peutSaisirFinances, peutVoirDons } from "../../domaine/roles";
import { rubriquesASaisir, type Sens } from "../../domaine/rubriques";
import { enTableurCsv } from "../../domaine/tableur";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerRecette } from "../../donnees/operations";
import { imprimer } from "../../impressions/imprimer";
import { CadreFinances, comptesActifs, DemanderAnnulation, depensesEtats, equivalent, nomDeRubrique, OptionsDeCompte, sommeSignee, useTaux, type Finances } from "./commun";

export const Operations = () => <CadreFinances titre="Finances" chemin="/finances">{(f) => <Contenu f={f} />}</CadreFinances>;

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u, association } = useMagasin();
  const saisit = peutSaisirFinances(u);
  const moisCourant = moisDe(aujourdhui());
  const annee = moisCourant.slice(0, 4);
  const [periode, setPeriode] = useState<string>(moisCourant);
  const [type, setType] = useState<"" | Sens>("");
  const [compte, setCompte] = useState("");
  const [rubrique, setRubrique] = useState("");
  const [saisie, setSaisie] = useState(false);
  const [filtres, setFiltres] = useState(false);
  const choisis = [type, compte, rubrique].filter(Boolean).length;
  const [message, setMessage] = useState("");
  const aImprimer = useRef<HTMLDivElement>(null);

  const toutes = f.livre.lignes.filter((l) => l.source === "recette" || l.source === "depense");
  const periodes = [...new Set([moisCourant, annee, ...toutes.flatMap((l) => [moisDe(l.date), l.date.slice(0, 4)])])].sort().reverse();
  const nomDePeriode = (p: string) => (p.length === 4 ? `Année ${p}` : nomLong(p));
  const lignes = toutes.filter((l) => l.date.startsWith(periode) && (!type || l.source === type) && (!compte || l.compte === compte) && (!rubrique || l.rubrique === rubrique)).reverse();
  const t = totaux(lignes);
  const ecriture = new Map(f.ecritures.map((e) => [e.id, e]));
  const rejetees = new Set(depensesEtats(f).filter((x) => x.etat === "a_regulariser").map((x) => x.d.id));

  const libelle = (l: LigneDuLivre) => `${l.annulation ? "Annulation : " : ""}${l.libelle}${rejetees.has(l.id) ? " (rejetée, à régulariser)" : ""}`;
  const piece = (l: LigneDuLivre) => {
    const e = ecriture.get(l.id);
    return e?.donId ? "Reçu de don" : e?.recuId ? "Reçu" : e?.paieId ? "Liste de paie" : e?.depenseId ? (rejetees.has(l.id) ? "Justificatif · rejetée" : "Justificatif") : "";
  };
  const nom = `ecritures-${periode}`;
  const exporter = () => telecharger(`${nom}.csv`, enTableurCsv(
    ["Date", "Libellé", "Rubrique", "Compte", "Devise", "Montant", "Équivalent (USD)", "Pièce"],
    lignes.map((l) => [formatDate(l.date), libelle(l), nomDeRubrique(f, l.rubrique), nomDuCompte(l.compte), deviseDuCompte(l.compte), deviseDuCompte(l.compte) === "USD" ? l.montant / 100 : l.montant, l.cents / 100, piece(l)]),
  ), "text/csv;charset=utf-8");

  const actions = (l: LigneDuLivre) => {
    const e = ecriture.get(l.id)!;
    if (l.annulation) return null;
    if (e.donId) return peutVoirDons(u) ? <Lien a={`/dons/recu?don=${e.donId}`} className="chip" titre={`Voir le don : ${l.libelle}`}>Voir le don</Lien> : null;
    if (e.recuId) return <Lien a="/versements" className="chip">Voir les reçus</Lien>;
    if (e.depenseId) return <Lien a="/finances/approbations" className="chip">Voir la dépense</Lien>;
    return (
      <>
        {estSpecial(e.compte) && <VoirImage collection="pieces_recettes" id={e.id} texte="Voir la pièce" nom="Justificatif de la recette" />}
        <DemanderAnnulation f={f} cible="ecritures" id={l.id} resume={l.libelle} />
      </>
    );
  };

  return (
    <>
      <div className="card">
        <button type="button" className="btn s mobile" aria-expanded={filtres} onClick={() => setFiltres(!filtres)}>{filtres ? "Masquer les filtres" : `Filtrer : ${nomDePeriode(periode)}${choisis ? `, ${choisis} filtre${choisis > 1 ? "s" : ""} de plus` : ""}`}</button>
        <div className={`filtres ${filtres ? "" : "replies"}`}>
          <label className="f">Période<select value={periode} onChange={(e) => setPeriode(e.target.value)}>{periodes.map((p) => <option key={p} value={p}>{nomDePeriode(p)}</option>)}</select></label>
          <label className="f">Type<select value={type} onChange={(e) => setType(e.target.value as Sens)}><option value="">Recettes et dépenses</option><option value="recette">Recettes</option><option value="depense">Dépenses</option></select></label>
          <label className="f">Compte<select value={compte} onChange={(e) => setCompte(e.target.value)}><option value="">Tous</option><OptionsDeCompte comptes={f.comptes.map((c) => c.id)} /></select></label>
          <label className="f">Rubrique<select value={rubrique} onChange={(e) => setRubrique(e.target.value)}><option value="">Toutes</option>{f.rubriques.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</select></label>
        </div>
      </div>
      <div className="kpi">
        <div><span className="note">Recettes affichées</span><div className="big num entrant">{formatUsd(t.recettes.cents)}</div></div>
        <div><span className="note">Dépenses affichées</span><div className="big num sortant">{formatUsd(t.depenses.cents)}</div></div>
      </div>
      <div className="row">
        {saisit && <button type="button" className="btn" aria-expanded={saisie} onClick={() => { setSaisie(!saisie); setMessage(""); }}>Saisir une recette</button>}
        {saisit && <Lien a="/finances/depense" className="btn s">Saisir une dépense</Lien>}
        <button type="button" className="btn s" disabled={!lignes.length} onClick={() => imprimer(aImprimer.current!, "size:A4;margin:12mm")}>Export PDF</button>
        <button type="button" className="btn s" disabled={!lignes.length} onClick={exporter}>Export tableur</button>
      </div>
      {message && <div className="al ok" role="status">{message}</div>}
      {saisie && <Recette f={f} fini={() => { setSaisie(false); setMessage("Recette enregistrée."); }} />}
      {lignes.length ? (
        <Liste
          lignes={lignes}
          cle={(l) => `${l.id}${l.annulation}`}
          colonnes={[
            { titre: "Libellé", valeur: libelle },
            { titre: "Date", valeur: (l) => formatDate(l.date), num: true },
            { titre: "Rubrique", valeur: (l) => nomDeRubrique(f, l.rubrique) },
            { titre: "Compte", valeur: (l) => nomDuCompte(l.compte) },
            { titre: "Montant", valeur: (l) => <span style={{ whiteSpace: "nowrap" }}>{sommeSignee(l.montant, deviseDuCompte(l.compte))}</span>, num: true },
            { titre: "Pièce", valeur: piece },
          ]}
          actions={actions}
        />
      ) : <div className="card">Aucune écriture pour ce choix.</div>}
      <p className="note">Une écriture ne se modifie pas : on l'annule avec un motif, puis on la ressaisit. Le change entre caisses n'apparaît pas ici, il est dans <Lien a="/finances/caisses">Caisses</Lien>.</p>
      <div hidden>
        <div className="liste-imprimee" ref={aImprimer}>
          <p><b>{association.nom}</b></p>
          <p>Recettes et dépenses, {nomDePeriode(periode).toLowerCase()}. Recettes : {formatUsd(t.recettes.cents)}. Dépenses : {formatUsd(t.depenses.cents)}. Équivalents en dollars au taux de chaque opération.</p>
          <table>
            <thead><tr>{["Date", "Libellé", "Rubrique", "Compte", "Montant"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
            <tbody>{lignes.map((l) => <tr key={`${l.id}${l.annulation}`}><td>{formatDate(l.date)}</td><td>{libelle(l)}</td><td>{nomDeRubrique(f, l.rubrique)}</td><td>{nomDuCompte(l.compte)}</td><td>{sommeSignee(l.montant, deviseDuCompte(l.compte))}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function Recette({ f, fini }: { f: Finances; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const rubriques = rubriquesASaisir(f.rubriques, "recette");
  const [rubrique, setRubrique] = useState(rubriques[0]?.id ?? "");
  const [compte, setCompte] = useState<CompteId>(comptesActifs(f)[0] ?? "caisse_usd");
  const [date, setDate] = useState(jour);
  const [texte, setTexte] = useState("");
  const [libelle, setLibelle] = useState("");
  const [erreur, setErreur] = useState("");
  const t = useTaux(f);
  const devise = deviseDuCompte(compte);
  const montant = lireMontant(texte, devise);

  function enregistrer() {
    const s = { rubrique, compte, date, montant, devise, taux: t.taux, tauxConfirme: t.confirme, libelle };
    const motifs = controlerRecette(s, jour);
    if (motifs.length) return setErreur(motifs.join(" "));
    enregistrerRecette(u, { ...s, montant: montant! });
    fini();
  }

  return (
    <div className="card">
      <h2>Nouvelle recette</h2>
      <p className="note">Les cotisations arrivent ici à l'encaissement. Un don s'enregistre dans Dons, avec son reçu. Ce formulaire sert aux autres recettes.</p>
      {!rubriques.length && <div className="al warn">Aucune rubrique de recette pour l'instant. Elles se créent seules dès que la comptabilité ouvre la plateforme avec internet. La liste se règle dans <Lien a="/finances/caisses">Caisses</Lien>, sous « Rubriques ».</div>}
      <div className="g2 large">
        <label className="f">Rubrique<select aria-label="Rubrique de la recette" value={rubrique} onChange={(e) => setRubrique(e.target.value)}>{rubriques.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</select></label>
        <label className="f">Compte<select aria-label="Compte de la recette" value={compte} onChange={(e) => setCompte(e.target.value as CompteId)}><OptionsDeCompte comptes={comptesActifs(f)} /></select></label>
        <label className="f">Montant ({devise})<input inputMode="decimal" value={texte} onChange={(e) => setTexte(e.target.value)} /></label>
        {t.champ}
        <label className="f">Date<input type="date" value={date} max={jour} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="f">Libellé<input value={libelle} placeholder="Provenance et objet" onChange={(e) => setLibelle(e.target.value)} /></label>
      </div>
      <p className="note num">Équivalent : {equivalent(montant, devise, t.taux)}</p>
      {t.confirmation}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <button type="button" className="btn" onClick={enregistrer}>Enregistrer la recette</button>
    </div>
  );
}
