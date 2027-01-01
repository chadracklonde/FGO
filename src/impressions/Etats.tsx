import type { Association } from "../domaine/association";
import { deviseDuCompte, nomDuCompte } from "../domaine/comptes";
import type { EtatAnnuel, lignesDesEtats, ReglagesEtats } from "../domaine/etats";
import { formatMontant, formatUsd } from "../domaine/montants";
import { LigneA4, PageA4, Signatures } from "./A4";

/** États annuels au format A4, une page par document. Les signatures se font à la main, sous les titres réglés. */
export function EtatsImprimes({ association: a, etat: e, lignes, reglages: r, provisoire, page }: {
  association: Association; etat: EtatAnnuel; lignes: ReturnType<typeof lignesDesEtats>; reglages: ReglagesEtats; provisoire: boolean; page?: 1 | 2;
}) {
  const commun = {
    association: a,
    ...(provisoire && { provisoire: "MODÈLE PROVISOIRE" }),
    pied: (
      <>
        <p>{provisoire ? "Présentation à valider par un comptable" : "Référentiel"} ({r.referentiel}).</p>
        <p>Fait à {a.lieu}, le ……………………</p>
        <Signatures titres={r.signataires} />
      </>
    ),
  };
  const nom = (x: { ref: string; nom: string }) => (x.ref ? `${x.ref} · ${x.nom}` : x.nom);
  const serre = lignes.recettes.length + lignes.depenses.length > 13;
  const total = (d: "USD" | "CDF") => formatMontant(e.tresorerie.filter((t) => deviseDuCompte(t.compte) === d).reduce((s, t) => s + t.cloture, 0), d);
  return (
    <>
      {page !== 2 && (
        <PageA4 {...commun} titre={r.titres.recettes.toUpperCase()} sousTitre={`Exercice du 1er janvier au 31 décembre ${e.annee}, en dollars`}>
          <div className={serre ? "serre" : ""}>
            <h2>Recettes</h2>
            {lignes.recettes.map((x) => <LigneA4 key={nom(x)} nom={nom(x)} valeur={formatUsd(x.cents)} />)}
            <LigneA4 fort nom="Total des recettes" valeur={formatUsd(e.recettes.cents)} />
            <h2>Dépenses</h2>
            {lignes.depenses.map((x) => <LigneA4 key={nom(x)} nom={nom(x)} valeur={formatUsd(x.cents)} />)}
            <LigneA4 fort nom="Total des dépenses" valeur={formatUsd(e.depenses.cents)} />
            <div className="resultat"><LigneA4 fort nom={`${e.resultatCents < 0 ? "Déficit" : "Excédent"} de l'exercice`} valeur={formatUsd(e.resultatCents)} /></div>
          </div>
        </PageA4>
      )}
      {page !== 1 && (
        <PageA4 {...commun} titre={r.titres.tresorerie.toUpperCase()} sousTitre={`Au 31 décembre ${e.annee}`}>
          <LigneA4 fort nom="Compte" valeur="Solde" />
          {e.tresorerie.map((t) => <LigneA4 key={t.compte} nom={nomDuCompte(t.compte)} valeur={formatMontant(t.cloture, deviseDuCompte(t.compte))} />)}
          <LigneA4 fort nom="Total en dollars" valeur={total("USD")} />
          <LigneA4 fort nom="Total en francs" valeur={total("CDF")} />
          <p>Les soldes en francs sont donnés en francs ; la monnaie des états officiels est à confirmer.</p>
        </PageA4>
      )}
    </>
  );
}
