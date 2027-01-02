import { beforeEach, expect, test, vi } from "vitest";

const ADRESSE = "https://script.google.com/macros/s/essai/exec";
vi.mock("../../src/donnees/firebase", () => ({ db: {}, auth: { currentUser: { uid: "u", getIdToken: async () => "jeton" } } }));
vi.mock("firebase/firestore", () => ({ waitForPendingWrites: async () => {} }));
import { envoyerSignaux as envoyer, signaler, signauxEnAttente } from "../../src/donnees/signaux";

const envoyerSignaux = (uid: string, adresse = ADRESSE) => envoyer(uid, adresse);
const envoi = vi.fn();
const repondre = (etat: string) => envoi.mockResolvedValue({ ok: true, json: async () => ({ etat }) });
const connexion = (enLigne: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(enLigne);

beforeEach(() => {
  localStorage.clear();
  envoi.mockReset();
  vi.stubGlobal("fetch", envoi);
  connexion(true);
});

test("un signal part avec le jeton, puis quitte la file", async () => {
  repondre("envoye");
  signaler("u", "depense", "d1");
  signaler("u", "depense", "d1");
  await envoyerSignaux("u");
  expect(envoi).toHaveBeenCalledTimes(1);
  const [adresse, o] = envoi.mock.calls[0]!;
  expect(adresse).toBe(ADRESSE);
  // Un autre type de contenu demanderait une autorisation que le relais ne sait pas donner.
  expect(o.headers["Content-Type"]).toMatch(/^text\/plain/);
  expect(JSON.parse(o.body)).toEqual({ jeton: "jeton", type: "depense", id: "d1" });
  expect(signauxEnAttente("u")).toEqual([]);
});

test("hors ligne, relais en panne ou quota atteint : le signal attend", async () => {
  signaler("u", "depense", "d1");
  connexion(false);
  await envoyerSignaux("u");
  expect(envoi).not.toHaveBeenCalled();
  connexion(true);
  envoi.mockRejectedValue(new Error("réseau"));
  await envoyerSignaux("u");
  repondre("plus_tard");
  await envoyerSignaux("u");
  expect(signauxEnAttente("u")).toHaveLength(1);
  repondre("introuvable");
  await envoyerSignaux("u");
  expect(signauxEnAttente("u")).toEqual([]);
});

test("construite sans relais, l'application n'envoie rien et la file ne grossit pas", async () => {
  signaler("u", "message", "c1");
  await envoyer("u");
  expect(envoi).not.toHaveBeenCalled();
  expect(signauxEnAttente("u")).toEqual([]);
});

test("le jeton ne part que vers Google Apps Script, et pour la personne connectée", async () => {
  signaler("u", "message", "c1");
  await envoyerSignaux("u", "https://script.google.com.exemple.org/exec");
  signaler("autre", "message", "c1");
  await envoyerSignaux("autre");
  expect(envoi).not.toHaveBeenCalled();
});

test("un signal ajouté pendant un envoi n'est pas perdu", async () => {
  envoi.mockImplementation(async () => {
    if (envoi.mock.calls.length === 1) signaler("u", "carte", "c9");
    return { ok: true, json: async () => ({ etat: "envoye" }) };
  });
  signaler("u", "depense", "d1");
  await Promise.all([envoyerSignaux("u"), envoyerSignaux("u")]);
  await envoyerSignaux("u");
  expect(envoi.mock.calls.map(([, o]) => JSON.parse(o.body).id)).toEqual(["d1", "c9"]);
});
