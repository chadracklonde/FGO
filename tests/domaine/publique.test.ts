import { expect, test } from "vitest";
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import type { Membre } from "../../src/domaine/membre";
import { detailDeVersement } from "../../src/domaine/publique";
import { preparerVersements } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const fiche = (o: object = {}) => ({ id: "m1", ...ficheTest(o) }) as unknown as Membre;
const versements = preparerVersements({ nature: "adhesion", montant: 800, devise: "USD", taux: 2800, tauxConfirme: true, date: "2027-02-01", caisse: "mobile", recu: "electronique", numeroCarnet: null }, "m1", 500, 0, { recuId: "r", numero: "A-000001", encaissePar: "u", encaisseParNom: "Démo", codePublic: "" });
const detail = (m: Membre, jour = "2027-02-01") => detailDeVersement(m, "Catégorie", versements, { parts: [], resteCents: 0 }, ASSOCIATION_DE_DEPART, jour);

test("le détail porte les deux parts et ne recopie ni téléphone, ni adresse, ni date de naissance", () => {
  const d = detail(fiche({ telephone: "+243 900 000 000" }));
  expect(d).toMatchObject({ objet: "adhesion", cents: 500, surplusCents: 300, caisse: "mobile", nom: "ESSAI", initiales: false });
  expect(JSON.stringify(d)).not.toMatch(/900 000|Exemple|1994/);
});

test("la protection cesse le jour des 18 ans ; un groupe garde son nom", () => {
  expect(detail(fiche({ dateNaissance: "2009-02-02" })).nom).toBe("E");
  expect(detail(fiche({ dateNaissance: "2009-02-01" })).nom).toBe("ESSAI");
  expect(detail(fiche({ type: "groupe", dateNaissance: null })).nom).toBe("ESSAI");
});

test("la catégorie en cours, pas celle prévue pour plus tard", () => {
  const categories = [{ categorieId: "a", depuis: "2026-01" }, { categorieId: "b", depuis: "2027-01" }, { categorieId: "a", depuis: "2027-06" }];
  expect(detail(fiche({ categories })).rang).toBe(1);
  expect(detail(fiche({ categories }), "2027-06-10").rang).toBe(2);
  // Membre inscrit en avance : sa première catégorie compte déjà.
  expect(detail(fiche({ categories: [{ categorieId: "a", depuis: "2027-06" }, { categorieId: "b", depuis: "2027-09" }] })).rang).toBe(0);
});
