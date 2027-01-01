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
  /** AAAA-MM-JJ, ou vide tant que le super admin ne l'a pas réglée. */
  miseEnService: string;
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
  miseEnService: "",
  signataires: [],
  seuilResteCdf: 500,
  publique: { nom: true, photo: true, date: true, historique: true, categorie: true, reste: true },
};

/** Date de mise en service, ou vide si elle manque ou si elle est mal saisie dans la console. */
export function dateDeMiseEnService(a: Pick<Association, "miseEnService">): string {
  const d: unknown = a.miseEnService;
  return typeof d === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d) ? d : "";
}
