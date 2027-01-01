import { Logo } from "../composants/Logo";
import type { Association } from "../domaine/association";
import { cellules, cellulesDuReversement, COLONNES, COLONNES_REVERSEMENT, NOTE_REVERSEMENT, type ListeDeDepenses } from "../domaine/depenses-projet";
import { formatUsd } from "../domaine/montants";

export const TableDesDepenses = ({ r }: { r: ListeDeDepenses }) => (
  <table className="t depenses">
    <thead><tr>{COLONNES.map((c) => <th key={c}>{c}</th>)}</tr></thead>
    <tbody>{r.lignes.map((l, i) => <tr key={i}>{cellules(l).map((c, j) => <td key={j} data-titre={COLONNES[j]} className={j > 2 && j < 6 ? "num" : ""}>{c}</td>)}</tr>)}</tbody>
  </table>
);

export const Reversements = ({ r }: { r: ListeDeDepenses }) => !!r.reversements?.length && (
  <>
    <h4>Reversements sur un compte général</h4>
    <div className="defile">
      <table className="t depenses">
        <thead><tr>{COLONNES_REVERSEMENT.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{r.reversements.map((l, i) => <tr key={i}>{cellulesDuReversement(l).map((c, j) => <td key={j} data-titre={COLONNES_REVERSEMENT[j]} className={j === 2 || j === 3 ? "num" : ""}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <p className="note">{NOTE_REVERSEMENT}</p>
  </>
);

/** Historique des dépenses d'un projet. La liste suit de page en page, avec ses titres de colonnes. */
export const DepensesImprimees = ({ association: a, projet, periode, r, jour }: { association: Association; projet: string; periode: string; r: ListeDeDepenses; jour: string }) => (
  <div className="document suite">
    <header>
      <Logo variante="complet" source={a.logo} />
      <div><strong className="nom-fondation">{a.nom.toUpperCase()} asbl</strong><span>{a.adresse}</span></div>
    </header>
    <h1>DÉPENSES DU PROJET</h1>
    <p className="sous-titre">{projet}<br />{periode}</p>
    {r.lignes.length ? <TableDesDepenses r={r} /> : <p>Aucune dépense payée.</p>}
    <div className="ligne-a4 fort"><span>Total, en équivalent dollars</span><span className="num">{formatUsd(r.cents)}</span></div>
    <Reversements r={r} />
    <p>Établi le {jour}.</p>
  </div>
);
