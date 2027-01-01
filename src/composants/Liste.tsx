import type { ReactNode } from "react";

export interface Colonne<T> {
  titre: string;
  valeur: (x: T) => ReactNode;
  num?: boolean;
}

/** Tableau sur ordinateur, cartes sur téléphone. La première colonne nomme la ligne. */
export function Liste<T>({ lignes, cle, colonnes, actions }: { lignes: T[]; cle: (x: T) => string; colonnes: Colonne<T>[]; actions?: (x: T) => ReactNode }) {
  return (
    <table className="t liste" role="table">
      <thead>
        <tr>{colonnes.map((c) => <th scope="col" key={c.titre}>{c.titre}</th>)}{actions && <th scope="col">Action</th>}</tr>
      </thead>
      <tbody>
        {lignes.map((x) => (
          <tr key={cle(x)} role="row">
            {colonnes.map((c) => <td key={c.titre} role="cell" data-titre={c.titre} className={c.num ? "num" : undefined}>{c.valeur(x)}</td>)}
            {actions && <td role="cell" className="boutons"><div className="actions">{actions(x)}</div></td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
