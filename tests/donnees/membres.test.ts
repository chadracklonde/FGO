import { beforeEach, expect, test, vi } from "vitest";
import type { Membre } from "../../src/domaine/membre";
import { ficheTest } from "../regles/fiche";

const { ecritures } = vi.hoisted(() => ({ ecritures: [] as { chemin: string; champs: Record<string, unknown> }[] }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...chemin: string[]) => chemin.join("/"),
  deleteField: () => "RETIRE",
  getDoc: vi.fn(),
}));
vi.mock("../../src/donnees/firebase", () => ({ db: {} }));
vi.mock("../../src/donnees/appareil", () => ({ prochainNumero: () => "A-000001" }));
vi.mock("../../src/donnees/envoi", () => ({
  nouvelId: () => "id",
  exigerConnexion: vi.fn(),
  envoyerLot: (_trace: unknown, remplir: (lot: unknown) => void) => {
    const noter = (chemin: string, champs: Record<string, unknown>) => ecritures.push({ chemin, champs });
    remplir({ update: noter, set: noter });
    return Promise.resolve();
  },
}));

import { FICHE_VIDE, type SaisieFiche } from "../../src/domaine/membre";
import { CATEGORIES_DE_DEPART } from "../../src/domaine/tarifs";
import { creerMembre, importerMembres, modifierMembre } from "../../src/donnees/membres";

const membre = (o: Partial<Membre> = {}): Membre => ({ ...(ficheTest() as unknown as Membre), id: "m1", ...o });
const carte = () => Object.assign({}, ...ecritures.filter((e) => e.chemin === "cartes/code1").map((e) => e.champs));
const enfant = `${new Date().getFullYear() - 5}-03-02`;
beforeEach(() => { ecritures.length = 0; });

test("corriger la date de naissance en celle d'un mineur retire photo, historique et reste de la copie publique", () => {
  modifierMembre("u1", membre(), { dateNaissance: enfant }, "code1");
  expect(carte()).toEqual({ photo: "RETIRE", historique: "RETIRE", resteCents: "RETIRE", resteAu: "RETIRE" });
});

test("effacer la date de naissance protège la personne comme un mineur", () => {
  modifierMembre("u1", membre(), { dateNaissance: null }, "code1");
  expect(Object.keys(carte())).toEqual(["photo", "historique", "resteCents", "resteAu"]);
});

test("une autre modification ne touche pas la copie publique, une suspension la rend non valable", () => {
  modifierMembre("u1", membre(), { telephone: "1" }, "code1");
  expect(carte()).toEqual({});
  modifierMembre("u1", membre(), { statut: "suspendu" }, "code1");
  expect(carte()).toEqual({ active: false });
});

test("un nom corrigé l'est aussi sur la copie publique, sauf si le nom y est masqué", () => {
  modifierMembre("u1", membre(), { nom: "MODÈLE" }, "code1", true);
  expect(carte()).toEqual({ nom: "MODÈLE Kilo Nadine" });
  ecritures.length = 0;
  modifierMembre("u1", membre(), { nom: "MODÈLE" }, "code1", false);
  expect(carte()).toEqual({});
});

test("sans carte, seule la fiche est modifiée", () => {
  modifierMembre("u1", membre(), { dateNaissance: enfant }, null);
  expect(ecritures.map((e) => e.chemin)).toEqual(["membres/m1"]);
});

const physique = CATEGORIES_DE_DEPART.find((c) => c.id === "physique")!;
const saisie = (o: Partial<SaisieFiche> = {}): SaisieFiche => ({ ...FICHE_VIDE, nom: "Exemple", prenom: "Nadine", categorieId: "physique", declarationLue: true, dateAdhesion: "2027-01-01", ...o });

test("la fiche d'un nouveau membre porte le tarif de sa catégorie, même si un autre montant est glissé dans la saisie", () => {
  creerMembre("u1", saisie({ adhesionPayee: "1" }), physique, null);
  expect(ecritures[0]!.champs).toMatchObject({ adhesionCents: 500, ancien: false, reprises: [] });
  expect(ecritures[0]!.champs).not.toHaveProperty("adhesionPayee");
});

test("un membre d'avant la mise en service garde le montant qu'il a payé, noté sans reçu ni recette", () => {
  creerMembre("u1", saisie({ ancien: true, adhesionPayee: "3", dateAdhesion: "2024-05-02" }), physique, null);
  expect(ecritures.map((e) => e.chemin)).toEqual(["membres/id"]);
  expect(ecritures[0]!.champs).toMatchObject({ adhesionCents: 300, ancien: true, annee: 2024, dateAdhesion: "2024-05-02", reprises: [{ type: "adhesion", cents: 300, date: "2024-05-02" }] });
});

test("l'import crée des fiches d'anciens membres, sans versement ni recette", () => {
  const ligne = { nom: "ESSAI Lina", montantCents: 300, dateAdhesion: "2025-05-12", categorieId: "physique" };
  expect(importerMembres("u1", [ligne], "2026-12-01")).toHaveLength(1);
  expect(ecritures.map((e) => e.chemin)).toEqual(["membres/id"]);
  expect(ecritures[0]!.champs).toMatchObject({ nom: "ESSAI Lina", ancien: true, adhesionCents: 300, premierMoisDu: "2025-06", annee: 2025, reprises: [{ type: "adhesion", cents: 300, date: "2025-05-12" }] });
});

test("l'import refuse tout si une ligne est postérieure à la mise en service, ou si elle n'est pas réglée", () => {
  const ligne = (dateAdhesion: string) => ({ nom: "ESSAI", montantCents: 100, dateAdhesion, categorieId: "simple" });
  expect(() => importerMembres("u1", [ligne("2025-05-12"), ligne("2026-12-01")], "2026-12-01")).toThrow("mise en service");
  expect(() => importerMembres("u1", [ligne("2025-05-12")], "")).toThrow("mise en service");
  expect(ecritures).toEqual([]);
});
