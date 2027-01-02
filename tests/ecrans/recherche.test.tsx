import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Coquille } from "../../src/composants/Coquille";
import type { Role } from "../../src/domaine/roles";
import { ATTENTE } from "../../src/donnees/recherche";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ donnees: {} as Record<string, { id: string }[]>, ecoutes: new Map<string, (s: unknown) => void>(), refus: new Map<string, () => void>(), ouvertes: [] as string[], auto: true }));
const image = (nom: string, fromCache = false) => ({ metadata: { fromCache }, docs: (faux.donnees[nom] ?? []).map((x) => ({ id: x.id, data: () => x })) });
vi.mock("../../src/donnees/compte", () => ({ seDeconnecter: vi.fn() }));
vi.mock("../../src/donnees/firebase", () => ({ auth: {}, db: {} }));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<object>()),
  collection: (_: unknown, nom: string) => nom,
  getDocsFromCache: async (nom: string) => image(nom, true),
  onSnapshot: (nom: string, _: object, f: (s: unknown) => void, erreur: () => void) => {
    faux.ouvertes.push(nom); faux.ecoutes.set(nom, f); faux.refus.set(nom, erreur);
    if (faux.auto) f(image(nom));
    return () => faux.ecoutes.delete(nom);
  },
}));
beforeEach(() => { Object.assign(faux, { donnees: {}, ouvertes: [], auto: true }); faux.ecoutes.clear(); history.replaceState(null, "", "/membres"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const ouvrir = (role: Role, o = {}) => afficher(<Coquille titre="Écran en cours" chemin="/membres"><label>Saisie<input /></label></Coquille>, role, { membres: [membre()], ...o });
const lancer = async (texte: string) => { const c = screen.getByRole("searchbox", { name: "Rechercher un nom ou un numéro" }); await userEvent.clear(c); await userEvent.type(c, `${texte}{Enter}`); };
const groupes = () => screen.queryAllByRole("region").map((x) => x.getAttribute("aria-label"));
const projet = { id: "p1", nom: "Projet exemple", etat: "en_cours" };

test("rien ne se lit pendant la frappe ; la validation groupe les résultats et les ouvre", async () => {
  faux.donnees.projets = [projet];
  ouvrir("secretaire_general");
  await userEvent.type(screen.getByRole("searchbox"), "exemple");
  expect(faux.ouvertes).toEqual([]);
  await userEvent.click(screen.getByRole("button", { name: "Chercher" }));
  expect(faux.ouvertes).toContain("projets");
  screen.getByRole("heading", { level: 1, name: "Recherche" });
  expect(screen.getByRole("heading", { name: /2 résultats pour « exemple »/ })).toBe(document.activeElement);
  expect(groupes()).toEqual(["Membres", "Projets"]);
  await userEvent.click(within(screen.getByRole("region", { name: "Projets" })).getByRole("link"));
  expect(location.pathname + location.search + location.hash).toBe("/projets/fiche?projet=p1");
  expect(faux.ecoutes.size).toBe(0);
});

test("Fermer rend l'écran en cours avec sa saisie, et Retour rouvre les résultats", async () => {
  ouvrir("ca_lecture");
  await userEvent.type(screen.getByLabelText("Saisie"), "note");
  await lancer("exemple");
  expect(screen.getByLabelText("Saisie").closest("main")!.style.display).toBe("none");
  await userEvent.click(screen.getByRole("button", { name: "Fermer" }));
  expect((screen.getByLabelText("Saisie") as HTMLInputElement).value).toBe("note");
  expect(screen.getByLabelText("Saisie").closest("main")!.style.display).toBe("");
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  await act(async () => { history.back(); await new Promise((r) => addEventListener("popstate", r, { once: true })); });
  screen.getByText(/résultat.* pour « exemple »/);
});

test("vide ou une lettre : consigne, sans lecture", async () => {
  ouvrir("directeur");
  await lancer("e");
  screen.getByText("Tapez au moins deux caractères, puis Chercher.");
  expect(faux.ouvertes).toEqual([]);
});

test("aucun résultat seulement quand toutes les listes ont répondu", async () => {
  faux.auto = false;
  ouvrir("charge_projets");
  await lancer("zzz");
  screen.getByText("Recherche en cours…");
  expect(screen.queryByText("Aucun résultat")).toBeNull();
  act(() => faux.ecoutes.get("projets")!(image("projets", true)));
  expect(screen.queryByText("Aucun résultat")).toBeNull();
  act(() => faux.ecoutes.get("projets")!(image("projets")));
  screen.getByText("Aucun résultat");
});

test("hors connexion, la copie de l'appareil sert, avec l'avertissement", async () => {
  faux.auto = false;
  faux.donnees.projets = [projet];
  ouvrir("charge_projets", { enLigne: false });
  await lancer("exemple");
  await screen.findByText("Projet exemple");
  screen.getByText(/^Hors connexion\. La recherche porte sur ce qui est déjà enregistré/);
  await lancer("zzz");
  screen.getByText("Vous êtes hors connexion : réessayez une fois en ligne.");
});

test("un serveur muet ne bloque pas la recherche, une liste refusée se dit", async () => {
  faux.auto = false;
  ouvrir("charge_projets");
  await lancer("zzz");
  vi.useFakeTimers();
  cleanup();
  ouvrir("charge_projets");
  act(() => vi.advanceTimersByTime(ATTENTE));
  screen.getByText(/^Le serveur ne répond pas\. La recherche/);
  act(() => faux.refus.get("projets")!());
  screen.getByText(/Une liste n'a pas pu être lue/);
});

test("une longue liste s'affiche par dix", async () => {
  faux.donnees.projets = Array.from({ length: 13 }, (_, i) => ({ ...projet, id: `p${i}`, nom: `Projet exemple ${i}` }));
  ouvrir("charge_projets");
  await lancer("exemple");
  const g = within(screen.getByRole("region", { name: "Projets" }));
  expect(g.getAllByRole("link")).toHaveLength(10);
  await userEvent.click(g.getByRole("button", { name: "Afficher la suite (3)" }));
  expect(g.getAllByRole("link")).toHaveLength(13);
});

test("la barre reste pour le chargé des projets, pas pour un profil sans rien à chercher", () => {
  ouvrir("charge_projets");
  screen.getByRole("searchbox");
  cleanup();
  history.replaceState(null, "", "/#recherche=exemple");
  ouvrir("admin_technique");
  expect(screen.queryByRole("searchbox")).toBeNull();
  screen.getByRole("heading", { level: 1, name: "Écran en cours" });
});
