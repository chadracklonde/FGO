import { parRubrique, type LigneDuLivre } from "./livre";
import type { Rubrique, Sens } from "./rubriques";

/** Prévisions facultatives d'une année, par rubrique, en cents de dollar. */
export interface Budget {
  annee: number;
  lignes: Record<string, number>;
}

export interface LigneDeBudget {
  rubrique: string;
  nom: string;
  sens: Sens;
  prevu: number;
  realise: number;
  /** Négatif quand le réalisé dépasse le prévu. */
  reste: number;
  /** Réalisé sur prévu ; vide sans prévision. */
  part: number | null;
}

/** Une rubrique paraît si elle a une prévision ou un mouvement dans l'année. */
export function comparerBudget(budget: Budget | undefined, lignes: LigneDuLivre[], rubriques: Rubrique[], annee: number): LigneDeBudget[] {
  const realise = new Map(parRubrique(lignes.filter((l) => l.annee === annee)).map((t) => [t.rubrique, t.cents]));
  return rubriques
    .filter((r) => budget?.lignes[r.id] || realise.has(r.id))
    .map((r) => {
      const prevu = budget?.lignes[r.id] ?? 0;
      const fait = realise.get(r.id) ?? 0;
      return { rubrique: r.id, nom: r.nom, sens: r.sens, prevu, realise: fait, reste: prevu - fait, part: prevu ? fait / prevu : null };
    });
}

export function controlerBudget(b: Budget, rubriques: Rubrique[]): string[] {
  const connues = new Set(rubriques.map((r) => r.id));
  return Object.entries(b.lignes).flatMap(([id, cents]) =>
    !connues.has(id) ? [`Rubrique inconnue : ${id}.`] : !Number.isInteger(cents) || cents < 0 ? [`Montant à corriger : ${rubriques.find((r) => r.id === id)!.nom}.`] : []);
}
