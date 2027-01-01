import { useEffect, useState } from "react";
import { Lien } from "../../composants/Route";
import { deviseDuCompte, type CompteId } from "../../domaine/comptes";
import { controlerDepense, decouvert, type SaisieDepense as Saisie } from "../../domaine/depenses";
import { soldes } from "../../domaine/livre";
import { aujourdhui } from "../../domaine/mois";
import { equivalentCents, formatMontant, lireMontant } from "../../domaine/montants";
import { lireDepenseRefusee } from "../../domaine/refus";
import { peutSaisirFinances } from "../../domaine/roles";
import { rubriquesASaisir } from "../../domaine/rubriques";
import type { Projet } from "../../domaine/projets";
import { NATURES, numeroDeBeneficiaire, type Aide } from "../../domaine/social";
import { useListe } from "../../donnees/administration";
import { agir } from "../../donnees/assistance";
import { saisirDepense } from "../../donnees/depenses";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { retirerSaisie } from "../../donnees/rejets";
import { lirePieceDAide } from "../../donnees/social";
import { BoutonPhoto, CadreFinances, comptesActifs, equivalent, Fractionnement, OptionsDeCompte, useTaux, type Finances } from "./commun";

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
    date: r?.date ?? jour, rubrique: r?.rubrique ?? "", libelle: r?.libelle ?? "", beneficiaire: r?.beneficiaire ?? "", projetId: r?.projetId ?? "",
    compte: ((r ? comptes.find((c) => deviseDuCompte(c) === r.devise) : undefined) ?? comptes[0] ?? "caisse_usd") as CompteId,
    montant: r ? (r.devise === "USD" ? (r.montant / 100).toFixed(2).replace(".", ",") : String(r.montant)) : "",
  });
  const [facture, setFacture] = useState<string | null>(refusee?.image ?? null);
  /** Aide à un bénéficiaire que la dépense paie. */
  const [aide, setAide] = useState((refusee?.donnees as { aide?: string } | undefined)?.aide ?? "");
  /** Justificatif que la chargée genre a joint à l'aide. Une autre photo le remplace. */
  const [pieceDAide, setPieceDAide] = useState<string | null>(null);
  useEffect(() => {
    setPieceDAide(null);
    if (!aide) return;
    let actuel = true;
    void lirePieceDAide(aide).then((x) => { if (actuel) setPieceDAide(x); });
    return () => { actuel = false; };
  }, [aide]);
  const piece = facture ?? pieceDAide;
  const rubriques = rubriquesASaisir(f.rubriques, "depense");
  const { liste: projets } = useListe<Projet>("projets");
  const { liste: aides } = useListe<Aide>("aides");
  const aDemander = (aides ?? []).filter((a) => !a.enDon && !a.remiseLe && !f.depenses.some((d) => d.id === a.id)).sort((a, b) => a.date.localeCompare(b.date));
  const [erreur, setErreur] = useState("");
  const [ok, setOk] = useState("");
  const t = useTaux(f, "Taux (1 USD = … CDF), à confirmer");

  const devise = deviseDuCompte(s.compte);
  const montant = lireMontant(s.montant, devise);
  const solde = soldes(f.livre.lignes, f.comptes)[s.compte];
  const changer = (x: Partial<typeof s>) => { setS({ ...s, ...x }); setErreur(""); setOk(""); };

  function choisirAide(id: string) {
    setAide(id);
    const a = aDemander.find((x) => x.id === id);
    if (!a) return changer({});
    changer({
      ...(rubriques.some((x) => x.id === "aide") ? { rubrique: "aide" } : {}),
      libelle: `Aide : ${NATURES[a.nature].toLowerCase()}${a.detail && `, ${a.detail}`}`, beneficiaire: `Bénéficiaire ${numeroDeBeneficiaire(a)}`, projetId: a.projetId ?? "",
      compte: comptes.find((c) => deviseDuCompte(c) === a.devise) ?? s.compte, montant: a.devise === "USD" ? (a.montant / 100).toFixed(2).replace(".", ",") : String(a.montant),
    });
  }

  function envoyer() {
    const manque = [!s.rubrique && "la rubrique", !s.libelle.trim() && "le libellé", !montant && "le montant", !(t.taux > 0) && "le taux", !piece && "la photo du justificatif"].filter(Boolean);
    if (manque.length) return setErreur(`Il manque : ${manque.join(", ")}.`);
    const saisie: Saisie = { rubrique: s.rubrique, libelle: s.libelle, beneficiaire: s.beneficiaire, date: s.date, montant, devise, taux: t.taux, tauxConfirme: t.confirme, ...(s.projetId ? { projetId: s.projetId } : {}) };
    const motifs = controlerDepense(saisie, jour);
    if (motifs.length) return setErreur(motifs.join(" "));
    agir(u, peutSaisirFinances, () => enregistrer(saisie));
  }

  function enregistrer(saisie: Saisie) {
    saisirDepense(u, { ...saisie, montant: montant! }, piece, aide ? { aide } : {});
    if (refusee) retirerSaisie(refusee.id);
    setOk("Demande enregistrée. Elle ne peut pas être payée avant approbation.");
    setErreur("");
    setS({ ...s, rubrique: "", libelle: "", beneficiaire: "", montant: "", projetId: "" });
    setFacture(null);
    setAide("");
    t.remettre();
  }

  return (
    <div className="cote" style={{ "--cote": "minmax(0,3fr) minmax(0,2fr)" } as never}>
      <div className="card">
        <h2>{refusee ? "Reprendre la dépense refusée" : "Nouvelle dépense"}</h2>
        <div className="g2 large">
          <label className="f">Date<input type="date" max={jour} value={s.date} onChange={(e) => changer({ date: e.target.value })} /></label>
          <label className="f">Rubrique<select value={s.rubrique} onChange={(e) => changer({ rubrique: e.target.value })}><option value="">Choisir</option>{rubriques.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>
        </div>
        {!rubriques.length && <div className="al warn">Aucune rubrique de dépense. Le comptable les crée dans <Lien a="/finances/caisses">Caisses</Lien>, sous « Rubriques ».</div>}
        {(aDemander.length > 0 || aide) && (
          <label className="f">Aide à un bénéficiaire<select value={aide} onChange={(e) => choisirAide(e.target.value)}><option value="">Aucune</option>{aDemander.map((a) => <option key={a.id} value={a.id}>{numeroDeBeneficiaire(a)} · {NATURES[a.nature]} · {formatMontant(a.montant, a.devise)}</option>)}</select></label>
        )}
        {!!projets?.length && (
          <label className="f">Projet<select value={s.projetId} disabled={!!aide} onChange={(e) => changer({ projetId: e.target.value })}><option value="">Aucun projet</option>{projets.filter((p) => p.etat !== "termine" || p.id === s.projetId).map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>
        )}
        <label className="f">Libellé<input value={s.libelle} placeholder="Objet de la dépense" onChange={(e) => changer({ libelle: e.target.value })} /></label>
        <label className="f">Payé à<input value={s.beneficiaire} onChange={(e) => changer({ beneficiaire: e.target.value })} /></label>
        <div className="g2 large">
          <label className="f">Compte prévu<select value={s.compte} onChange={(e) => changer({ compte: e.target.value as CompteId })}><OptionsDeCompte comptes={comptes} /></select></label>
          <label className="f">Montant ({devise})<input inputMode="decimal" value={s.montant} readOnly={!!aide} onChange={(e) => changer({ montant: e.target.value })} /></label>
          {t.champ}
          <div className="col" style={{ gap: 4 }}>
            <span className="note">Équivalent</span>
            <b className="num" style={{ fontSize: 20 }}>{equivalent(montant, devise, t.taux)}</b>
            <span className="note num">Solde du compte : {formatMontant(solde, devise)}</span>
          </div>
        </div>
        {t.confirmation}
        {montant !== null && t.taux > 0 && <Fractionnement f={f} d={{ id: "nouvelle", rubrique: s.rubrique, libelle: s.libelle, beneficiaire: s.beneficiaire, date: s.date, cents: equivalentCents(montant, devise, t.taux) }} />}
        {montant !== null && decouvert(solde, montant) && <div className="al warn" role="status">Le montant dépasse le solde du compte.</div>}
      </div>
      <div className="col">
        <div className="card">
          <h2>Justificatif</h2>
          <div className="vide">{piece ? <img src={piece} alt="Justificatif" /> : <span className="note">Facture ou reçu du fournisseur</span>}</div>
          {!facture && pieceDAide && <p className="note">Pièce jointe à l'aide par le service genre et famille.</p>}
          <BoutonPhoto texte={piece ? "Reprendre la photo" : "Photographier le justificatif"} choisie={(x) => { setFacture(x); setErreur(""); }} reduire={reduireSouche} />
        </div>
        {erreur && <div className="al bad" role="alert">{erreur}</div>}
        {ok && <div className="al ok" role="status">{ok} <Lien a="/finances/approbations">Voir les dépenses à approuver</Lien></div>}
        <button type="button" className="btn" onClick={envoyer}>Envoyer à l'approbation</button>
        {u.role !== "superadmin" && <p className="note">Vous ne pouvez pas approuver une dépense que vous avez saisie.</p>}
      </div>
    </div>
  );
}
