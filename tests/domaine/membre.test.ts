import { dateDeMiseEnService } from "../../src/domaine/association";
import { expect, test } from "vitest";
import { adhesionALInscription, changerStatut, civilite, estMineur, FICHE_VIDE, initiales, manquesDeLaFiche, nomComplet, premierMoisApresAdhesion, type SaisieFiche } from "../../src/domaine/membre";

const fiche = (o: Partial<SaisieFiche> = {}): SaisieFiche => ({ ...FICHE_VIDE, nom: "Exemple", prenom: "Nadine", categorieId: "physique", declarationLue: true, ...o });

test("les cotisations commencent le mois après le solde de l'adhésion", () => {
  expect(premierMoisApresAdhesion("2026-12-30")).toBe("2027-01");
  expect(premierMoisApresAdhesion("2026-07-01")).toBe("2026-08");
});

test("mineur jusqu'à la veille des 18 ans", () => {
  expect(estMineur("2009-01-02", "2027-01-01")).toBe(true);
  expect(estMineur("2009-01-01", "2027-01-01")).toBe(false);
  expect(estMineur("2008-02-29", "2026-02-28")).toBe(true);
  expect(estMineur("2008-02-29", "2026-03-01")).toBe(false);
});

test("ce qui manque pour enregistrer une fiche", () => {
  expect(manquesDeLaFiche(fiche(), "2027-01-01", "")).toEqual([]);
  expect(manquesDeLaFiche({ ...FICHE_VIDE }, "2027-01-01", "")).toEqual(["le nom", "le prénom", "la catégorie", "la déclaration"]);
  expect(manquesDeLaFiche(fiche({ type: "groupe", prenom: "" }), "2027-01-01", "")).toEqual([]);
  expect(manquesDeLaFiche(fiche({ dateNaissance: "2027-01-02" }), "2027-01-01", "")).toEqual(["une date de naissance passée"]);
});

test("nom affiché, initiales et civilité", () => {
  const m = { nom: "exemple", postnom: "Kilo", prenom: "Nadine" };
  expect(nomComplet(m)).toBe("EXEMPLE Kilo Nadine");
  expect(initiales(m)).toBe("EK");
  expect(civilite({ sexe: "Féminin", type: "personne" })).toBe("Mme ");
  expect(civilite({ sexe: "Masculin", type: "personne" })).toBe("M. ");
  expect(civilite({ sexe: "", type: "groupe" })).toBe("");
});

test("une suspension arrête les cotisations, un retour les reprend", () => {
  const s = changerStatut({ statut: "actif", sansCotisation: [] }, "suspendu", "2027-03");
  expect(s).toEqual({ statut: "suspendu", sansCotisation: [{ de: "2027-03", a: null }] });
  expect(changerStatut(s, "sorti", "2027-04").sansCotisation).toEqual([{ de: "2027-03", a: null }]);
  expect(changerStatut(s, "actif", "2027-06")).toEqual({ statut: "actif", sansCotisation: [{ de: "2027-03", a: "2027-05" }] });
  expect(changerStatut(s, "actif", "2027-03")).toEqual({ statut: "actif", sansCotisation: [] });
});

test("un nouveau membre paie l'adhésion au tarif de sa catégorie, quoi qu'on saisisse", () => {
  expect(adhesionALInscription(fiche({ adhesionPayee: "1" }), 500)).toBe(500);
  expect(adhesionALInscription(fiche(), 500)).toBe(500);
});

test("un autre montant n'est accepté que pour un membre déjà enregistré avant la mise en service", () => {
  expect(adhesionALInscription(fiche({ ancien: true, adhesionPayee: "3,50" }), 500)).toBe(350);
  expect(manquesDeLaFiche(fiche({ ancien: true, adhesionPayee: "3", dateAdhesion: "2024-05-02" }), "2027-01-01", "2026-12-01")).toEqual([]);
  expect(manquesDeLaFiche(fiche({ ancien: true, adhesionPayee: "", dateAdhesion: "2024-05-02" }), "2027-01-01", "2026-12-01")).toEqual(["le montant d'adhésion déjà payé"]);
  expect(manquesDeLaFiche(fiche({ ancien: true, adhesionPayee: "3", dateAdhesion: "" }), "2027-01-01", "2026-12-01")).toEqual(["la date d'adhésion"]);
  expect(manquesDeLaFiche(fiche({ ancien: true, adhesionPayee: "3", dateAdhesion: "2027-01-02" }), "2027-01-01", "2026-12-01")).toEqual(["une date d'adhésion passée"]);
});

test("un ancien membre a une date d'adhésion antérieure à la mise en service, réglée dans les paramètres", () => {
  const ancien = (dateAdhesion: string, miseEnService: string) => manquesDeLaFiche(fiche({ ancien: true, adhesionPayee: "3", dateAdhesion }), "2027-01-01", miseEnService);
  expect(ancien("2026-11-30", "2026-12-01")).toEqual([]);
  expect(ancien("2026-12-01", "2026-12-01")).toEqual(["une date d'adhésion antérieure au 01/12/2026"]);
  expect(ancien("2024-05-02", "")).toEqual(["la date de mise en service, à régler par l'administrateur technique"]);
  // Un nouveau membre n'en dépend pas.
  expect(manquesDeLaFiche(fiche(), "2027-01-01", "")).toEqual([]);
});

test("une date de mise en service mal saisie compte comme non réglée", () => {
  expect(dateDeMiseEnService({ miseEnService: "2026-12-01" })).toBe("2026-12-01");
  for (const x of ["", "31/12/2026", "2026-13-01", undefined, 5]) expect(dateDeMiseEnService({ miseEnService: x as string })).toBe("");
});
