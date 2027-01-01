export interface Association {
  nom: string;
  sousTitre: string;
  /** Lieu où les documents sont établis. */
  lieu: string;
  adresse: string;
  telephone: string;
  email: string;
  /** Image du logo, ou vide pour le logo de l'application. */
  logo: string;
  signataires: { nom: string; fonction: string; interim: boolean }[];
  /** Petit reste en francs qui compte comme payé. */
  seuilResteCdf: number;
  /** Ce que la page publique d'une carte montre. */
  publique: { nom: boolean; photo: boolean; date: boolean; historique: boolean; categorie: boolean; reste: boolean };
}

export const ASSOCIATION_DE_DEPART: Association = {
  nom: "Fondation Georges Okanda",
  sousTitre: "FGO asbl, Direction Exécutive",
  lieu: "Kindu",
  adresse: "",
  telephone: "",
  email: "",
  logo: "",
  signataires: [],
  seuilResteCdf: 500,
  publique: { nom: true, photo: true, date: true, historique: true, categorie: true, reste: true },
};
