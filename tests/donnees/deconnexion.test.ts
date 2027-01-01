import { beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ signOut: vi.fn(), terminate: vi.fn(), clearIndexedDbPersistence: vi.fn(), recharger: vi.fn(), aller: vi.fn() }));
vi.mock("firebase/auth", () => faux);
vi.mock("firebase/firestore", () => faux);
vi.mock("../../src/donnees/firebase", () => ({ auth: {}, db: {} }));
vi.mock("../../src/donnees/envoi", () => ({}));
vi.mock("../../src/composants/Route", () => faux);
import { seDeconnecter } from "../../src/donnees/compte";

beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); vi.stubGlobal("location", { assign: faux.recharger }); });

test("la copie locale des dossiers sensibles s'efface à la déconnexion", async () => {
  await seDeconnecter(true);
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
  await seDeconnecter(true);
  expect(faux.signOut).toHaveBeenCalled();
  expect(faux.recharger).toHaveBeenCalled();
});
