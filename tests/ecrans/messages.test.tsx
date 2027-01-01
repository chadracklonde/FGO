import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Conversation, Message, Personne, Sujet } from "../../src/domaine/messagerie";
import { Forum } from "../../src/ecrans/Forum";
import { Messages } from "../../src/ecrans/Messages";
import { afficher } from "./outils";

const f = vi.hoisted(() => ({
  donnees: null as unknown, derniers: {} as Record<string, unknown>, fil: [] as unknown[],
  envoyerMessage: vi.fn(), creerGroupe: vi.fn(), creerSujet: vi.fn(), repondre: vi.fn(), marquerLu: vi.fn(), signaler: vi.fn(), envoyerSignaux: vi.fn(),
}));
vi.mock("../../src/donnees/administration", () => ({ useListe: () => ({ liste: undefined, erreur: false }) }));
vi.mock("../../src/donnees/suivi", () => ({ NOMBRE_DE_DERNIERS: 10, useMessagerie: () => f.donnees, useDerniers: () => f.derniers, useMessages: (c: string | null) => (c ? f.fil : null) }));
vi.mock("../../src/donnees/signaux", () => ({ signaler: f.signaler, envoyerSignaux: f.envoyerSignaux }));
vi.mock("../../src/donnees/messagerie", () => ({
  envoyerMessage: f.envoyerMessage, creerGroupe: f.creerGroupe, creerSujet: f.creerSujet, repondre: f.repondre, marquerLu: f.marquerLu,
  ouvrirDuo: (u: { uid: string }, autre: string) => ({ id: [u.uid, autre].sort().join("_"), type: "duo", titre: "", membres: [u.uid, autre].sort(), dernierLe: 0, dernierPar: "" }),
}));

const personne = (uid: string, nom: string, o: Partial<Personne> = {}): Personne => ({ uid, nom, email: `${uid}@exemple.org`, role: "comptable", actif: true, ...o });
const annuaire = [personne("u1", "Compte Démo", { role: "directeur" }), personne("u2", "Comptable Démo"), personne("u3", "Secrétaire Démo", { role: "secretaire" }), personne("u4", "Parti Démo", { actif: false })];
const duo: Conversation = { id: "u1_u2", type: "duo", titre: "", membres: ["u1", "u2"], dernierLe: 2000, dernierPar: "u2" };
const groupe: Conversation = { id: "g1", type: "groupe", titre: "Équipe dirigeante", membres: ["u1", "u2", "u3"], creePar: "u1", dernierLe: 1000, dernierPar: "u1" };
const m = (id: string, par: string, texte: string, le: number): Message => ({ id, par, texte, le });
const sujet: Sujet = { id: "s1", titre: "Budget à prévoir", texte: "Voici les rubriques.", par: "u2", creeLe: 500, dernierLe: 900, dernierPar: "u3" };
const clic = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string, t: string) => userEvent.type(screen.getByLabelText(nom), t);

beforeEach(() => {
  Object.values(f).forEach((x) => { if (vi.isMockFunction(x)) x.mockReset(); });
  f.donnees = { annuaire, conversations: [groupe, duo], sujets: [sujet], lectures: { u1_u2: 1500 } };
  f.derniers = { u1_u2: [m("a", "u2", "Ancien message", 1400), m("b", "u2", "Deux souches attendent", 2000)], g1: [m("c", "u1", "Confirmé", 1000)], s1: [m("r", "u3", "D'accord", 900)] };
  f.fil = [m("a", "u2", "Ancien message", 1400), m("b", "u2", "Deux souches attendent", 2000)];
});
afterEach(cleanup);

test("la liste montre la plus récente d'abord, son aperçu et les messages non lus", () => {
  afficher(<Messages />, "directeur");
  const lignes = screen.getAllByRole("button", { name: /Comptable Démo|Équipe dirigeante/ });
  expect(lignes[0]!.textContent).toContain("Comptable Démo");
  expect(lignes[0]!.textContent).toContain("Deux souches attendent");
  expect(within(lignes[0]!).getByLabelText("messages non lus").textContent).toBe("1");
  expect(within(lignes[1]!).queryByLabelText("messages non lus")).toBeNull();
  expect(screen.getByText(/ne sont pas chiffrés de bout en bout/)).toBeTruthy();
});

test("ouvrir une conversation la marque lue et la retire du résumé du jour", async () => {
  afficher(<Messages />, "directeur");
  await clic(/Comptable Démo/);
  expect(f.marquerLu).toHaveBeenCalledWith("u1", "u1_u2");
  expect(f.signaler).toHaveBeenCalledWith("u1", "lu", "u1_u2");
  expect(screen.getByText("Conversation à deux")).toBeTruthy();
});

test("un message vide est refusé, un vrai message part", async () => {
  afficher(<Messages />, "directeur");
  await clic(/Comptable Démo/);
  await clic("Envoyer");
  expect(screen.getByRole("alert").textContent).toContain("Écrivez un message");
  await ecrire("Message", "Bien reçu");
  await clic("Envoyer");
  expect(f.envoyerMessage.mock.calls[0]!.slice(1)).toEqual([duo, "Bien reçu"]);
  expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("");
});

test("un message pas encore reçu par le serveur est dit en attente", async () => {
  f.fil = [m("x", "u1", "Écrit sans réseau", 3000)];
  afficher(<Messages />, "directeur", { saisies: [{ id: "j", uid: "u1", resume: "Message", action: "message envoyé", objet: "messagerie", donnees: { conversation: "u1_u2", message: "x" }, etat: "attente" } as never] });
  await clic(/Comptable Démo/);
  expect(screen.getByText("En attente d'envoi")).toBeTruthy();
});

test("une personne ouvre une conversation à deux, plusieurs demandent un nom de groupe", async () => {
  afficher(<Messages />, "directeur");
  await clic("Nouvelle conversation");
  expect(screen.queryByRole("button", { name: "Parti Démo" })).toBeNull();
  await clic("Ouvrir");
  expect(screen.getByRole("alert").textContent).toContain("au moins un destinataire");
  await clic("Secrétaire Démo");
  await clic("Ouvrir");
  expect(screen.getByRole("heading", { name: "Secrétaire Démo" })).toBeTruthy();
  await ecrire("Message", "Bonjour");
  await clic("Envoyer");
  expect(f.envoyerMessage.mock.calls[0]![1]).toMatchObject({ id: "u1_u3", type: "duo" });

  await clic("Nouvelle conversation");
  const choix = screen.getByRole("group", { name: /Destinataires/ });
  await userEvent.click(within(choix).getByRole("button", { name: "Secrétaire Démo" }));
  await userEvent.click(within(choix).getByRole("button", { name: "Comptable Démo" }));
  await ecrire("Nom du groupe", "Budget");
  f.creerGroupe.mockReturnValue("g2");
  await clic("Ouvrir");
  expect(f.creerGroupe.mock.calls[0]!.slice(1)).toEqual(["Budget", ["u3", "u2"]]);
});

test("le forum liste les sujets avec leur auteur et leurs réponses, et permet de répondre", async () => {
  f.fil = [m("r", "u3", "D'accord", 900)];
  afficher(<Forum />, "directeur");
  const ligne = screen.getByRole("button", { name: /Budget à prévoir/ });
  expect(ligne.textContent).toContain("Comptable Démo · 1 réponse");
  await userEvent.click(ligne);
  expect(screen.getByText("Voici les rubriques.")).toBeTruthy();
  await clic("Répondre");
  expect(screen.getByRole("alert")).toBeTruthy();
  await ecrire("Réponse", "Merci");
  await clic("Répondre");
  expect(f.repondre.mock.calls[0]!.slice(1)).toEqual([sujet, "Merci"]);
});

test("un nouveau sujet demande un titre et un premier message", async () => {
  afficher(<Forum />, "secretaire");
  await clic("Nouveau sujet");
  await clic("Publier le sujet");
  expect(screen.getByRole("alert").textContent).toContain("titre");
  await ecrire("Titre", "Réunion");
  await ecrire("Premier message", "Quel jour ?");
  f.creerSujet.mockReturnValue("s2");
  await clic("Publier le sujet");
  expect(f.creerSujet.mock.calls[0]!.slice(1)).toEqual(["Réunion", "Quel jour ?"]);
});
