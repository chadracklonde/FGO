import { beforeEach, expect, test, vi } from "vitest";
import type { Membre } from "../../src/domaine/membre";
import { ficheTest } from "../regles/fiche";

const { ecritures, traces } = vi.hoisted(() => ({ ecritures: [] as { chemin: string; champs: Record<string, unknown> }[], traces: [] as Record<string, unknown>[] }));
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
  envoyerLot: (trace: Record<string, unknown>, remplir: (lot: unknown) => void) => {
    const noter = (chemin: string, champs: Record<string, unknown>) => ecritures.push({ chemin, champs });
    traces.push(trace);
    remplir({ update: noter, set: noter });
    return Promise.resolve();
  },
}));

import { ASSOCIATION_DE_DEPART, type Association } from "../../src/domaine/association";
import { copiePublique } from "../../src/domaine/carte";
import { aujourdhui } from "../../src/domaine/mois";
import { FICHE_VIDE, type SaisieFiche } from "../../src/domaine/membre";
import { CATEGORIES_DE_DEPART } from "../../src/domaine/tarifs";
import { creerMembre, importerMembres, modifierMembre } from "../../src/donnees/membres";

const membre = (o: Partial<Membre> = {}): Membre => ({ ...(ficheTest() as unknown as Membre), id: "m1", ...o });
const carte = () => Object.assign({}, ...ecritures.filter((e) => e.chemin === "cartes/code1").map((e) => e.champs));
const enfant = `${new Date().getFullYear() - 5}-03-02`;
beforeEach(() => { ecritures.length = 0; traces.length = 0; });
const copie = (m: Membre, photo: string | null, publique: Partial<Association["publique"]> = {}) =>
  copiePublique({ membre: m, association: { ...ASSOCIATION_DE_DEPART, publique: { ...ASSOCIATION_DE_DEPART.publique, ...publique } }, categorie: m.categories.at(-1)!.categorieId, dateAdhesion: m.dateAdhesion, historique: [], resteCents: 500, photo, aujourdhui: aujourdhui() });
/** Modifie le membre et sa copie publique, comme l'écran. */
const modifier = (champs: Partial<Membre>, o: { photo?: string; publique?: Partial<Association["publique"]>; m?: Membre } = {}) => {
  const m = o.m ?? membre();
  modifierMembre("u1", m, champs, { photo: o.photo, carte: { code: "code1", avant: copie(m, "ancienne", o.publique), apres: copie({ ...m, ...champs }, o.photo ?? "ancienne", o.publique) } });
};

test("corriger la date de naissance en celle d'un mineur retire photo, historique et reste de la copie publique", () => {
  modifier({ dateNaissance: enfant });
  expect(carte()).toEqual({ photo: "RETIRE", historique: "RETIRE", resteCents: "RETIRE", resteAu: "RETIRE" });
});

test("effacer la date de naissance protège la personne comme un mineur", () => {
  modifier({ dateNaissance: null });
  expect(Object.keys(carte())).toEqual(["photo", "historique", "resteCents", "resteAu"]);
});

test("une autre modification ne touche pas la copie publique, une suspension la rend non valable", () => {
  modifier({ telephone: "1" });
  expect(carte()).toEqual({});
  modifier({ statut: "suspendu" });
  expect(carte()).toEqual({ active: false });
});

test("un nom corrigé l'est aussi sur la copie publique, sauf si le nom y est masqué", () => {
  modifier({ nom: "MODÈLE" });
  expect(carte()).toEqual({ nom: "MODÈLE Kilo Nadine" });
  ecritures.length = 0;
  modifier({ nom: "MODÈLE" }, { publique: { nom: false } });
  expect(carte()).toEqual({});
});

test("photo, catégorie et fin de protection suivent sur la copie publique", () => {
  modifier({ categories: [{ categorieId: "simple", depuis: "2027-01" }] }, { photo: "nouvelle" });
  expect(carte()).toEqual({ photo: "nouvelle", categorie: "simple" });
  expect(ecritures.find((e) => e.chemin === "photos/m1")!.champs).toEqual({ image: "nouvelle" });
  expect(traces[0]).toMatchObject({ action: "fiche modifiée", detail: "photo remplacée" });
  ecritures.length = 0;
  modifier({}, { photo: "nouvelle", publique: { photo: false } });
  expect(ecritures.map((e) => e.chemin)).toEqual(["photos/m1"]);
  ecritures.length = 0;
  modifier({ dateNaissance: "1990-01-02" }, { m: membre({ dateNaissance: null }) });
  expect(carte()).toEqual({ photo: "ancienne", historique: [], resteCents: 500, resteAu: aujourdhui() });
});

test("le journal nomme l'exemption et garde l'ancienne valeur ; sans changement, rien n'est écrit", () => {
  modifierMembre("u1", membre(), { exemptions: [{ de: "2027-01", a: null }] });
  modifierMembre("u1", membre({ exemptions: [{ de: "2027-01", a: null }] }), { exemptions: [] });
  expect(traces.map((t) => [t.action, t.avant])).toEqual([["exemption accordée", { exemptions: [] }], ["exemption retirée", { exemptions: [{ de: "2027-01", a: null }] }]]);
  modifierMembre("u1", membre(), { telephone: "" });
  expect(traces).toHaveLength(2);
});

test("sans carte, seule la fiche est modifiée", () => {
  modifierMembre("u1", membre(), { dateNaissance: enfant });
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
