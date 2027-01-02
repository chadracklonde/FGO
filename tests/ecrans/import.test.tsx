import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import { Import } from "../../src/ecrans/Import";
import { afficher, membre } from "./outils";

const { importerMembres } = vi.hoisted(() => ({ importerMembres: vi.fn() }));
vi.mock("../../src/donnees/membres", () => ({ importerMembres }));
beforeEach(() => { importerMembres.mockReset().mockImplementation((_u, lignes) => lignes); });
afterEach(cleanup);
const association = { ...ASSOCIATION_DE_DEPART, miseEnService: "2026-12-01" };

test("l'import demande le droit de modifier les fiches et une mise en service réglée", () => {
  afficher(<Import />, "comptable", { association });
  expect(screen.getByText(/Votre rôle ne permet pas/)).toBeTruthy();
  cleanup();
  afficher(<Import />, "secretaire");
  expect(screen.getByText(/L'administrateur technique doit d'abord régler/)).toBeTruthy();
  expect(screen.queryByLabelText("Choisir le fichier")).toBeNull();
});

test("seules les lignes prêtes sont importées, avec la catégorie choisie", async () => {
  afficher(<Import />, "secretaire", { association, membres: [membre()] });
  const csv = "ESSAI Lina;5;12/05/2025\nSPÉCIMEN Paul;3;20/10/2025\nDÉMO Sara;10;02/12/2026\nNadine Exemple Kilo;5;12/05/2025";
  await userEvent.upload(screen.getByLabelText("Choisir le fichier"), new File([csv], "liste.csv", { type: "text/csv" }));
  expect(await screen.findByText("1 ligne prête sur 4")).toBeTruthy();
  expect(screen.getByText("refusée")).toBeTruthy();
  expect(screen.getByText("doublon, ignorée")).toBeTruthy();
  await userEvent.selectOptions(screen.getByLabelText("Catégorie"), "simple");
  await userEvent.click(screen.getByRole("button", { name: "Importer les 2 fiches prêtes" }));
  expect(importerMembres.mock.calls[0]).toEqual(["u1", [
    { nom: "ESSAI Lina", montantCents: 500, dateAdhesion: "2025-05-12", categorieId: "physique" },
    { nom: "SPÉCIMEN Paul", montantCents: 300, dateAdhesion: "2025-10-20", categorieId: "simple" },
  ], "2026-12-01"]);
  expect(await screen.findByText(/2 fiches créées, à compléter\. 2 lignes ne sont pas importées/)).toBeTruthy();
});

const deposer = (csv: string, nom = "liste.csv") => userEvent.upload(screen.getByLabelText("Choisir le fichier"), new File([csv], nom), { applyAccept: false });

test("un homonyme est ignoré, sauf si la personne garde la ligne", async () => {
  afficher(<Import />, "secretaire", { association, membres: [membre()] });
  await deposer("Nadine Exemple Kilo;5;12/05/2025");
  await userEvent.click(await screen.findByRole("button", { name: /^Garder quand même/ }));
  await userEvent.click(screen.getByRole("button", { name: /^Importer/ }));
  expect(importerMembres.mock.calls[0]![1]).toHaveLength(1);
});

test("aucune ligne prête ou fichier qui n'est pas un tableur : l'écran le dit", async () => {
  afficher(<Import />, "secretaire", { association });
  await deposer("ESSAI Lina;5;02/12/2026");
  await screen.findByText(/Aucune ligne/);
  expect(screen.queryByRole("button", { name: /^Importer les/ })).toBeNull();
  cleanup();
  afficher(<Import />, "secretaire", { association });
  await deposer("%PDF", "liste.pdf");
  await screen.findByText(/n'est pas un tableur/);
});
