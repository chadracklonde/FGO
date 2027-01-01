import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Role } from "../../src/domaine/roles";
import type { Versement } from "../../src/domaine/versement";
import type { Magasin } from "../../src/donnees/magasin";
import { Versements } from "../../src/ecrans/Versements";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ demanderAnnulation: vi.fn(), approuverAnnulation: vi.fn(), refuserAnnulation: vi.fn() }));
vi.mock("../../src/donnees/versements", () => faux);
beforeEach(() => Object.values(faux).forEach((f) => f.mockReset()));
afterEach(cleanup);

const v: Versement = {
  id: "r1", recuId: "r1", numero: "A-000001", membreId: "m1", type: "cotisation", montant: 500, devise: "USD", taux: 2800, cents: 500, toleranceCents: 0,
  date: "2026-06-01", caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: "u2", encaisseParNom: "Démo", codePublic: "c",
};
const demande = { recuId: "r1", motif: "Mauvais membre", demandeePar: "u2", demandeeParNom: "Comptable Démo", le: Date.UTC(2026, 11, 30), rang: 1 };
const ouvrir = (role: Role, o: Partial<Magasin> = {}) => afficher(<Versements />, role, { membres: [membre({ ancien: true, premierMoisDu: "2026-06" })], versements: [v], ...o });
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getAllByRole("button", { name: nom })[0]!);

test("le comptable demande avec un motif", async () => {
  ouvrir("comptable");
  await cliquer("Demander l'annulation");
  await cliquer("Envoyer la demande");
  expect(screen.getByRole("alert").textContent).toContain("Choisissez le motif");
  await userEvent.selectOptions(screen.getByLabelText(/Motif de l'annulation/), "Mauvais membre");
  await userEvent.type(screen.getByLabelText("Précision"), "voir la souche");
  await cliquer("Envoyer la demande");
  expect(faux.demanderAnnulation.mock.calls[0]!.slice(1)).toEqual([v, "Mauvais membre (voir la souche)", 1]);
});

test("les autres rôles lisent sans demander", () => {
  for (const role of ["ca_lecture", "secretaire", "directeur", "secretaire_general"] as const) {
    ouvrir(role);
    expect(screen.queryByRole("button", { name: /Demander/ }), role).toBeNull();
    expect(screen.getAllByText("A-000001").length, role).toBeGreaterThan(0);
    cleanup();
  }
});

test("la décision revient au directeur ou au secrétaire général, pas à l'auteur de la demande", async () => {
  ouvrir("comptable", { annulations: [demande] });
  expect(screen.queryByRole("button", { name: "Approuver l'annulation" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Demander/ })).toBeNull();
  cleanup();
  ouvrir("directeur", { annulations: [{ ...demande, demandeePar: "u1" }] });
  expect(screen.queryByRole("button", { name: "Approuver l'annulation" })).toBeNull();
  cleanup();
  ouvrir("directeur", { annulations: [demande] });
  const cadre = screen.getByRole("region", { name: "Annulations à approuver" });
  expect(within(cadre).getByText(/Comptable Démo, 30\/12\/2026/)).toBeTruthy();
  expect(within(cadre).getByText(/Si vous approuvez/).textContent).toContain("redevient dû");
  await cliquer("Approuver l'annulation");
  expect(faux.approuverAnnulation.mock.calls[0]!.slice(1)).toEqual([v, demande, null]);
  cleanup();
  ouvrir("secretaire_general", { annulations: [demande] });
  await cliquer("Refuser");
  expect(faux.refuserAnnulation).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Cochez « Le Directeur exécutif est absent »");
  await userEvent.click(screen.getByLabelText("Le Directeur exécutif est absent"));
  await cliquer("Refuser");
  expect(faux.refuserAnnulation.mock.calls[0]!.slice(1)).toEqual([v, demande]);
  expect(screen.getByRole("status").textContent).toContain("reste valable");
});

test("après un refus, le reçu reste valable et une nouvelle demande porte le rang suivant", async () => {
  ouvrir("comptable", { annulations: [demande], refus_annulations: [{ recuId: "r1", le: Date.UTC(2026, 11, 31), absenceDirecteur: true, rang: 1 }] });
  expect(screen.getAllByText("Demande d'annulation refusée par le secrétaire général, 31/12/2026.").length).toBe(2);
  await cliquer("Demander l'annulation");
  await userEvent.selectOptions(screen.getByLabelText(/Motif de l'annulation/), "Mauvais membre");
  await cliquer("Envoyer la demande");
  expect(faux.demanderAnnulation.mock.calls[0]![3]).toBe(2);
});

test("la recherche part du lien reçu", () => {
  afficher(<Versements recherche="A-000009" />, "comptable", { versements: [v] });
  expect(screen.getByText("0 reçu affiché sur 1")).toBeTruthy();
});
