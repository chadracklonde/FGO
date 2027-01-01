export type Devise = "USD" | "CDF";

/** Mois au format « AAAA-MM ». */
export type Mois = string;

/** À partir de `depuis`, montants de l'adhésion et de la cotisation mensuelle, en cents. */
export interface Tarif {
  depuis: Mois;
  adhesionCents: number;
  cotisationCents: number;
}

export interface Categorie {
  id: string;
  nom: string;
  tarifs: Tarif[];
  active: boolean;
}
