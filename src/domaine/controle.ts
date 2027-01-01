import type { AuNomDe } from "./assistance";
import { auDessus, type Seuils } from "./circuit";
import type { Depense } from "./depenses";

export type CibleDeControle = "depenses" | "ecritures" | "mouvements" | "comptages" | "paies" | "budgets" | "exercices" | "demandes_financement" | "rapports";

/** Marque du Trésorier général. Elle ne bloque pas le paiement et ne s'efface pas : une nouvelle la remplace. */
export interface Controle extends AuNomDe {
  id: string;
  cible: CibleDeControle;
  objet: string;
  verifie: boolean;
  observation: string;
  par: string;
  parNom: string;
  le: number;
}

export const marqueDe = (controles: Controle[], cible: CibleDeControle, objet: string): Controle | undefined =>
  controles.filter((c) => c.cible === cible && c.objet === objet).sort((a, b) => b.le - a.le)[0];

export const controlerObservation = (verifie: boolean, observation: string): string[] => (verifie || observation.trim() ? [] : ["Écrivez l'observation."]);

type Fraction = Pick<Depense, "id" | "rubrique" | "libelle" | "beneficiaire" | "date" | "montant" | "devise">;
const JOUR = 86_400_000;
const simple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const cleDe = (d: Fraction) => simple(d.beneficiaire) || `${d.rubrique} ${simple(d.libelle)}`;

/**
 * Dépenses peut-être fractionnées : chacune dans le seuil, même bénéficiaire (à défaut, même objet),
 * sept jours, et un total au-dessus. Le Trésorier juge. `cle` nomme le bénéficiaire quand la dépense ne le dit pas.
 */
export function fractionnements<T extends Fraction>(depenses: T[], seuils: Seuils, cle: (d: T) => string = cleDe): T[][] {
  const groupes = Map.groupBy(depenses.filter((d) => !auDessus([d], seuils)), cle);
  return [...groupes.values()].flatMap((g) => {
    const liste = [...g].sort((a, b) => a.date.localeCompare(b.date));
    const suites: T[][] = [];
    for (let i = 0; i < liste.length; ) {
      const suite = liste.filter((d, k) => k >= i && Date.parse(d.date) - Date.parse(liste[i]!.date) < 7 * JOUR);
      if (suite.length > 1 && auDessus(suite, seuils)) { suites.push(suite); i += suite.length; } else i++;
    }
    return suites;
  });
}
