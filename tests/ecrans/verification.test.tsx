import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { CartePublique } from "../../src/domaine/carte";
import { codeDuLien } from "../../src/domaine/publique";
import { VerificationCarte, VerificationRecu } from "../../src/ecrans/Verification";

const { lirePublic } = vi.hoisted(() => ({ lirePublic: vi.fn() }));
vi.mock("../../src/donnees/publique", () => ({ lirePublic }));
beforeEach(() => { lirePublic.mockReset(); });
afterEach(cleanup);
const code = "a".repeat(32);
const carte: CartePublique = { numero: "A-000012", nom: "ESSAI Amani Grâce", categorie: "Membre physique", dateAdhesion: "2025-12-15", historique: [{ mois: "2026-01", etat: "paye" }], resteCents: 1700, resteAu: "2026-12-31", active: true };

test("seuls les liens de code QR ouvrent une page publique", () => {
  expect(codeDuLien(`/c/${code}`)).toEqual({ type: "carte", code });
  expect(codeDuLien(`/r/${code}/`)).toEqual({ type: "recu", code });
  expect(codeDuLien("/r/abc")).toEqual({ type: "recu", code: "" });
  expect(codeDuLien("/cartes")).toBeNull();
  expect(codeDuLien("/")).toBeNull();
});

test("carte valable : les informations de la copie publique, et la mention de l'auteur", async () => {
  lirePublic.mockResolvedValue(carte);
  render(<VerificationCarte code={code} />);
  expect(await screen.findByText("Carte valable")).toBeTruthy();
  expect(screen.getByText("ESSAI Amani Grâce")).toBeTruthy();
  expect(screen.getByText("Cotisations 2026")).toBeTruthy();
  expect(screen.getByText("Chadrack Londe")).toBeTruthy();
  expect(lirePublic).toHaveBeenCalledWith("cartes", code);
});

test("membre mineur : ni photo, ni historique, ni reste à payer", async () => {
  lirePublic.mockResolvedValue({ nom: "PROTOTYPE Junior", numero: "B-000021", active: true });
  const { container } = render(<VerificationCarte code={code} />);
  expect(await screen.findByText(/membre mineur/)).toBeTruthy();
  expect(screen.queryByText("Reste à payer")).toBeNull();
  expect(container.querySelector(".photo-publique")).toBeNull();
});

test("carte désactivée : rien sur le membre, même si la copie en contient encore", async () => {
  lirePublic.mockResolvedValue({ ...carte, active: false });
  render(<VerificationCarte code={code} />);
  expect(await screen.findByText("Carte désactivée")).toBeTruthy();
  expect(screen.queryByText(/ESSAI/)).toBeNull();
});

test("reçu de don : numéro complet, nature et montant, sans donateur", async () => {
  lirePublic.mockResolvedValue({ numero: "A-000001", date: "2027-01-02", montant: 25000, devise: "USD", annule: false, don: "nature" });
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("DON-A-000001/2027")).toBeTruthy();
  expect(screen.getByText("Don en nature")).toBeTruthy();
  expect(screen.getByText("Valeur estimée")).toBeTruthy();
});

test("code inconnu, code mal formé et panne de réseau ne se confondent pas", async () => {
  lirePublic.mockResolvedValue(null);
  render(<VerificationCarte code={code} />);
  expect(await screen.findByText("Carte inconnue")).toBeTruthy();
  cleanup();
  lirePublic.mockReset();
  render(<VerificationCarte code="" />);
  expect(await screen.findByText("Carte inconnue")).toBeTruthy();
  expect(lirePublic).not.toHaveBeenCalled();
  cleanup();
  lirePublic.mockRejectedValue(new Error("hors ligne"));
  render(<VerificationCarte code={code} />);
  await waitFor(() => expect(screen.getByText("Vérification impossible")).toBeTruthy());
  expect(screen.queryByText("Carte inconnue")).toBeNull();
});

test("reçu : numéro, date, montant et annulation seulement", async () => {
  lirePublic.mockResolvedValue({ numero: "A-000119", date: "2026-12-05", montant: 800, devise: "USD", annule: false });
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("Reçu enregistré")).toBeTruthy();
  expect(screen.getByText("05/12/2026")).toBeTruthy();
  expect(lirePublic).toHaveBeenCalledWith("recus_publics", code);
  cleanup();
  lirePublic.mockResolvedValue({ numero: "A-000118", date: "2026-12-05", montant: 1600, devise: "USD", annule: true });
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("Reçu annulé")).toBeTruthy();
  cleanup();
  lirePublic.mockResolvedValue(null);
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("Reçu introuvable")).toBeTruthy();
});
