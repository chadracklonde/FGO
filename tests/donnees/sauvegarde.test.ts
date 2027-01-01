import { expect, test, vi } from "vitest";

const base: Record<string, Record<string, object>> = { sujets: { s1: { titre: "Réunion" }, s2: { titre: "Vide" } }, "sujets/s1/reponses": { r1: { texte: "Présent" } }, depenses: { d1: { montant: 5 } } };
vi.mock("../../src/donnees/firebase", () => ({ db: {} }));
vi.mock("../../src/donnees/envoi", () => ({ ecrireEnLigne: vi.fn(), exigerConnexion: () => {}, nouvelId: () => "x" }));
vi.mock("firebase/firestore", () => ({
  collection: (_: unknown, nom: string) => nom, documentId: () => "", orderBy: () => null, limit: () => null, startAfter: () => null, doc: () => null, serverTimestamp: () => 0, onSnapshot: () => () => {}, Timestamp: class {},
  query: (nom: string) => nom,
  getDocsFromServer: async (nom: string) => { const docs = Object.entries(base[nom] ?? {}).map(([id, d]) => ({ id, data: () => d })); return { docs, size: docs.length }; },
}));
import { sauvegarder } from "../../src/donnees/administration";

test("le fichier garde les finances, les sujets du forum et leurs réponses", async () => {
  const { contenu } = await sauvegarder({ uid: "u", nom: "x", email: "", role: "superadmin", actif: true, remplacantJusquau: null }, () => {});
  const { donnees } = JSON.parse(contenu.join(""));
  expect(donnees.depenses).toEqual({ d1: { montant: 5 } });
  expect(donnees["sujets/s1/reponses"]).toEqual({ r1: { texte: "Présent" } });
  expect(donnees["sujets/s2/reponses"]).toEqual({});
});
