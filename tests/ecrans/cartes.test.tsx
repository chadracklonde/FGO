import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Role } from "../../src/domaine/roles";
import type { Magasin } from "../../src/donnees/magasin";
import { Cartes } from "../../src/ecrans/Cartes";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ lirePhoto: vi.fn(), validerCarte: vi.fn(), remplacerCarte: vi.fn(), noterImpression: vi.fn(), lireSignatures: vi.fn(), imprimer: vi.fn() }));
vi.mock("../../src/donnees/membres", async () => ({ ...faux, suivrePhoto: (await import("./photo")).suiviDePhoto((id) => faux.lirePhoto(id)) }));
vi.mock("../../src/donnees/cartes", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
const image = "data:image/png;base64,AAAA";
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); faux.lirePhoto.mockResolvedValue(null); faux.lireSignatures.mockResolvedValue({ signature: image, sceau: image }); });
afterEach(cleanup);

const carte = { code: "c".repeat(32), membreId: "m1", active: true, delivreeLe: "2026-12-18" };
const ouvrir = (role: Role, o: Partial<Magasin> = {}) =>
  afficher(<Cartes />, role, { membres: [membre({ ancien: true, premierMoisDu: "2026-06" }), membre({ id: "m2", nom: "Démo" })], cartes_membres: [carte], ...o });
const validee = { validations_cartes: [{ code: carte.code }] };
const bouton = (nom: string | RegExp) => screen.queryByRole("button", { name: nom });
const cliquer = async (nom: string | RegExp) => userEvent.click(await screen.findByRole("button", { name: nom }));
const images = () => (faux.imprimer.mock.calls[0]![0] as HTMLElement).querySelectorAll(`img[src="${image}"]`).length;

test("les autres rôles n'ont pas accès aux cartes", () => {
  for (const role of ["ca_ecriture", "ca_lecture", "secretaire", "comptable"] as const) {
    ouvrir(role);
    expect(screen.getByText(/Votre rôle ne permet pas/), role).toBeTruthy();
    cleanup();
  }
});

test("le directeur valide ; le super admin ne valide pas", async () => {
  ouvrir("directeur");
  await cliquer("Valider la carte");
  expect(faux.validerCarte).toHaveBeenCalledTimes(1);
  cleanup();
  ouvrir("superadmin");
  await screen.findByRole("button", { name: /Imprimer sans validation/ });
  expect(bouton("Valider la carte")).toBeNull();
});

test("sans validation, l'impression n'a ni signature ni sceau", async () => {
  ouvrir("directeur");
  expect(bouton("Imprimer avec signature et sceau")).toBeNull();
  await cliquer(/Imprimer sans validation/);
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(1));
  expect(images()).toBe(0);
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([false, false]);
});

test("carte validée : signature pour le directeur, jamais pour le secrétaire général", async () => {
  ouvrir("directeur", validee);
  await userEvent.click(screen.getByRole("button", { name: /À imprimer \(1\)/ }));
  await cliquer("Imprimer avec signature et sceau");
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(1));
  expect(images()).toBe(2);
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([true, true]);
  cleanup();
  ouvrir("secretaire_general", validee);
  await userEvent.click(screen.getByRole("button", { name: /À imprimer \(1\)/ }));
  await screen.findByRole("button", { name: /Imprimer sans signature/ });
  expect(bouton("Imprimer avec signature et sceau")).toBeNull();
});

test("signature absente : rien ne s'imprime et le motif est dit", async () => {
  faux.lireSignatures.mockResolvedValue({ signature: null, sceau: image });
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
