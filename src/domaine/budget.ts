import type { AuNomDe } from "./assistance";
import type { DecisionDuCircuit, Qualite } from "./circuit";
import { parRubrique, type LigneDuLivre } from "./livre";
import type { Rubrique, Sens } from "./rubriques";

/** Prévisions facultatives d'une année, par rubrique, en cents de dollar. */
export interface Budget {
  annee: number;
  lignes: Record<string, number>;
  /** Version. Chaque modification prend le rang suivant et reprend le circuit au début. */
  rang?: number;
  parNom?: string;
  le?: number;
}

interface EtapeSignee extends AuNomDe {
  /** « 2027_2 » : année et rang. */
  id: string;
  par: string;
  parNom: string;
  le: number;
}
export type Transmission = EtapeSignee & { qualite: Qualite };
export type AvisDuTresorier = "favorable" | "reserves" | "defavorable";
export const AVIS_DU_TRESORIER: Record<AvisDuTresorier, string> = { favorable: "Favorable", reserves: "Favorable avec réserves", defavorable: "Défavorable" };
export type AvisBudget = EtapeSignee & { avis: AvisDuTresorier; observations: string };
export type DecisionBudget = DecisionDuCircuit & { annee: number; lignes: Record<string, number> };

export interface SuiviDuBudget {
  budgets: Budget[];
  transmissions_budgets: Transmission[];
  avis_budgets: AvisBudget[];
  decisions_budgets: DecisionBudget[];
}

export type EtatBudget = "a_preparer" | "a_transmettre" | "au_tresorier" | "au_president" | "approuve" | "renvoye";
export const ETATS_BUDGET: Record<EtatBudget, string> = {
  a_preparer: "À préparer par le comptable",
  a_transmettre: "Chez le Directeur exécutif",
  au_tresorier: "Chez le Trésorier général",
  au_president: "Chez le Président",
  approuve: "Approuvé",
  renvoye: "Renvoyé au comptable",
};

export const versionDuBudget = (b: Pick<Budget, "annee" | "rang">): string => `${b.annee}_${b.rang}`;

/** Où en est la dernière version. Un budget d'avant ce circuit est à enregistrer de nouveau. */
export function suivreBudget(annee: number, s: SuiviDuBudget) {
  const budget = s.budgets.find((b) => b.annee === annee);
  const id = budget?.rang ? versionDuBudget(budget) : "";
  const transmission = s.transmissions_budgets.find((x) => x.id === id);
  const avis = s.avis_budgets.find((x) => x.id === id);
  const decision = s.decisions_budgets.find((x) => x.id === id);
  const etat: EtatBudget = !id ? "a_preparer" : decision ? (decision.approuve ? "approuve" : "renvoye") : avis ? "au_president" : transmission ? "au_tresorier" : "a_transmettre";
  return { budget, id, transmission, avis, decision, etat };
}

/** Le réalisé se compare à la dernière version approuvée, même si une autre est en préparation. */
export function budgetApprouve(annee: number, decisions: DecisionBudget[]): Budget | undefined {
  const d = decisions.filter((x) => x.annee === annee && x.approuve).sort((a, b) => b.le - a.le)[0];
  return d && { annee, lignes: d.lignes };
}

export const controlerAvisBudget = (avis: AvisDuTresorier, observations: string): string[] => (avis === "favorable" || observations.trim() ? [] : ["Écrivez vos observations."]);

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
