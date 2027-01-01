import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { lireReglagesRetenues } from "../../src/domaine/retenues";
import { lireReglagesAgents } from "../../src/domaine/service";
import { ReglagesDesAgents, ReglagesDesRetenues } from "../../src/ecrans/parametres/Modeles";
import { afficher } from "./outils";

const faux = vi.hoisted(() => ({ enregistrer: vi.fn() }));
vi.mock("../../src/donnees/reglages", () => ({ useParametre: (id: string) => (id === "agents" ? lireReglagesAgents({}) : lireReglagesRetenues({})), enregistrerParametre: faux.enregistrer }));
vi.mock("../../src/donnees/administration", () => ({ useListe: () => ({ liste: [] }) }));
afterEach(() => { cleanup(); faux.enregistrer.mockReset(); });
const clic = (nom: string) => userEvent.click(screen.getByRole("button", { name: nom }));
const saisir = async (nom: string, t: string) => { const c = screen.getByLabelText(nom); await userEvent.clear(c); if (t) await userEvent.type(c, t); };

test("les retenues s'ouvrent en modèle provisoire, avec l'INPP vide et l'ONEM à confirmer", () => {
  afficher(<ReglagesDesRetenues />, "superadmin");
  expect(screen.getByText("Modèle provisoire")).toBeTruthy();
  expect((screen.getByLabelText("INPP, employeur (%)") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("ONEM, employeur (%)") as HTMLInputElement).value).toBe("0,5");
  expect((screen.getByLabelText("ONEM confirmé") as HTMLInputElement).checked).toBe(false);
});

test("un taux changé s'enregistre, un taux impossible est refusé", async () => {
  afficher(<ReglagesDesRetenues />, "superadmin");
  await saisir("CNSS, part du salarié (%)", "500");
  await clic("Enregistrer les retenues");
  expect(screen.getByRole("alert").textContent).toContain("0 à 100");
  await saisir("CNSS, part du salarié (%)", "");
  await saisir("Dernier mois du barème", "2027-12");
  await saisir("Taux de la tranche 2 (%)", "12,5");
  await clic("Enregistrer les retenues");
  const apres = faux.enregistrer.mock.calls[0]![3];
  expect(faux.enregistrer.mock.calls[0]![1]).toBe("retenues");
  expect(apres.cnssSalarie).toBe(null);
  expect(apres.irpp.a).toBe("2027-12");
  expect(apres.irpp.tranches[1]).toEqual({ jusqua: 21_600_000, taux: 12.5 });
});

test("durée de validité et téléphone des cartes de service", async () => {
  afficher(<ReglagesDesAgents />, "superadmin");
  await saisir("Validité d'une carte de service, en mois", "24");
  await saisir("Téléphone à appeler si la carte est retrouvée", "000 222");
  await clic("Enregistrer les cartes de service");
  expect(faux.enregistrer.mock.calls[0]!.slice(1)).toEqual(["agents", expect.anything(), { actif: true, validiteMois: 24, telephonePerte: "000 222" }]);
});
