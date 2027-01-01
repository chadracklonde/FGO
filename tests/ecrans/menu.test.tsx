import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Coquille } from "../../src/composants/Coquille";
import type { Role } from "../../src/domaine/roles";
import { afficher } from "./outils";

vi.mock("../../src/donnees/compte", () => ({ seDeconnecter: vi.fn() }));
afterEach(cleanup);

const menu = (role: Role, chemin = "/") => {
  cleanup();
  afficher(<Coquille titre="x" chemin={chemin}>x</Coquille>, role);
  return [...document.querySelectorAll(".side a")].map((a) => a.textContent);
};
const onglets = () => [...document.querySelectorAll(".onglets a")].map((a) => a.textContent);

test("le menu n'ouvre que les modules permis", () => {
  expect(menu("comptable")).toEqual(expect.arrayContaining(["Tableau de bord", "Finances", "Agents", "Messages"]));
  expect(menu("ca_lecture")).toEqual(expect.arrayContaining(["Tableau de bord", "Finances"]));
  expect(menu("ca_lecture")).not.toContain("Agents");
  expect(menu("secretaire")).toContain("Tableau de bord");
  expect(menu("secretaire")).not.toContain("Finances");
});

test("onglets des finances selon le rôle", () => {
  menu("comptable", "/finances/caisses");
  expect(onglets()).toEqual(["Écritures", "Dépense", "À approuver", "Caisses", "Comptes", "Rapprochements", "Budget", "États annuels"]);
  menu("directeur", "/finances");
  expect(onglets()).not.toContain("Dépense");
});

test("dons, inventaire et communication selon le rôle", () => {
  const modules = (role: Role) => menu(role).filter((x) => ["Dons", "Inventaire", "Communication"].includes(x!));
  expect(modules("comptable")).toEqual(["Dons", "Inventaire", "Communication"]);
  expect(modules("secretaire")).toEqual(["Inventaire", "Communication"]);
  expect(modules("secretaire_general")).toEqual(["Dons", "Inventaire"]);
  for (const r of ["ca_lecture", "charge_projets", "chargee_genre", "admin_technique"] as const) expect(modules(r)).toEqual([]);
  menu("directeur", "/inventaire");
  expect(onglets()).toEqual(["Biens", "Fiche et sortie"]);
  menu("secretaire", "/inventaire");
  expect(onglets()).toEqual(["Biens", "Fiche et sortie", "Étiquettes"]);
  expect([...document.querySelectorAll(".bnav a")].map((a) => a.textContent)).toEqual(["Accueil", "Inventaire", "Envois"]);
});

test("sur téléphone, les écrans du deuxième lot ont leur propre barre", () => {
  menu("comptable", "/finances");
  expect([...document.querySelectorAll(".bnav a")].map((a) => a.textContent)).toEqual(["Accueil", "Bord", "Finances", "Agents", "Messages"]);
  menu("comptable", "/membres");
  expect([...document.querySelectorAll(".bnav a")].map((a) => a.textContent)).toEqual(["Accueil", "Membres", "Encaisser", "Cotisations"]);
  expect(screen.getAllByText("x").length).toBeGreaterThan(0);
});
