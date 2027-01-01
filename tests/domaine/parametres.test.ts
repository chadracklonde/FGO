import { expect, test } from "vitest";
import { ASSOCIATION_DE_DEPART, lireAssociation } from "../../src/domaine/association";
import { historiquePublic } from "../../src/domaine/carte";
import { changerTarif, tarifDuMois, CATEGORIES_DE_DEPART } from "../../src/domaine/tarifs";
import { titreDuSignataire } from "../../src/domaine/association";

const c = CATEGORIES_DE_DEPART[1]!;

test("un nouveau montant vaut à partir de son mois et ne change pas les mois d'avant", () => {
  const r = changerTarif(c, { depuis: "2027-02", adhesionCents: 600, cotisationCents: 700 }, { moisCourant: "2027-01", utilisee: true });
  expect(tarifDuMois(r.tarifs, "2027-01").cotisationCents).toBe(500);
  expect(tarifDuMois(r.tarifs, "2027-02")).toMatchObject({ adhesionCents: 600, cotisationCents: 700 });
});

test("le tarif d'un même mois est remplacé, un tarif identique n'ajoute rien", () => {
  const regle = { moisCourant: "2027-01", utilisee: true };
  const a = changerTarif(c, { depuis: "2027-02", adhesionCents: 600, cotisationCents: 700 }, regle);
  expect(changerTarif(a, { depuis: "2027-02", adhesionCents: 800, cotisationCents: 700 }, regle).tarifs).toHaveLength(2);
  expect(changerTarif(c, { depuis: "2027-02", adhesionCents: 500, cotisationCents: 500 }, regle).tarifs).toEqual(c.tarifs);
});

test("un mois passé est refusé si la catégorie a des fiches", () => {
  const t = { depuis: "2026-12", adhesionCents: 600, cotisationCents: 600 };
  expect(() => changerTarif(c, t, { moisCourant: "2027-01", utilisee: true })).toThrow("mois passé");
  expect(changerTarif(c, t, { moisCourant: "2027-01", utilisee: false }).tarifs).toHaveLength(2);
});

test("des paramètres enregistrés avant l'ajout d'une option gardent sa valeur de départ", () => {
  const a = lireAssociation({ nom: "X", publique: { nom: false } });
  expect(a.publique).toEqual({ ...ASSOCIATION_DE_DEPART.publique, nom: false });
  expect(a.seuilResteCdf).toBe(500);
});

test("l'historique public montre l'état des mois de l'année, sans montant", () => {
  const mois = [
    { mois: "2026-12", duCents: 500, payeCents: 500, etat: "paye" as const },
    { mois: "2027-01", duCents: 500, payeCents: 200, etat: "partiel" as const },
    { mois: "2027-02", duCents: 500, payeCents: 0, etat: "du" as const },
  ];
  expect(historiquePublic({ mois }, "2027-02")).toEqual([{ mois: "2027-01", etat: "partiel" }, { mois: "2027-02", etat: "du" }]);
});

test("le titre imprimé au-dessus de la signature suit le signataire", () => {
  expect(titreDuSignataire(undefined)).toBe("Le Directeur Exécutif");
  expect(titreDuSignataire("Directeur exécutif")).toBe("Le Directeur Exécutif");
  expect(titreDuSignataire("Secrétaire général a.i.")).toBe("Secrétaire général a.i.");
  expect(titreDuSignataire("Directeur exécutif a.i.")).toBe("Directeur exécutif a.i.");
});
