/** Fiche fictive complète. */
export const ficheTest = (o: object = {}) => ({
  numero: "A-000001", annee: 2027, type: "personne", nom: "ESSAI", postnom: "Kilo", prenom: "Nadine", lieuNaissance: "Ville-Exemple",
  dateNaissance: "1994-05-14", sexe: "Féminin", etatCivil: "", profession: "", etudes: "", adresse: "Avenue de l'Exemple 12", telephone: "", email: "",
  province: "", nationalite: "", qualite: "", statut: "actif", situations: [], categories: [{ categorieId: "physique", depuis: "2027-01" }],
  adhesionCents: 500, dateAdhesion: null, premierMoisDu: null, sansCotisation: [], declarationLe: "2027-01-01", ancien: false, reprises: [], creePar: "secretaire", ...o,
});
