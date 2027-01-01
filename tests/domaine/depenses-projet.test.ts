import { expect, test } from "vitest";
import { depensesDuProjet, pageDesDepenses, tableurDesDepenses } from "../../src/domaine/depenses-projet";
import { pageDuRapport } from "../../src/domaine/rapports";
import type { Depense } from "../../src/domaine/depenses";
import type { Ecriture } from "../../src/domaine/livre";

const e = (o: Partial<Ecriture>): Ecriture => ({ id: "e1", type: "depense", rubrique: "fournitures", date: "2026-12-01", annee: 2026, montant: 12000, devise: "USD", taux: 2800, cents: 12000, compte: "caisse_usd", libelle: "Minerval", saisiPar: "c", projetId: "p", depenseId: o.id ?? "e1", ...o });
const d = (o: Partial<Depense>) => ({ id: "e1", rubrique: "fournitures", beneficiaire: "École d'essai", ...o }) as Depense;
const ecritures = [e({}), e({ id: "e2", date: "2026-10-05", devise: "CDF", montant: 280000, cents: 10000, compte: "banque_cdf", libelle: "Transport" }), e({ id: "e3", date: "2026-11-01", libelle: "Aide : vivres" }), e({ id: "e4", projetId: "autre" })];
const depenses = [d({}), d({ id: "e2", rubrique: "avance" }), d({ id: "e3", aide: true, beneficiaire: "NOM Réel" })];

test("les dépenses du projet, de la plus ancienne à la plus récente, avec compte, justificatif et total", () => {
  const r = depensesDuProjet("p", ecritures, depenses);
  expect(r.lignes.map((l) => l.libelle)).toEqual(["Transport", "Aide : vivres", "Minerval"]);
  expect(r.cents).toBe(34000);
  expect(r.lignes[2]).toEqual({ date: "2026-12-01", libelle: "Minerval", beneficiaire: "École d'essai", montant: 12000, devise: "USD", taux: 2800, cents: 12000, compte: "Caisse, dollars", justificatif: true });
  // Une avance n'a pas de pièce ; une aide ne nomme personne.
  expect(r.lignes[0]).toMatchObject({ justificatif: false, beneficiaire: "Agent" });
  expect(r.lignes[1]!.beneficiaire).toBe("Bénéficiaire suivi");
});

test("la période garde ses deux bornes ; une borne vide ne limite rien", () => {
  expect(depensesDuProjet("p", ecritures, depenses, { de: "2026-10-05", a: "2026-11-01" }).lignes).toHaveLength(2);
  expect(depensesDuProjet("p", ecritures, depenses, { de: "2026-11-02", a: "" })).toMatchObject({ cents: 12000 });
  expect(depensesDuProjet("p", ecritures, [], { de: "", a: "" }).lignes[0]).toMatchObject({ beneficiaire: "", justificatif: false });
});

test("le tableur porte les colonnes demandées et finit par le total", () => {
  const lignes = tableurDesDepenses(depensesDuProjet("p", ecritures, depenses, { de: "", a: "2026-10-31" })).replace("\uFEFF", "").split("\r\n");
  expect(lignes).toEqual(["Date;Libellé;Bénéficiaire;Montant;Devise;Taux;Équivalent (USD);Compte;Justificatif", "05/10/2026;Transport;Agent;280000;CDF;2800;100;Banque, francs;Non", "Total;;;;;;100;;"]);
});

test("le rapport téléchargé joint la liste, échappée, avec son total", () => {
  const liste = depensesDuProjet("p", [e({ libelle: "<b>Essai</b>" })], depenses);
  expect(pageDesDepenses(liste)).toContain("&lt;b&gt;Essai");
  const page = { titre: "R", periode: "2026", auteur: "A", date: "2026-12-31", chiffres: {}, texte: "x" };
  expect(pageDuRapport({ ...page, depenses: liste })).toMatch(/Dépenses de la période[\s\S]*120,00 \$/);
  expect(pageDuRapport(page)).not.toContain("Dépenses de la période");
  expect(pageDuRapport({ ...page, depenses: { lignes: [], cents: 0 } })).toContain("Aucune dépense payée pendant la période.");
});
