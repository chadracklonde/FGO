import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { retourInterne } from "../../src/composants/Route";
import { MotDePasseOublie } from "../../src/ecrans/MotDePasseOublie";
import { Connexion } from "../../src/ecrans/Connexion";

const entrer = vi.hoisted(() => vi.fn());
vi.mock("firebase/auth", () => ({ signInWithEmailAndPassword: entrer }));
vi.mock("../../src/donnees/firebase", () => ({ auth: {}, db: {} }));
beforeEach(() => { entrer.mockReset().mockResolvedValue(undefined); });
afterEach(cleanup);

const LEGENDE = "Kindu, siège de la fondation : une rencontre devant le portrait de Georges Okanda.";
const photo = () => screen.queryByRole("img", { name: /portrait de Georges Okanda/ });

test("la page présente le logiciel, la photo et l'accès réservé", () => {
  render(<Connexion />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Hub FGO");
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

test("un lien reçu par e-mail garde sa destination pendant la connexion, même après « Mot de passe oublié »", async () => {
  history.replaceState(null, "", "/projets/fiche?projet=p1");
  const { unmount } = render(<Connexion />);
  screen.getByText("L'écran demandé s'ouvrira après la connexion.");
  await userEvent.click(screen.getByRole("link", { name: "Mot de passe oublié" }));
  unmount();
  render(<MotDePasseOublie />);
  await userEvent.click(screen.getByRole("link", { name: "Retour à la connexion" }));
  expect(location.pathname + location.search).toBe("/projets/fiche?projet=p1");
  history.replaceState(null, "", "/");
});

test.each([null, "", "https://pirate.test", "//pirate.test", "/\\pirate.test", "javascript:alert(1)"])("une destination étrangère (%s) ramène à l'accueil", (r) => {
  expect(retourInterne(r)).toBe("/");
});
