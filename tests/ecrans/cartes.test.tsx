import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Role } from "../../src/domaine/roles";
import type { Magasin } from "../../src/donnees/magasin";
import { definirAssistance } from "../../src/donnees/assistance";
import { Cartes } from "../../src/ecrans/Cartes";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ lirePhoto: vi.fn(), validerCarte: vi.fn(), remplacerCarte: vi.fn(), noterImpression: vi.fn(), lireImages: vi.fn(), imprimer: vi.fn() }));
vi.mock("../../src/donnees/membres", async () => ({ ...faux, suivrePhoto: (await import("./photo")).suiviDePhoto((id) => faux.lirePhoto(id)) }));
vi.mock("../../src/donnees/cartes", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
const image = "data:image/png;base64,AAAA";
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); faux.lirePhoto.mockResolvedValue(null); faux.lireImages.mockResolvedValue({ signature: image, sceau: image, nom: "Compte Démo", fonction: "Directeur exécutif" }); });
afterEach(() => { cleanup(); definirAssistance("u1", null); });

const carte = { code: "c".repeat(32), membreId: "m1", active: true, delivreeLe: "2026-12-18" };
const ouvrir = (role: Role, o: Partial<Magasin> = {}) =>
  afficher(<Cartes />, role, { membres: [membre({ ancien: true, premierMoisDu: "2026-06" }), membre({ id: "m2", nom: "Démo" })], cartes_membres: [carte], ...o });
const validee = { validations_cartes: [{ code: carte.code, par: "u1", le: 1, absenceDirecteur: false, nom: "Compte Démo", fonction: "Directeur exécutif" }] };
const parSG = { validations_cartes: [{ ...validee.validations_cartes[0]!, par: "u2", absenceDirecteur: true, nom: "Autre Démo", fonction: "Secrétaire général" }] };
const imprimee = () => faux.imprimer.mock.calls[0]![0] as HTMLElement;
const bouton = (nom: string | RegExp) => screen.queryByRole("button", { name: nom });
const cliquer = async (nom: string | RegExp) => userEvent.click(await screen.findByRole("button", { name: nom }));
const images = () => (faux.imprimer.mock.calls[0]![0] as HTMLElement).querySelectorAll(`img[src="${image}"]`).length;

test("les autres rôles n'ont pas accès aux cartes", () => {
  for (const role of ["president", "tresorier", "ca_lecture", "secretaire", "comptable"] as const) {
    ouvrir(role);
    expect(screen.getByText(/Votre rôle ne permet pas/), role).toBeTruthy();
    cleanup();
  }
});

test("le directeur valide ; le super admin, au nom du directeur seulement", async () => {
  ouvrir("directeur");
  await cliquer("Valider la carte");
  expect(faux.validerCarte).toHaveBeenCalledTimes(1);
  expect(faux.validerCarte.mock.calls[0]!.slice(1)).toEqual([carte, "A-000001", "Directeur exécutif"]);
  cleanup();
  ouvrir("superadmin");
  await cliquer("Valider la carte");
  expect(faux.validerCarte).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("alert").textContent).toContain("au nom de qui");
  act(() => definirAssistance("u1", { pour: { uid: "u9", nom: "Directrice Démo", email: "", role: "directeur", actif: true, remplacantJusquau: null }, motif: "Panne" }));
  await cliquer("Valider la carte");
  expect(faux.validerCarte.mock.calls[1]!.slice(1)).toEqual([carte, "A-000001", "Directeur exécutif"]);
  expect(screen.getByText("Carte validée au nom de Directrice Démo.")).toBeTruthy();
});

test("sans validation, l'impression n'a ni signature ni sceau", async () => {
  ouvrir("directeur");
  expect(bouton("Imprimer avec signature et sceau")).toBeNull();
  await cliquer(/Imprimer sans validation/);
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(1));
  expect(images()).toBe(0);
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([false, false]);
});

test("carte validée : signature, nom et titre pour la personne qui a validé, sans image pour une autre", async () => {
  ouvrir("directeur", validee);
  await userEvent.click(screen.getByRole("button", { name: /À imprimer \(1\)/ }));
  await cliquer("Imprimer avec signature et sceau");
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(1));
  expect(images()).toBe(2);
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([true, true]);
  expect(imprimee().textContent).toContain("Le Directeur ExécutifCompte Démo");
  cleanup();
  ouvrir("directeur", parSG);
  await userEvent.click(screen.getByRole("button", { name: /À imprimer \(1\)/ }));
  expect(bouton("Imprimer avec signature et sceau")).toBeNull();
  expect(screen.getByText(/sort pour Autre Démo et pour le super administrateur/)).toBeTruthy();
  faux.imprimer.mockReset();
  await cliquer(/Imprimer sans signature/);
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(1));
  expect(images()).toBe(0);
  expect(imprimee().textContent).toContain("Le Secrétaire GénéralAutre Démo");
});

test("le secrétaire général imprime avec sa signature une carte qu'il a validée", async () => {
  faux.lireImages.mockResolvedValue({ signature: image, sceau: image, nom: "Compte Démo", fonction: "Secrétaire général" });
  const v = { ...parSG.validations_cartes[0]!, par: "u1", nom: "Compte Démo" };
  ouvrir("secretaire_general", { validations_cartes: [v] });
  await userEvent.click(screen.getByRole("button", { name: /À imprimer \(1\)/ }));
  await cliquer("Imprimer avec signature et sceau");
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(1));
  expect(faux.lireImages).toHaveBeenCalledWith(v);
  expect(images()).toBe(2);
  expect(imprimee().textContent).toContain("Le Secrétaire GénéralCompte Démo");
  expect(imprimee().textContent).not.toMatch(/pour le/i);
});

test("plusieurs cartes se valident d'un coup ; une adhésion non soldée n'est pas proposée", async () => {
  const autre = { ...carte, code: "d".repeat(32), membreId: "m3" }, due = { ...carte, code: "e".repeat(32), membreId: "m2" };
  const o = { membres: [membre({ ancien: true }), membre({ id: "m2", nom: "Démo" }), membre({ id: "m3", numero: "A-000003", nom: "Troisième", ancien: true })], cartes_membres: [carte, autre, due] };
  ouvrir("secretaire_general", o);
  expect(screen.getAllByRole("checkbox")).toHaveLength(4);
  await userEvent.click(screen.getByLabelText("Tout cocher (2)"));
  await cliquer("Valider les cartes cochées (2)");
  expect(faux.validerCarte).not.toHaveBeenCalled();
  await userEvent.click(screen.getAllByLabelText("Le Directeur exécutif est absent")[0]!);
  await cliquer("Valider les cartes cochées (2)");
  expect(faux.validerCarte.mock.calls.map((x) => x.slice(1))).toEqual([[carte, "A-000001", "Secrétaire général"], [autre, "A-000003", "Secrétaire général"]]);
  expect(screen.getByText("2 cartes validées par le secrétaire général.")).toBeTruthy();
  cleanup();
  ouvrir("superadmin", o);
  await userEvent.click(screen.getByLabelText("Tout cocher (2)"));
  await cliquer("Valider les cartes cochées (2)");
  expect(faux.validerCarte).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("alert")).toBeTruthy();
});

test("signature absente : rien ne s'imprime et le motif est dit", async () => {
  faux.lireImages.mockResolvedValue({ signature: null, sceau: image });
  ouvrir("directeur", validee);
  await userEvent.click(screen.getByRole("button", { name: /À imprimer \(1\)/ }));
  await cliquer("Imprimer avec signature et sceau");
  expect((await screen.findByRole("alert")).textContent).toContain("signature");
  expect(faux.imprimer).not.toHaveBeenCalled();
});

test("une carte perdue est remplacée après confirmation", async () => {
  ouvrir("directeur", { ...validee, impressions_cartes: [{ code: carte.code, le: 1, signee: true }] });
  await userEvent.click(screen.getByRole("button", { name: /Imprimées \(1\)/ }));
  await cliquer("Déclarer perdue et remplacer");
  expect(faux.remplacerCarte).not.toHaveBeenCalled();
  await cliquer("Désactiver et remplacer");
  await waitFor(() => expect(faux.remplacerCarte).toHaveBeenCalledTimes(1));
});

test("photo absente de l'appareil : ni validation ni impression", async () => {
  faux.lirePhoto.mockRejectedValue(new Error("hors ligne"));
  ouvrir("directeur");
  expect(await screen.findByText(/La photo de ce membre n'est pas sur cet appareil/)).toBeTruthy();
  expect((bouton("Valider la carte") as HTMLButtonElement).disabled).toBe(true);
});

test("adhésion non soldée : pas encore de carte, et une carte déjà préparée ne se valide plus", async () => {
  ouvrir("directeur");
  expect(screen.getByText("DÉMO Kilo Nadine").nextSibling?.textContent).toBe("adhésion : reste 5,00 $");
  cleanup();
  ouvrir("directeur", { membres: [membre()] });
  expect(await screen.findByText(/L'adhésion n'est plus soldée/)).toBeTruthy();
  expect(bouton("Valider la carte")).toBeNull();
  expect(bouton(/Imprimer/)).toBeNull();
});
