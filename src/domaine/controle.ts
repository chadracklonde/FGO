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

type Fraction = Pick<Depense, "id" | "rubrique" | "libelle" | "beneficiaire" | "date" | "cents">;
const JOUR = 86_400_000;
const simple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const cleDe = (d: Fraction) => simple(d.beneficiaire) || `${d.rubrique} ${simple(d.libelle)}`;

/**
 * Dépenses peut-être fractionnées : chacune dans le seuil, même bénéficiaire (à défaut, même objet),
 * sept jours, et un total au-dessus. Le Trésorier juge. `cle` nomme le bénéficiaire quand la dépense ne le dit pas.
 */
export function fractionnements<T extends Fraction>(depenses: T[], seuils: Seuils, cle: (d: T) => string = cleDe): T[][] {
  const groupes = Map.groupBy(depenses.filter((d) => !auDessus(d.cents, seuils)), cle);
  return [...groupes.values()].flatMap((g) => {
    const liste = [...g].sort((a, b) => a.date.localeCompare(b.date));
    const suites: T[][] = [];
    for (let i = 0; i < liste.length; ) {
      const suite = liste.filter((d, k) => k >= i && Date.parse(d.date) - Date.parse(liste[i]!.date) < 7 * JOUR);
      if (suite.length > 1 && auDessus(suite.reduce((t, d) => t + d.cents, 0), seuils)) { suites.push(suite); i += suite.length; } else i++;
    }
    return suites;
  });
}

/** La suite à laquelle une dépense appartient, elle comprise ; `null` si rien ne fait penser à un fractionnement. */
export const suiteDe = <T extends Fraction>(d: T, depenses: T[], seuils: Seuils): T[] | null =>
  fractionnements([...depenses.filter((x) => x.id !== d.id), d], seuils).find((s) => s.some((x) => x.id === d.id)) ?? null;

export type EtatDuControle = "a_verifier" | "verifie" | "observation";
export const ETATS_DU_CONTROLE: Record<EtatDuControle, string> = { a_verifier: "À vérifier", verifie: "Vérifiée", observation: "Observation" };
interface Cible {
  cible: CibleDeControle;
  objet: string;
}

/** Plusieurs opérations se marquent ensemble : une seule non marquée, et le groupe reste à vérifier. */
export function etatDuControle(controles: Controle[], cibles: Cible[]): { etat: EtatDuControle; marque?: Controle } {
  const marques = cibles.map((c) => marqueDe(controles, c.cible, c.objet));
  const observee = marques.find((m) => m && !m.verifie);
  if (observee) return { etat: "observation", marque: observee };
  return marques.every(Boolean) ? { etat: "verifie", marque: marques[0] } : { etat: "a_verifier" };
}

/** Les reçus d'une journée, dans un même compte, se contrôlent en une fois. */
export function recettesParJour<E extends { id: string; date: string; compte: string; recuId?: string }>(recettes: E[]): { cle: string; liste: E[]; recus: number }[] {
  const groupes = Map.groupBy(recettes, (e) => (e.recuId ? `${e.date}_${e.compte}` : e.id));
  return [...groupes].map(([cle, liste]) => ({ cle, liste, recus: new Set(liste.flatMap((e) => e.recuId ?? [])).size }));
}

/** Opérations dont la dernière marque du Trésorier général est une observation. */
export const observationsOuvertes = (controles: Controle[]): number =>
  [...Map.groupBy(controles, (c) => `${c.cible}/${c.objet}`).values()].filter(([c]) => marqueDe(controles, c!.cible, c!.objet)?.verifie === false).length;
