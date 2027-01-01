import { useState } from "react";
import { Lien } from "../../composants/Route";
import { deviseDuCompte, type CompteId } from "../../domaine/comptes";
import { controlerDepense, decouvert, type SaisieDepense as Saisie } from "../../domaine/depenses";
import { soldes } from "../../domaine/livre";
import { aujourdhui } from "../../domaine/mois";
import { formatMontant, lireMontant } from "../../domaine/montants";
import { lireDepenseRefusee } from "../../domaine/refus";
import { peutSaisirFinances } from "../../domaine/roles";
import { rubriquesASaisir } from "../../domaine/rubriques";
import { agir } from "../../donnees/assistance";
import { saisirDepense } from "../../donnees/depenses";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { retirerSaisie } from "../../donnees/rejets";
import { BoutonPhoto, CadreFinances, comptesActifs, equivalent, OptionsDeCompte, useTaux, type Finances } from "./commun";

/** `reprise` : saisie refusée à corriger. */
export const SaisieDepense = ({ reprise }: { reprise: string | null }) => (
  <CadreFinances titre="Saisie d'une dépense" chemin="/finances/depense" ouvert={peutSaisirFinances}>{(f) => <Contenu f={f} reprise={reprise} />}</CadreFinances>
);

function Contenu({ f, reprise }: { f: Finances; reprise: string | null }) {
  const { utilisateur: u, saisies } = useMagasin();
  const jour = aujourdhui();
  const comptes = comptesActifs(f);
  const [refusee] = useState(() => saisies.find((s) => s.id === reprise && s.etat === "refusee"));
  const r = refusee && lireDepenseRefusee(refusee);
  const [s, setS] = useState({
    date: r?.date ?? jour, rubrique: r?.rubrique ?? "", libelle: r?.libelle ?? "", beneficiaire: r?.beneficiaire ?? "",
    compte: (r?.bon?.compte ?? (r ? comptes.find((c) => deviseDuCompte(c) === r.devise) : undefined) ?? comptes[0] ?? "caisse_usd") as CompteId,
    montant: r ? (r.devise === "USD" ? (r.montant / 100).toFixed(2).replace(".", ",") : String(r.montant)) : "",
  });
  const [facture, setFacture] = useState<string | null>(r && !r.bon ? refusee?.image ?? null : null);
  const [bon, setBon] = useState(!!r?.bon);
  const [photoBon, setPhotoBon] = useState<string | null>(r?.bon ? refusee?.image ?? null : null);
  const [erreur, setErreur] = useState("");
  const [ok, setOk] = useState("");
  const t = useTaux(f, "Taux (1 USD = … CDF), à confirmer");

  const devise = deviseDuCompte(s.compte);
  const montant = lireMontant(s.montant, devise);
  const solde = soldes(f.livre.lignes, f.comptes)[s.compte];
  const changer = (x: Partial<typeof s>) => { setS({ ...s, ...x }); setErreur(""); setOk(""); };

  function envoyer() {
    const manque = [!s.rubrique && "la rubrique", !s.libelle.trim() && "le libellé", !montant && "le montant", !(t.taux > 0) && "le taux", !facture && "la photo du justificatif", bon && !photoBon && "la photo du bon signé"].filter(Boolean);
    if (manque.length) return setErreur(`Il manque : ${manque.join(", ")}.`);
    const saisie: Saisie = { rubrique: s.rubrique, libelle: s.libelle, beneficiaire: s.beneficiaire, date: s.date, montant, devise, taux: t.taux, tauxConfirme: t.confirme, bon: bon ? { compte: s.compte, image: photoBon } : null };
    const motifs = controlerDepense(saisie, jour);
    if (motifs.length) return setErreur(motifs.join(" "));
    agir(u, peutSaisirFinances, () => enregistrer(saisie));
  }

  function enregistrer(saisie: Saisie) {
    saisirDepense(u, { ...saisie, montant: montant! }, facture);
    if (refusee) retirerSaisie(refusee.id);
    setOk(bon ? "Dépense enregistrée comme payée, en attente de confirmation de l'approbateur." : "Dépense enregistrée. Elle ne peut pas être payée avant approbation.");
    setErreur("");
    setS({ ...s, rubrique: "", libelle: "", beneficiaire: "", montant: "" });
    setFacture(null);
    setBon(false);
    setPhotoBon(null);
    t.remettre();
  }

  return (
    <div className="cote" style={{ "--cote": "minmax(0,3fr) minmax(0,2fr)" } as never}>
      <div className="card">
        <h2>{refusee ? "Reprendre la dépense refusée" : "Nouvelle dépense"}</h2>
        {r?.bon && <p className="note">La photo de la facture est à reprendre : seule celle du bon a été gardée.</p>}
        <div className="g2 large">
          <label className="f">Date<input type="date" max={jour} value={s.date} onChange={(e) => changer({ date: e.target.value })} /></label>
          <label className="f">Rubrique<select value={s.rubrique} onChange={(e) => changer({ rubrique: e.target.value })}><option value="">Choisir</option>{rubriquesASaisir(f.rubriques, "depense").map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>
        </div>
        <label className="f">Libellé<input value={s.libelle} placeholder="Objet de la dépense" onChange={(e) => changer({ libelle: e.target.value })} /></label>
        <label className="f">Payé à<input value={s.beneficiaire} onChange={(e) => changer({ beneficiaire: e.target.value })} /></label>
        <div className="g2 large">
          <label className="f">Compte<select value={s.compte} onChange={(e) => changer({ compte: e.target.value as CompteId })}><OptionsDeCompte comptes={comptes} /></select></label>
          <label className="f">Montant ({devise})<input inputMode="decimal" value={s.montant} onChange={(e) => changer({ montant: e.target.value })} /></label>
          {t.champ}
          <div className="col" style={{ gap: 4 }}>
            <span className="note">Équivalent</span>
            <b className="num" style={{ fontSize: 20 }}>{equivalent(montant, devise, t.taux)}</b>
            <span className="note num">Solde du compte : {formatMontant(solde, devise)}</span>
          </div>
        </div>
        {t.confirmation}
        {montant !== null && decouvert(solde, montant) && <div className="al warn" role="status">Le montant dépasse le solde du compte.</div>}
      </div>
      <div className="col">
        <div className="card">
          <h2>Justificatif</h2>
          <div className="vide">{facture ? <img src={facture} alt="Justificatif" /> : <span className="note">Facture ou reçu du fournisseur</span>}</div>
          <BoutonPhoto texte={facture ? "Reprendre la photo" : "Photographier le justificatif"} choisie={(x) => { setFacture(x); setErreur(""); }} reduire={reduireSouche} />
          <label className="ck"><input type="checkbox" checked={bon} onChange={(e) => { setBon(e.target.checked); setErreur(""); }} /><span>Approuvée sans connexion, sur un bon signé</span></label>
          {bon && (
            <div className="col" style={{ gap: 8 }}>
              <div className="vide">{photoBon ? <img src={photoBon} alt="Bon signé" /> : <span className="note">Bon signé par l'approbateur</span>}</div>
              <BoutonPhoto texte={photoBon ? "Reprendre la photo du bon" : "Photographier le bon signé"} choisie={(x) => { setPhotoBon(x); setErreur(""); }} reduire={reduireSouche} />
              <p className="note">L'approbateur confirme ensuite dans l'application, après synchronisation.</p>
            </div>
          )}
        </div>
        {erreur && <div className="al bad" role="alert">{erreur}</div>}
        {ok && <div className="al ok" role="status">{ok} <Lien a="/finances/approbations">Voir les dépenses à approuver</Lien></div>}
        <button type="button" className="btn" onClick={envoyer}>Envoyer à l'approbation</button>
        {u.role !== "superadmin" && <p className="note">Vous ne pouvez pas approuver une dépense que vous avez saisie.</p>}
      </div>
    </div>
  );
}
