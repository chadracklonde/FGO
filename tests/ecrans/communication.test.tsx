import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ envois: [] as unknown[], confirmerEnvoi: vi.fn() }));
vi.mock("../../src/donnees/envois", () => faux);
vi.mock("../../src/donnees/envoi", () => ({ nouvelId: () => "n1" }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: () => null }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => ({ liste: nom ? faux.envois : undefined, erreur: false }) }));
import { Communication } from "../../src/ecrans/Communication";
import { afficher, membre } from "./outils";

const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const membres = [membre({ telephone: "0812345678" }), membre({ id: "m2", nom: "Sans", postnom: "Numéro", prenom: "X", telephone: "" })];
beforeEach(() => { faux.envois = []; faux.confirmerEnvoi.mockReset(); });
afterEach(cleanup);

test("annonce : un lien par personne, et rien n'est noté avant la confirmation", () => {
  afficher(<Communication />, "secretaire", { membres });
  clic("Préparer l'envoi");
  expect(screen.getByRole("alert").textContent).toContain("Complétez le texte");
  fireEvent.change(screen.getByLabelText("Texte"), { target: { value: "Bonjour {nom}" } });
  clic("Préparer l'envoi");
  expect(screen.getByText("Aucun numéro sur la fiche")).toBeTruthy();
  expect(screen.getByText("0 sur 2 confirmé")).toBeTruthy();
  const lien = screen.getByRole("link", { name: /^Ouvrir WhatsApp/ });
  expect(lien.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/243812345678\?text=Bonjour/);
  expect(faux.confirmerEnvoi).not.toHaveBeenCalled();
  lien.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(lien);
  clic(/^Oui, envoyé/);
  expect(faux.confirmerEnvoi).toHaveBeenCalledWith(expect.anything(), { id: "n1", genre: "annonce", modele: "Réunion", texte: "Bonjour {nom}", canal: "whatsapp" }, [], "m1");
});

test("un rappel ne va qu'aux personnes qui doivent une somme", () => {
  afficher(<Communication />, "comptable", { membres, etat: (m) => ({ resteCents: m.id === "m1" ? 1500 : 0 }) as never });
  clic("Rappel de cotisation");
  clic("SMS");
  expect(screen.getAllByText(/15,00 \$/).length).toBeGreaterThan(0);
  clic("Préparer l'envoi");
  expect(screen.getByText("0 sur 1 confirmé")).toBeTruthy();
  expect(screen.getByRole("link", { name: /^Ouvrir SMS/ }).getAttribute("href")).toMatch(/^sms:\+243812345678/);
});

test("sans retard, l'écran le dit au lieu de demander un membre", () => {
  afficher(<Communication />, "comptable", { membres, etat: () => ({ resteCents: 0 }) as never });
  clic("Rappel de cotisation");
  expect(screen.getByText("Aucun membre en retard.")).toBeTruthy();
  clic("Un membre");
  expect(screen.getByText("Aucun membre en retard.")).toBeTruthy();
  clic("Préparer l'envoi");
  expect(screen.getByRole("alert").textContent).toBe("Aucun membre en retard.");
});

test("la direction consulte les envois récents", () => {
  faux.envois = [{ id: "e1", genre: "annonce", modele: "Réunion", texte: "x", canal: "sms", confirmes: ["a", "b"], par: "s", parNom: "Secrétariat Démo", le: 1 }];
  afficher(<Communication />, "president", { membres });
  expect(screen.getByText("2 confirmés")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Préparer l'envoi" })).toBeNull();
});
