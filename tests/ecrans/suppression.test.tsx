import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { assistanceDe, motifDIntervention, ouvrirSession } from "../../src/donnees/assistance";
import { Suppression } from "../../src/ecrans/parametres/Suppression";
import { afficher } from "./outils";

const faux = vi.hoisted(() => ({ rassembler: vi.fn(), remettreAZero: vi.fn(), supprimer: vi.fn() }));
vi.mock("../../src/donnees/suppression", () => faux);
vi.mock("../../src/donnees/administration", () => ({ useListe: () => ({ liste: [{ id: "m1", numero: "M-1", nom: "Exemple", postnom: "", prenom: "Un" }], erreur: false }) }));
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); ouvrirSession({ uid: "u1", role: "superadmin" }); });
afterEach(() => { cleanup(); ouvrirSession(null); });
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("seul le super administrateur ouvre la suppression", () => {
  for (const role of ["president", "admin_technique", "directeur"] as const) {
    afficher(<Suppression />, role);
    expect(screen.getByText(/Votre rôle ne donne pas accès/), role).toBeTruthy();
    cleanup();
  }
});

test("un élément se choisit, montre ce qui part avec lui, puis se confirme", async () => {
  faux.rassembler.mockResolvedValue(["membres/m1", "photos/m1"]);
  afficher(<Suppression />, "superadmin");
  await cliquer(/^Choisir/);
  expect(await screen.findByText(/2 documents seront supprimés/)).toBeTruthy();
  expect(faux.supprimer).not.toHaveBeenCalled();
  await cliquer("Supprimer définitivement");
  expect(faux.supprimer.mock.calls[0]![3]).toEqual(["membres/m1", "photos/m1"]);
});

test("la remise à zéro demande un motif et la phrase exacte", async () => {
  afficher(<Suppression />, "superadmin");
  await cliquer("Effacer toutes les données");
  expect(faux.remettreAZero).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Motif de la remise à zéro"), "Fin des essais");
  await userEvent.type(screen.getByLabelText(/Pour confirmer, tapez/), "TOUT EFFACER");
  await cliquer("Effacer toutes les données");
  expect(faux.remettreAZero).toHaveBeenCalledOnce();
  expect(motifDIntervention("u1")).toBe("Fin des essais");
  expect(assistanceDe("u1")).toBeNull();
});
