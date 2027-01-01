import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Connexion } from "../../src/ecrans/Connexion";

const entrer = vi.hoisted(() => vi.fn());
vi.mock("firebase/auth", () => ({ signInWithEmailAndPassword: entrer }));
vi.mock("../../src/donnees/firebase", () => ({ auth: {} }));
beforeEach(() => { entrer.mockReset().mockResolvedValue(undefined); });
afterEach(cleanup);

const LEGENDE = "Kindu, siège de la fondation : les enveloppes reçues, levées.";
const photo = () => screen.queryByRole("img", { name: /lèvent des enveloppes/ });

test("la page présente le logiciel, la photo et l'accès réservé", () => {
  render(<Connexion />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Le logiciel de gestion de la fondation");
  screen.getByText("Les adhésions, les cotisations, les reçus et les cartes de membre sont réunis au même endroit.");
  screen.getByText("Accès réservé aux personnes autorisées par la fondation.");
  screen.getByText(LEGENDE);
  expect(photo()?.getAttribute("src")).toBe("/photos/connexion-ordinateur.webp");
  expect(document.querySelector("picture source")?.getAttribute("srcset")).toBe("/photos/connexion-telephone.webp");
  expect(document.body.textContent).not.toMatch(/maquette|fictives/i);
});

test("sans la photo, le fond bleu reste seul : ni image cassée ni légende", () => {
  render(<Connexion />);
  fireEvent.error(photo()!);
  expect(photo()).toBeNull();
  expect(screen.queryByText(LEGENDE)).toBeNull();
  screen.getByText("Accès réservé aux personnes autorisées par la fondation.");
  screen.getByRole("button", { name: "Se connecter" });
});

test("le formulaire contrôle l'adresse, affiche le motif et connecte", async () => {
  render(<Connexion motif="Votre accès a été retiré." />);
  screen.getByText("Votre accès a été retiré.");
  const adresse = screen.getByLabelText("Adresse de la fondation");
  await userEvent.type(adresse, "x@ailleurs.org");
  await userEvent.type(screen.getByLabelText("Mot de passe"), "exemple123");
  await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
  expect(screen.getByRole("alert").textContent).toContain("@exemple.org");
  expect(entrer).not.toHaveBeenCalled();
  await userEvent.clear(adresse);
  await userEvent.type(adresse, "demo@exemple.org");
  await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
  expect(entrer).toHaveBeenCalledWith({}, "demo@exemple.org", "exemple123");
});
