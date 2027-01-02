import { expect, test } from "vitest";
import { porteeDe } from "../../src/domaine/assistance";
import { COLLECTIONS_DU_LOT_2, COLLECTIONS_SAUVEGARDEES, decrireAvant, dernierNumero, nomDAppareil, sauvegardeEnRetard, typeDAction } from "../../src/domaine/administration";

test("le type d'une action vient de son objet et de son nom", () => {
  expect(typeDAction({ action: "annulation demandée", objet: "versements/r1" })).toBe("Versements");
  expect(typeDAction({ action: "fiche modifiée", objet: "membres/m1" })).toBe("Fiches");
  expect(typeDAction({ action: "carte validée", objet: "membres/m1" })).toBe("Cartes");
  for (const objet of ["parametres/association", "categories/x", "utilisateurs/u", "appareils/A", "signatures/sceau", "sauvegardes/s"]) expect(typeDAction({ action: "x", objet })).toBe("Paramètres");
});

test("les anciennes valeurs se lisent en français, sans détailler les listes", () => {
  expect(decrireAvant({ telephone: "+243 000", nom: "", categories: [{ a: 1 }] })).toBe("téléphone, ancienne valeur : +243 000 ; nom, ancienne valeur : vide ; catégories");
  expect(decrireAvant({ dateNaissance: "2000-02-01", actif: true, role: "comptable" })).toBe("date de naissance, ancienne valeur : 01/02/2000 ; compte actif, ancienne valeur : oui ; rôle, ancienne valeur : Comptable");
  expect(decrireAvant({ adhesionCents: 500, situations: ["Autre", "Orphelin"] })).toBe("montant d'adhésion, ancienne valeur : 5,00 $ ; situations, ancienne valeur : Autre, Orphelin");
  expect(decrireAvant({ situations: [], exemptions: [{ de: "2027-01", a: null }] })).toBe("situations, ancienne valeur : vide ; exemption, ancienne valeur : janvier 2027 sans date de fin");
  expect(decrireAvant(undefined)).toBe("");
});

test("le dernier numéro d'une série ne confond pas A et AA", () => {
  expect(dernierNumero(["A-000002", "AA-000009", "A-000010"], "A")).toBe("A-000010");
  expect(dernierNumero(["A-999999", "A-1000000"], "A")).toBe("A-1000000");
  expect(dernierNumero([], "A")).toBeNull();
});

test("l'appareil est nommé d'après son navigateur", () => {
  expect(nomDAppareil("Mozilla/5.0 (Linux; Android 14; X) Chrome/130 Mobile Safari/537")).toBe("Téléphone Android");
  expect(nomDAppareil("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iPhone");
  expect(nomDAppareil("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Ordinateur Windows");
  expect(nomDAppareil("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)")).toBe("Ordinateur Mac");
  expect(nomDAppareil("autre")).toBe("Navigateur");
});

test("la sauvegarde est en retard après un mois", () => {
  expect(sauvegardeEnRetard(null, "2027-01-01")).toBe(true);
  expect(sauvegardeEnRetard("2026-12-02", "2027-01-01")).toBe(false);
  expect(sauvegardeEnRetard("2026-11-30", "2027-01-01")).toBe(true);
});

test("les actions du deuxième lot se classent à part", () => {
  for (const objet of ["depenses/d", "ecritures/e", "mouvements/m", "comptes/caisse_usd", "rubriques", "exercices/2026", "budgets/2027", "comptages/c"]) expect(typeDAction({ action: "x", objet })).toBe("Finances");
  for (const objet of ["agents/a", "paies/2027-01_1", "avances/v", "conges/c"]) expect(typeDAction({ action: "x", objet })).toBe("Agents");
  expect(typeDAction({ action: "carte de service validée", objet: "cartes_service/c" })).toBe("Cartes");
});

test("dons, inventaire et messages ont leur type au journal et leur portée", () => {
  const objets = ["dons/d", "donateurs/x", "biens/b", "sorties/b_1", "inventaires/2027", "envois/e"];
  expect(objets.map((objet) => typeDAction({ action: "x", objet }))).toEqual(["Dons", "Dons", "Inventaire", "Inventaire", "Inventaire", "Communication"]);
  expect(objets.map(porteeDe)).toEqual(["finances", "finances", "inventaire", "inventaire", "inventaire", "admin"]);
  expect(COLLECTIONS_SAUVEGARDEES).toEqual(expect.arrayContaining(["dons", "donateurs", "pieces_dons", "achats", "biens", "sorties", "avis_sorties", "decisions_sorties", "inventaires", "pointages", "envois"]));
});

test("la sauvegarde contient les deux lots", () => {
  expect(COLLECTIONS_SAUVEGARDEES).toEqual(expect.arrayContaining([...COLLECTIONS_DU_LOT_2, "membres", "journal"]));
  expect(new Set(COLLECTIONS_SAUVEGARDEES).size).toBe(COLLECTIONS_SAUVEGARDEES.length);
});

test("le journal n'affiche ni code technique ni date à l'envers", () => {
  expect(decrireAvant({ etat: "en_cours", budget: [], debut: "2027-01-02" })).toBe("état, ancienne valeur : en cours ; budget ; début, ancienne valeur : 02/01/2027");
  expect(decrireAvant({ unAutre_champ: 3 })).toBe("un autre champ, ancienne valeur : 3");
});
