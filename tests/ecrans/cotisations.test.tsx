import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import { Cotisations } from "../../src/ecrans/Cotisations";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ imprimer: vi.fn(), telecharger: vi.fn(), partager: vi.fn() }));
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/composants/partage", () => faux);
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); });
afterEach(cleanup);

const mois = moisDe(aujourdhui());
const ancien = (o = {}) => membre({ ancien: true, dateAdhesion: "2024-01-05", premierMoisDu: ajouterMois(mois, -3), ...o });
const bouton = (nom: string | RegExp) => screen.queryByRole("button", { name: nom });
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("cotisations : rappel et encaissement selon le rôle, adhésions à part", async () => {
  const membres = [ancien(), membre({ id: "m2", nom: "Démo" })];
  afficher(<Cotisations />, "ca_lecture", { membres });
  expect(bouton("Préparer un rappel")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("1 sur 1 membre");
  expect(screen.getByText(/DÉMO Kilo Nadine/).nextSibling?.textContent).toBe("reste 5,00 $");
  cleanup();
  afficher(<Cotisations />, "comptable", { membres });
  await cliquer("Préparer un rappel");
  expect(screen.getByText(/il vous reste 20,00 \$/)).toBeTruthy();
  faux.partager.mockResolvedValue("copie");
  await cliquer("Envoyer depuis le téléphone");
  expect(faux.partager.mock.calls[0]![1]).toContain("il vous reste 20,00 $");
  expect(await screen.findByText(/Texte copié/)).toBeTruthy();
});

test("les deux exports portent sur les lignes affichées", async () => {
  afficher(<Cotisations />, "comptable", { membres: [ancien()] });
  await cliquer("Exporter en tableur");
  expect(faux.telecharger.mock.calls[0]![1]).toContain("EXEMPLE Kilo Nadine");
  await cliquer("Exporter en PDF");
  expect((faux.imprimer.mock.calls[0]![0] as HTMLElement).textContent).toContain("EXEMPLE Kilo Nadine");
  expect((faux.imprimer.mock.calls[0]![0] as HTMLElement).textContent).not.toContain("Chadrack");
});
