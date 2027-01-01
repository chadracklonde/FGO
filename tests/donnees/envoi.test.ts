import { beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ garder: () => {}, commit: vi.fn(() => new Promise<void>(() => {})), surServeur: false }));
vi.mock("../../src/donnees/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: () => ({}), doc: () => ({ id: "j1" }), serverTimestamp: () => 0, waitForPendingWrites: async () => {},
  writeBatch: () => ({ set: () => {}, commit: faux.commit }),
  getDocFromCache: () => new Promise<void>((f) => { faux.garder = f; }),
  getDocFromServer: async () => ({ exists: () => faux.surServeur }),
}));
import { envoyerLot, verifierEnvois } from "../../src/donnees/envoi";
import { lireSaisies } from "../../src/donnees/rejets";

const fermer = () => { const e = new Event("beforeunload", { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; };
const envoyer = () => void envoyerLot({ uid: "u1", action: "don enregistré", objet: "dons/d1", resume: "Don" }, () => {});
beforeEach(async () => { faux.garder(); await new Promise((f) => setTimeout(f)); localStorage.clear(); faux.surServeur = false; });

test("la page demande confirmation avant de se fermer, tant que l'appareil n'a pas gardé la saisie", async () => {
  expect(fermer()).toBe(false);
  envoyer();
  expect(fermer()).toBe(true);
  faux.garder();
  await vi.waitFor(() => expect(fermer()).toBe(false));
});

test("après un rechargement : interrompue, refusée ou arrivée, chaque saisie le dit", async () => {
  envoyer();
  await verifierEnvois("u1");
  expect(lireSaisies("u1")).toMatchObject([{ etat: "refusee", motif: expect.stringContaining("La page s'est fermée") }]);
  faux.garder();
  localStorage.clear();
  envoyer();
  faux.garder();
  await vi.waitFor(() => expect(lireSaisies("u1")[0]!.gardee).toBe(true));
  await verifierEnvois("u1");
  expect(lireSaisies("u1")[0]!.motif).toContain("règles d'accès");
  localStorage.clear();
  envoyer();
  faux.surServeur = true;
  await verifierEnvois("u1");
  expect(lireSaisies("u1")).toEqual([]);
});
