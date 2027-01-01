import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ n: 0, envois: [] as unknown[], confirmerEnvoi: vi.fn() }));
vi.mock("../../src/donnees/envois", () => faux);
vi.mock("../../src/donnees/envoi", () => ({ nouvelId: () => `n${++faux.n}` }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: () => null }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => ({ liste: nom ? faux.envois : undefined, erreur: false }) }));
import { Communication } from "../../src/ecrans/Communication";
import { afficher, membre } from "./outils";

const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const membres = [membre({ telephone: "0812345678" }), membre({ id: "m2", nom: "Sans", postnom: "Numéro", prenom: "X", telephone: "" })];
beforeEach(() => { faux.n = 0; faux.envois = []; faux.confirmerEnvoi.mockReset(); });
afterEach(cleanup);

/** Appareil simulé : un téléphone se déclare mobile, un ordinateur a une souris. */
const appareil = (mobile: boolean) => Object.defineProperty(navigator, "userAgentData", { value: { mobile }, configurable: true });
const annoncer = () => { fireEvent.change(screen.getByLabelText("Texte"), { target: { value: "Bonjour {nom}" } }); clic("Préparer l'envoi"); };

test("sur téléphone : WhatsApp ou SMS pour chaque personne, et rien n'est noté avant la confirmation", () => {
  appareil(true);
  afficher(<Communication />, "secretaire", { membres });
  clic("Préparer l'envoi");
  expect(screen.getByRole("alert").textContent).toContain("Complétez le texte");
  annoncer();
  expect(screen.getByText("0 sur 2 confirmé")).toBeTruthy();
  expect(screen.getByText(/avec votre propre forfait, pas de la plateforme/)).toBeTruthy();
  const [whatsapp, sms] = [/^WhatsApp pour EXEMPLE/i, /^SMS pour EXEMPLE/i].map((name) => screen.getByRole("link", { name })) as [HTMLElement, HTMLElement];
  expect(whatsapp.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/243812345678\?text=Bonjour/);
  expect(sms.getAttribute("href")).toMatch(/^sms:\+243812345678\?body=Bonjour/);
  for (const l of [whatsapp, sms]) l.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(whatsapp);
  clic(/^Non envoyé/);
  expect(faux.confirmerEnvoi).not.toHaveBeenCalled();
  fireEvent.click(sms);
  clic(/^Oui, envoyé/);
  expect(faux.confirmerEnvoi).toHaveBeenCalledWith(expect.anything(), { id: "n2", genre: "annonce", modele: "Réunion", texte: "Bonjour {nom}", canal: "sms" }, [], "m1");
});

test("un numéro absent ou à corriger se saisit sur la ligne", () => {
  appareil(true);
  afficher(<Communication />, "secretaire", { membres });
  annoncer();
  expect((screen.getByRole("button", { name: /^SMS pour SANS/i }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/^Numéro de SANS/i), { target: { value: "0810" } });
  expect(screen.getByText("Ce numéro n'est pas complet.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/^Numéro de SANS/i), { target: { value: "0810000001" } });
  expect(screen.getByRole("link", { name: /^SMS pour SANS/i }).getAttribute("href")).toMatch(/^sms:\+243810000001/);
  clic(/^Autre numéro pour EXEMPLE/i);
  fireEvent.change(screen.getByLabelText(/^Numéro de EXEMPLE/i), { target: { value: "+32 470 00 00 00" } });
  expect(screen.getByRole("link", { name: /^WhatsApp pour EXEMPLE/i }).getAttribute("href")).toContain("wa.me/32470000000");
});

test("sur ordinateur, les deux boutons sont grisés, même dans une fenêtre étroite", () => {
  appareil(false);
  window.innerWidth = 360;
  afficher(<Communication />, "secretaire", { membres });
  annoncer();
  expect(screen.queryByRole("link", { name: /^(WhatsApp|SMS) pour/ })).toBeNull();
  expect(screen.getAllByRole("button", { name: /^(WhatsApp|SMS) pour/ }).every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  expect(screen.getAllByText("Envoyez depuis votre téléphone")).toHaveLength(2);
});

test("un rappel ne va qu'aux personnes qui doivent une somme", () => {
  appareil(true);
  afficher(<Communication />, "comptable", { membres, etat: (m) => ({ resteCents: m.id === "m1" ? 1500 : 0 }) as never });
  clic("Rappel de cotisation");
  expect(screen.getAllByText(/15,00 \$/).length).toBeGreaterThan(0);
  clic("Préparer l'envoi");
  expect(screen.getByText("0 sur 1 confirmé")).toBeTruthy();
  expect(screen.getByRole("link", { name: /^SMS pour/ }).getAttribute("href")).toMatch(/^sms:\+243812345678/);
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
