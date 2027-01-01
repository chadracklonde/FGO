import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { App } from "../src/App";

afterEach(cleanup);

test("affiche l'écran de connexion", async () => {
  render(<App />);
  expect(await screen.findByLabelText("Adresse de la fondation")).toBeTruthy();
  expect(screen.getByLabelText("Mot de passe", { exact: true })).toBeTruthy();
});

test("porte la mention de l'auteur avec son lien", async () => {
  render(<App />);
  const lien = await screen.findByRole("link", { name: "Chadrack Londe" });
  expect(lien.getAttribute("href")).toBe("https://chadracklonde.vercel.app");
  expect(lien.closest("footer")?.textContent).toBe("Made with love in DRC by Chadrack Londe");
});

test("refuse une adresse hors du domaine", async () => {
  render(<App />);
  await userEvent.type(await screen.findByLabelText("Adresse de la fondation"), "test@ailleurs.org");
  await userEvent.type(screen.getByLabelText("Mot de passe", { exact: true }), "exemple123");
  await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
  expect(screen.getByRole("alert").textContent).toContain("@exemple.org");
});
