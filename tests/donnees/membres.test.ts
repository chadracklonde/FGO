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
vi.mock("../../src/donnees/appareil", () => ({ prochainNumero: vi.fn() }));
vi.mock("../../src/donnees/envoi", () => ({
  nouvelId: () => "id",
  exigerConnexion: vi.fn(),
  envoyerLot: (_trace: unknown, remplir: (lot: unknown) => void) => {
    remplir({ update: (chemin: string, champs: Record<string, unknown>) => ecritures.push({ chemin, champs }) });
    return Promise.resolve();
  },
}));

import { modifierMembre } from "../../src/donnees/membres";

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

test("sans carte, seule la fiche est modifiée", () => {
  modifierMembre("u1", membre(), { dateNaissance: enfant }, null);
  expect(ecritures.map((e) => e.chemin)).toEqual(["membres/m1"]);
});
