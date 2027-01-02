import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ signOut: vi.fn(), terminate: vi.fn(), clearIndexedDbPersistence: vi.fn(), recharger: vi.fn(), aller: vi.fn() }));
vi.mock("firebase/auth", () => faux);
vi.mock("firebase/firestore", () => faux);
vi.mock("../../src/donnees/firebase", () => ({ auth: {}, db: {} }));
vi.mock("../../src/donnees/envoi", () => ({}));
vi.mock("../../src/composants/Route", () => faux);
import { reprendreLEffacement, seDeconnecter } from "../../src/donnees/compte";
import { ajouterSaisie, lireSaisies, retirerSaisie } from "../../src/donnees/rejets";

afterEach(() => localStorage.clear());
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset().mockResolvedValue(undefined)); vi.stubGlobal("location", { assign: faux.recharger }); });

test("la copie locale des dossiers sensibles s'efface à la déconnexion", async () => {
  await seDeconnecter("u1");
  expect(faux.clearIndexedDbPersistence).toHaveBeenCalledTimes(1);
  expect(faux.recharger).toHaveBeenCalledWith("/");
});

test("les autres profils gardent leur copie, et leurs saisies en attente", async () => {
  await seDeconnecter();
  expect(faux.terminate).not.toHaveBeenCalled();
  expect(faux.aller).toHaveBeenCalledWith("/");
});

test("un autre onglet ouvert n'empêche pas la déconnexion", async () => {
  faux.clearIndexedDbPersistence.mockRejectedValue(new Error("autre onglet"));
  await seDeconnecter("u1");
  expect(faux.signOut).toHaveBeenCalled();
  expect(faux.recharger).toHaveBeenCalled();
  // L'effacement manqué reprend au démarrage suivant.
  faux.clearIndexedDbPersistence.mockReset();
  await reprendreLEffacement();
  expect(faux.clearIndexedDbPersistence).toHaveBeenCalledTimes(1);
  await reprendreLEffacement();
  expect(faux.clearIndexedDbPersistence).toHaveBeenCalledTimes(1);
});

test("les saisies en attente d'un autre compte ne sont jamais effacées", async () => {
  ajouterSaisie({ id: "j1", uid: "autre", resume: "Versement", donnees: null });
  ajouterSaisie({ id: "j2", uid: "u1", resume: "Aide", donnees: null });
  await seDeconnecter("u1");
  expect(faux.clearIndexedDbPersistence).not.toHaveBeenCalled();
  expect(lireSaisies("u1")).toEqual([]);
  expect(lireSaisies("autre")).toHaveLength(1);
  retirerSaisie("j1");
  await reprendreLEffacement();
  expect(faux.clearIndexedDbPersistence).toHaveBeenCalledTimes(1);
});
