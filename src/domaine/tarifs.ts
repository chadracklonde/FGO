import type { Categorie, Mois, Tarif } from "./types";

/** Tarif en vigueur pour un mois. Avant le premier tarif connu, le plus ancien s'applique. */
export function tarifDuMois(tarifs: Tarif[], mois: Mois): Tarif {
  const tries = [...tarifs].sort((a, b) => a.depuis.localeCompare(b.depuis));
  const trouve = tries.filter((t) => t.depuis <= mois).at(-1) ?? tries[0];
  if (!trouve) throw new Error("Aucun tarif pour cette catégorie");
  return trouve;
}

const depart = (id: string, nom: string, dollars: number): Categorie => ({
  id,
  nom,
  active: true,
  tarifs: [{ depuis: "2000-01", adhesionCents: dollars * 100, cotisationCents: dollars * 100 }],
});

/** Catégories créées au premier démarrage, modifiables ensuite dans les paramètres. */
export const CATEGORIES_DE_DEPART: Categorie[] = [
  depart("simple", "Membre simple", 1),
  depart("physique", "Membre physique", 5),
  depart("bureaux", "Membre des bureaux", 10),
  depart("conseil", "Membre du conseil d'administration", 100),
  depart("president", "Président du conseil d'administration", 200),
];
