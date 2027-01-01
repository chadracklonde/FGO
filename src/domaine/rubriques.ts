export type Sens = "recette" | "depense";

export interface Rubrique {
  id: string;
  nom: string;
  sens: Sens;
  active: boolean;
}

/** Liste de départ, à faire valider par un comptable. Une rubrique se désactive, elle ne se supprime pas. */
export const RUBRIQUES_DE_DEPART: Rubrique[] = (
  [
    ["adhesion", "Adhésions", "recette"],
    ["cotisation", "Cotisations", "recette"],
    ["don", "Dons", "recette"],
    ["remboursement_avance", "Remboursements d'avance", "recette"],
    ["autre_recette", "Autres recettes", "recette"],
    ["remuneration", "Rémunérations", "depense"],
    ["avance", "Avances au personnel", "depense"],
    ["impots_sociaux", "Impôts et cotisations sociales", "depense"],
    ["aide", "Aides aux bénéficiaires", "depense"],
    ["activite", "Activités et projets", "depense"],
    ["loyer", "Loyer", "depense"],
    ["fournitures", "Fournitures", "depense"],
    ["transport", "Transport", "depense"],
    ["communication", "Communication", "depense"],
    ["frais_bancaires", "Frais bancaires", "depense"],
    ["autre_depense", "Autres dépenses", "depense"],
  ] as [string, string, Sens][]
).map(([id, nom, sens]) => ({ id, nom, sens, active: true }));

/** Remplies par un encaissement, un don, une avance ou une liste de paie. */
export const RUBRIQUES_RESERVEES = ["adhesion", "cotisation", "remuneration", "avance", "don"];

/** Rubriques qui ne paient jamais un bien durable : leurs dépenses ne sont pas proposées à l'inventaire. */
const SANS_BIEN = ["remuneration", "avance", "impots_sociaux", "aide", "loyer", "transport", "communication", "frais_bancaires"];
export const peutEtreUnBien = (d: { rubrique: string; aide?: boolean }): boolean => !d.aide && !SANS_BIEN.includes(d.rubrique);

export const rubriquesASaisir = (rubriques: Rubrique[], sens: Sens): Rubrique[] =>
  rubriques.filter((r) => r.sens === sens && r.active && !RUBRIQUES_RESERVEES.includes(r.id));
