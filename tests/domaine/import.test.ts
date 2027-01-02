import { expect, test } from "vitest";
import { classer, lireCsv, lireTableau, memePersonne } from "../../src/domaine/import";
import { CATEGORIES_DE_DEPART } from "../../src/domaine/tarifs";

const lire = (csv: string) => lireTableau(lireCsv(csv));
const contexte = { categories: CATEGORIES_DE_DEPART, miseEnService: "2026-12-01", membres: [{ nom: "Exemple", postnom: "Chance", prenom: "Aline", numero: "A-000021", annee: 2025 }] };
const etat = (csv: string, choix = {}) => classer(lire(csv), { 1: choix }, contexte)[0]!;

test("lit les lignes correctes et signale les autres", () => {
  const [a, b] = lire("Membre Test;10 USD;03/07/2026\nX;abc;03/07/2026");
  expect(a).toMatchObject({ ligne: 1, nom: "Membre Test", montantCents: 1000, dateAdhesion: "2026-07-03" });
  expect(b).toMatchObject({ ligne: 2, montantCents: null, montantLu: "abc" });
  expect(classer([b!], {}, contexte)[0]!.etat).toBe("montant illisible");
});

test("accepte les variantes de saisie et garde le numéro des lignes", () => {
  const r = lire("\uFEFFA;5$;1/7/2026\r\n\r\nB;2,50 usd;03/07/2026\r\nC;5;31/02/2026\r\n;5;03/07/2026\r\nD;5000 CDF;03/07/2026");
  expect(r.slice(0, 2).map((l) => [l.nom, l.montantCents, l.dateAdhesion])).toEqual([["A", 500, "2026-07-01"], ["B", 250, "2026-07-03"]]);
  expect(r.map((l) => l.ligne)).toEqual([1, 3, 4, 5, 6]);
  expect(r[2]!.dateAdhesion).toBeNull();
  expect(classer(r, {}, contexte).map((x) => x.pret)).toEqual([true, false, false, false, false]);
});

test("lit les virgules entre guillemets, les tabulations et les cellules d'un tableur", () => {
  expect(lire('"ESSAI, Lina","2,50",12/05/2025')[0]).toMatchObject({ nom: "ESSAI, Lina", montantCents: 250 });
  expect(lire("ESSAI Lina\t5\t2025-05-12")[0]).toMatchObject({ montantCents: 500, dateAdhesion: "2025-05-12" });
  expect(lireTableau([["ESSAI Lina", 7.5, new Date("2025-05-12T00:00:00Z")]])[0]).toMatchObject({ montantCents: 750, dateAdhesion: "2025-05-12" });
});

test("un en-tête indique l'ordre des colonnes", () => {
  expect(lire("N°;Date d'adhésion;Noms;Montant payé\n1;12/05/2025;ESSAI Lina;5")).toEqual([{ ligne: 2, nom: "ESSAI Lina", montantLu: "5", montantCents: 500, dateLue: "12/05/2025", dateAdhesion: "2025-05-12" }]);
});

test("la catégorie vient du montant, sinon elle est à choisir", () => {
  expect(etat("ESSAI Lina;5;12/05/2025")).toMatchObject({ etat: "prête", pret: true, categorieId: "physique" });
  expect(etat("ESSAI Lina;3;12/05/2025")).toMatchObject({ etat: "catégorie à choisir", pret: false, choisirCategorie: true });
  expect(etat("ESSAI Lina;3;12/05/2025", { categorieId: "simple" })).toMatchObject({ pret: true, categorieId: "simple", montantCents: 300 });
});

test("une adhésion postérieure à la mise en service est refusée, une date absente se saisit", () => {
  expect(etat("ESSAI Lina;5;01/12/2026")).toMatchObject({ etat: "refusée", pret: false });
  expect(etat("ESSAI Lina;5;30/11/2026").pret).toBe(true);
  expect(etat("ESSAI Lina;5;")).toMatchObject({ etat: "date manquante", choisirDate: true });
  expect(etat("ESSAI Lina;5;", { date: "2026-12-05" })).toMatchObject({ etat: "date après la mise en service", choisirDate: true, pret: false });
  expect(etat("ESSAI Lina;5;", { date: "2025-12-05" }).pret).toBe(true);
});

test("une personne déjà présente, ou deux fois dans la liste, est ignorée", () => {
  expect(memePersonne("EXEMPLE Chance Aline", "Aline  exémple chance")).toBe(true);
  expect(etat("Aline Chance Exemple;1;12/05/2025").etat).toBe("doublon, ignorée");
  expect(classer(lire("ESSAI Lina;5;12/05/2025\nLina Essai;5;12/05/2025"), {}, contexte).map((x) => x.pret)).toEqual([true, false]);
});

test("nom, post-nom et prénom en colonnes séparées forment un seul nom ; la date de naissance n'est pas la date d'adhésion", () => {
  const [l] = lire("Nom;Post-nom;Prénom;Date de naissance;Date d'adhésion;Montant\nESSAI;Mbo;Lina;01/02/1990;12/05/2025;5");
  expect(l).toMatchObject({ nom: "ESSAI Mbo Lina", dateAdhesion: "2025-05-12", montantCents: 500 });
  expect(lire("Nom et prénom;Montant;Date\nESSAI Lina;5;12/05/2025")[0]!.nom).toBe("ESSAI Lina");
});
