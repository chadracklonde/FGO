import { beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ onSnapshot: vi.fn(), getDoc: vi.fn(), arret: vi.fn() }));
vi.mock("firebase/firestore", () => ({ doc: (_db: unknown, ...c: string[]) => c.join("/"), deleteField: vi.fn(), getDoc: faux.getDoc, onSnapshot: faux.onSnapshot }));
vi.mock("../../src/donnees/firebase", () => ({ db: {} }));
vi.mock("../../src/donnees/appareil", () => ({}));
vi.mock("../../src/donnees/envoi", () => ({}));

import { suivrePhoto, type LecturePhoto } from "../../src/donnees/membres";

const lectures: LecturePhoto[] = [];
let arriver: (s: unknown) => void, echouer: () => void;
beforeEach(() => {
  lectures.length = 0;
  faux.onSnapshot.mockImplementation((_ref, _options, suite, erreur) => { arriver = suite; echouer = erreur; return faux.arret; });
});
const document = (image: string | null, fromCache: boolean) => ({ exists: () => image !== null, data: () => ({ image }), metadata: { fromCache } });

test("la photo déjà sur l'appareil s'affiche sans attendre le serveur", () => {
  expect(suivrePhoto("m1", (l) => lectures.push(l))).toBe(faux.arret);
  expect(faux.onSnapshot.mock.calls[0]!.slice(0, 2)).toEqual(["photos/m1", { includeMetadataChanges: true }]);
  arriver(document("A", true));
  expect(lectures).toEqual([{ photo: "A", absente: false }]);
});

test("une photo absente de l'appareil arrive dès que le serveur répond", () => {
  suivrePhoto("m1", (l) => lectures.push(l));
  arriver(document(null, true));
  arriver(document("A", false));
  expect(lectures).toEqual([{ photo: undefined, absente: true }, { photo: "A", absente: false }]);
});

test("seul le serveur dit qu'un membre n'a pas de photo ; un refus laisse la photo inconnue", () => {
  suivrePhoto("m1", (l) => lectures.push(l));
  arriver(document(null, false));
  echouer();
  expect(lectures).toEqual([{ photo: null, absente: false }, { photo: undefined, absente: true }]);
});
