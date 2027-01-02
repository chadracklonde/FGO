import { useMemo, useState, type ReactNode } from "react";
import { texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { Coquille } from "../../composants/Coquille";
import { deviseDuCompte, estSpecial, nomDuCompte, type CompteId } from "../../domaine/comptes";
import { sommesBloquees } from "../../domaine/comptes-speciaux";
import { suiteDe } from "../../domaine/controle";
import { etatDepense, type Depense } from "../../domaine/depenses";
import { soldes } from "../../domaine/livre";
import { formatDate } from "../../domaine/mois";
import { ecartDeTaux, equivalentCents, formatCdf, formatMontant, formatUsd } from "../../domaine/montants";
import { etatDemande, type Cible } from "../../domaine/operations";
import { peutSaisirFinances, peutVoirFinances, type Utilisateur } from "../../domaine/roles";
import { RUBRIQUES_DE_DEPART } from "../../domaine/rubriques";
import type { Devise } from "../../domaine/types";
import { dernierTaux } from "../../domaine/versement";
import { agir } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";
import { demanderAnnulationFinance } from "../../donnees/operations";
import { useFinances } from "../../donnees/suivi";

export type Finances = NonNullable<ReturnType<typeof useFinances>>;

/** Écran des finances : il s'ouvre aux rôles permis et attend toutes les données. */
export function CadreFinances({ titre, chemin, ouvert = peutVoirFinances, children }: { titre: string; chemin: string; ouvert?: (u: Utilisateur) => boolean; children: (f: Finances) => ReactNode }) {
  const { utilisateur: u } = useMagasin();
  const permis = ouvert(u);
  const f = useFinances(permis);
  return (
    <Coquille titre={titre} chemin={chemin}>
      {!permis ? <div className="card">Votre rôle ne donne pas accès à cet écran.</div> : f ? children(f) : <p role="status">Chargement des finances…</p>}
    </Coquille>
  );
}

export const nomDeRubrique = (f: Pick<Finances, "rubriques">, id: string | null) => f.rubriques.find((r) => r.id === id)?.nom ?? RUBRIQUES_DE_DEPART.find((r) => r.id === id)?.nom ?? id ?? "";

export const depensesEtats = (f: Finances) => {
  const payees = new Set(f.ecritures.map((e) => e.id));
  const decisions = new Map(f.decisions_depenses.map((x) => [x.id, x]));
  const avis = new Map(f.avis_depenses.map((x) => [x.id, x]));
  return f.depenses
    .map((d) => ({ d, avis: avis.get(d.id), decision: decisions.get(d.id), etat: etatDepense(d, avis.get(d.id), decisions.get(d.id), payees.has(d.id), f.annulees.has(d.id)) }))
    .sort((a, b) => b.d.date.localeCompare(a.d.date) || b.d.numero.localeCompare(a.d.numero));
};

/** Plusieurs petites dépenses proches qui, ensemble, dépassent le seuil. L'avertissement ne bloque rien. */
export function Fractionnement({ f, d }: { f: Finances; d: Pick<Depense, "id" | "rubrique" | "libelle" | "beneficiaire" | "date" | "cents"> }) {
  const seuils = useSeuils();
  const suite = suiteDe(d, depensesEtats(f).filter((x) => x.etat !== "annulee" && x.etat !== "rejetee").map((x) => x.d as typeof d), seuils);
  if (!suite) return null;
  const autres = suite.filter((x) => x.id !== d.id);
  return (
    <div className="al warn" role="status">
      <b>Fractionnement possible.</b> Avec {autres.map((x) => `${x.libelle} (${formatUsd(x.cents)}, ${formatDate(x.date)})`).join(", ")}, le total atteint {formatUsd(suite.reduce((t, x) => t + x.cents, 0))} en sept jours, au-dessus du seuil de {texteDesSeuils(seuils)}. S'il s'agit du même achat, une seule demande passe par le Président. Le Trésorier général voit aussi ce signalement.
    </div>
  );
}

export const lireNombre = (texte: string): number => Number(texte.replace(/\s/g, "").replace(",", ".")) || 0;

/** Taux du jour, à confirmer à chaque opération. */
export function useTaux(f: Pick<Finances, "ecritures">, libelle = "Taux du jour (1 USD = … CDF)") {
  const { versements } = useMagasin();
  const ancien = dernierTaux([...versements, ...f.ecritures]);
  const [texte, setTexte] = useState(ancien ? String(ancien) : "");
  const [confirme, setConfirme] = useState(false);
  const taux = lireNombre(texte);
  return {
    taux,
    confirme,
    remettre: (t?: number) => { setConfirme(false); if (t) setTexte(String(t)); },
    champ: <label className="f">{libelle}<input inputMode="decimal" value={texte} onChange={(e) => { setTexte(e.target.value); setConfirme(false); }} /></label>,
    confirmation: (
      <>
        {ecartDeTaux(taux, ancien) && taux > 0 && <div className="al warn" role="status">Ce taux s'écarte de plus de 10 % du dernier taux saisi ({formatCdf(ancien!)}).</div>}
        <label className="ck"><input type="checkbox" checked={confirme} onChange={(e) => setConfirme(e.target.checked)} /><span>Je confirme ce taux{ancien ? ` (dernier saisi : ${formatCdf(ancien)})` : ""}</span></label>
      </>
    ),
  };
}

export const equivalent = (montant: number | null, devise: Devise, taux: number): string => (montant && taux > 0 ? formatUsd(equivalentCents(montant, devise, taux)) : "—");

/** Comptes généraux utilisés. Les comptes spéciaux ont leurs propres écrans pour recevoir de l'argent. */
export const comptesActifs = (f: Finances, devise?: Devise): CompteId[] => f.comptes.filter((c) => c.actif && !estSpecial(c.id) && (!devise || deviseDuCompte(c.id) === devise)).map((c) => c.id);

/** Ce qu'un compte peut encore payer : son solde, sans les virements qui attendent une décision. */
export function useDisponible(f: Finances) {
  return useMemo(() => {
    const s = soldes(f.livre.lignes, f.comptes);
    const bloquees = sommesBloquees(f.virements, f.decisions_virements);
    const bloque = (c: CompteId) => bloquees.get(c) ?? 0;
    return { soldes: s, bloquees, bloque, disponible: (c: CompteId) => (s[c] ?? 0) - bloque(c) };
  }, [f]);
}

/** `disponible` : montre aussi la somme disponible. */
export const OptionsDeCompte = ({ comptes, disponible }: { comptes: CompteId[]; disponible?: (c: CompteId) => number }) =>
  comptes.map((c) => <option key={c} value={c}>{nomDuCompte(c)}{disponible && `, ${formatMontant(disponible(c), deviseDuCompte(c))}`}</option>);

/** Somme disponible du compte choisi, et ce qui y est bloqué. */
export function SommeDisponible({ d, compte }: { d: ReturnType<typeof useDisponible>; compte: CompteId }) {
  const devise = deviseDuCompte(compte);
  return <span className="note num">Solde du compte : {formatMontant(d.soldes[compte] ?? 0, devise)}{d.bloque(compte) > 0 && `, dont ${formatMontant(d.bloque(compte), devise)} bloqués par un virement en attente`}</span>;
}

export const sommeSignee = (montant: number, devise: Devise): string => `${montant < 0 ? "− " : "+ "}${formatMontant(Math.abs(montant), devise)}`;

/** Demande d'annulation d'une opération, avec son motif et sa suite. */
export function DemanderAnnulation({ f, cible, id, resume }: { f: Finances; cible: Cible; id: string; resume: string }) {
  const { utilisateur: u } = useMagasin();
  const [motif, setMotif] = useState<string | null>(null);
  const [erreur, setErreur] = useState("");
  const demande = f.demandes_finances.find((x) => x.id === id);
  const etat = etatDemande(demande, f.decisions_finances.find((x) => x.id === id));
  if (etat === "demande") return <span className="tag warn">Annulation demandée</span>;
  if (etat === "annule") return <span className="tag">Annulée</span>;
  const m = f.mouvements.find((x) => x.id === id);
  const comptes = [f.ecritures.find((x) => x.id === id)?.compte, m?.de, m?.vers];
  if (f.comptes_speciaux.some((c) => c.fermeLe !== null && comptes.includes(c.id))) return <span className="tag">Compte fermé</span>;

  function envoyer() {
    if (!motif!.trim()) return setErreur("Écrivez le motif.");
    agir(u, peutSaisirFinances, () => {
      demanderAnnulationFinance(u, cible, id, resume, motif!, (demande?.rang ?? 0) + 1);
      setMotif(null);
    });
  }

  return (
    <>
      {etat === "refus" && <span className="tag bad">Annulation refusée</span>}
      {peutSaisirFinances(u) && (motif === null
        ? <button type="button" className="chip" aria-label={`Demander l'annulation : ${resume}`} onClick={() => { setMotif(""); setErreur(""); }}>Annuler</button>
        : (
          <div className="col" style={{ gap: 8 }}>
            <label className="f">Motif de l'annulation<input value={motif} onChange={(e) => { setMotif(e.target.value); setErreur(""); }} /></label>
            {erreur && <div className="al bad" role="alert">{erreur}</div>}
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn s" onClick={envoyer}>Envoyer la demande</button>
              <button type="button" className="chip" onClick={() => setMotif(null)}>Renoncer</button>
            </div>
          </div>
        ))}
    </>
  );
}

/** Photo prise avec l'appareil ou choisie dans les fichiers, réduite avant l'envoi. */
export function BoutonPhoto({ texte, choisie, reduire }: { texte: string; choisie: (image: string) => void; reduire: (f: Blob) => Promise<string> }) {
  const [erreur, setErreur] = useState("");
  return (
    <>
      <label className="btn s fichier">
        {texte}
        <input type="file" accept="image/*" capture="environment" aria-label={texte} onChange={(e) => {
          const fichier = e.target.files?.[0];
          e.target.value = "";
          if (!fichier) return;
          setErreur("");
          reduire(fichier).then(choisie, () => setErreur("Cette image n'a pas pu être lue."));
        }} />
      </label>
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
    </>
  );
}
