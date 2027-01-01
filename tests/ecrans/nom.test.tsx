import { readFileSync } from "node:fs";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("firebase/auth", () => ({ signInWithEmailAndPassword: vi.fn() }));
vi.mock("../../src/donnees/firebase", () => ({ auth: {}, db: {} }));
import { Coquille } from "../../src/composants/Coquille";
import { Connexion } from "../../src/ecrans/Connexion";
import { afficher } from "./outils";

afterEach(cleanup);

test("la plateforme s'appelle Hub FGO", () => {
  afficher(<Connexion />, "comptable");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Hub FGO");
  expect(screen.getByText("Plateforme cloud de gestion de la Fondation Georges Okanda")).toBeTruthy();
  cleanup();
  afficher(<Coquille titre="Membres" chemin="/membres">{null}</Coquille>, "comptable");
  expect(screen.getAllByText("Hub FGO").length).toBeGreaterThan(0);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Membres");
  expect(readFileSync("index.html", "utf8")).toContain("<title>Hub FGO</title>");
  expect(readFileSync("vite.config.ts", "utf8")).toMatch(/name: "Hub FGO",\s+short_name: "Hub FGO"/);
});
