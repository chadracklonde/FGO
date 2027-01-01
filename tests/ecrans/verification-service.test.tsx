import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { VerificationService } from "../../src/ecrans/VerificationService";

const lire = vi.hoisted(() => vi.fn());
vi.mock("../../src/donnees/service", () => ({ lireCopieService: lire }));
afterEach(cleanup);
const copie = { numero: "S-001", nom: "EXEMPLE Patrick", photo: "data:image/png;base64,AA", fonction: "Chargé des programmes", service: "Programmes", matricule: "A-001", delivreeLe: "2026-01-01", expireLe: "2099-01-01", etat: "valable" };
const ouvrir = (c: unknown) => { lire.mockResolvedValue(c); render(<VerificationService code={"c".repeat(32)} />); };

test("une carte valable montre la personne, sans donnée privée", async () => {
  ouvrir(copie);
  expect(await screen.findByText("Carte valable")).toBeTruthy();
  expect(screen.getByText("EXEMPLE Patrick")).toBeTruthy();
  expect(screen.getByText(/ne sont jamais affichées/)).toBeTruthy();
});

test("le lendemain de la fin, la carte est expirée", async () => {
  ouvrir({ ...copie, expireLe: "2020-01-01" });
  expect(await screen.findByText("Carte expirée")).toBeTruthy();
  expect(screen.queryByText("Programmes")).toBeNull();
});

test("perdue, annulée ou inconnue : aucune personne affichée", async () => {
  ouvrir({ numero: "S-001", etat: "perdue" });
  expect(await screen.findByText("Carte non valable")).toBeTruthy();
  expect(screen.queryByRole("img", { name: /Photo/ })).toBeNull();
  cleanup();
  ouvrir(null);
  expect(await screen.findByText("Carte non valable")).toBeTruthy();
});
