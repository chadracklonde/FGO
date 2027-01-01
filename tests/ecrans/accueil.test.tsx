import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ContexteDAide, FournisseurDAide } from "../../src/composants/Aide";
import type { Role } from "../../src/domaine/roles";
import { FournisseurDeTaches, marquerAvisLus, SOURCES } from "../../src/donnees/taches";
import { Accueil } from "../../src/ecrans/Accueil";
import { Connexion } from "../../src/ecrans/Connexion";
import { afficher, membre } from "./outils";

/** Firestore simulé : chaque écoute reçoit la liste du même nom, et peut en recevoir une autre ensuite. */
const faux = vi.hoisted(() => ({ donnees: {} as Record<string, unknown>, refus: [] as string[], ecoutes: new Map<string, () => void>(), setDoc: vi.fn(async () => {}) }));
vi.mock("../../src/donnees/firebase", () => ({ auth: {}, db: {} }));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<object>()),
  collection: (_: unknown, nom: string) => nom, doc: (_: unknown, ...c: string[]) => c.join("/"), query: (nom: string) => nom, where: () => null, orderBy: () => null, limit: () => null,
  serverTimestamp: () => "maintenant", deleteField: () => "efface", setDoc: faux.setDoc,
  onSnapshot: (nom: string, recevoir: (s: unknown) => void, erreur?: () => void) => {
    const donner = () => {
      if (faux.refus.includes(nom)) return erreur?.();
      const d = faux.donnees[nom];
      recevoir(nom.includes("/") ? { data: () => d } : { docs: ((d ?? []) as { id: string }[]).map((x) => ({ id: x.id, data: () => x })) });
    };
    faux.ecoutes.set(nom, donner);
    donner();
    return () => {};
  },
}));
beforeEach(() => { faux.donnees = {}; faux.refus = []; faux.ecoutes.clear(); faux.setDoc.mockClear(); });
afterEach(cleanup);

const ouvrir = (role: Role, o = {}) => afficher(<FournisseurDeTaches><Accueil /></FournisseurDeTaches>, role, { membres: [], ...o });
const changer = (nom: string, liste: unknown) => act(() => { faux.donnees[nom] = liste; faux.ecoutes.get(nom)!(); });
const carte = (titre: string) => within(screen.getByRole("heading", { name: titre }).closest("section")!);
const badge = (menu: ".side" | ".bnav", entree: string) => [...document.querySelectorAll(`${menu} a`)].find((a) => a.textContent!.startsWith(entree))?.querySelector(".badge")?.textContent ?? "";
const depense = (i = 1, o = {}) => ({ id: `d${i}`, numero: `E-${i}`, libelle: `Achat ${i}`, beneficiaire: "", rubrique: "achats", date: "2027-01-08", montant: 6000, devise: "USD", taux: 2800, cents: 6000, saisiPar: "autre", saisiParNom: "Comptable Démo", ...o });

test("le badge baisse quand l'action est faite, et disparaît à zéro", () => {
  faux.donnees.depenses = [depense(1), depense(2)];
  ouvrir("directeur");
  expect(carte("À faire").getAllByRole("link").map((a) => [a.querySelector("strong")!.textContent!.replaceAll("\u00a0", " "), a.getAttribute("href")])).toEqual([["Dépense à approuver : « Achat 1 »", "/finances/approbations"], ["Dépense à approuver : « Achat 2 »", "/finances/approbations"]]);
  expect([badge(".side", "Finances"), badge(".bnav", "Accueil"), badge(".side", "Accueil")]).toEqual(["2", "2", ""]);
  expect(screen.getAllByLabelText("2 en attente").length).toBeGreaterThan(0);
  const faite = { id: "d1", approuve: true, motif: "", qualite: "absence", par: "sg", parNom: "SG Démo", le: Date.now() };
  changer("decisions_depenses", [faite]);
  expect(badge(".side", "Finances")).toBe("1");
  // Le Secrétaire général a décidé à la place du titulaire.
  carte("Pour information").getByText(/^En votre absence, le Secrétaire général a approuvé la dépense « Achat 1 »/);
  changer("decisions_depenses", [faite, { ...faite, id: "d2", par: "u1", qualite: "directeur" }]);
  expect([badge(".side", "Finances"), badge(".bnav", "Accueil")]).toEqual(["", ""]);
  carte("À faire").getByText("Rien n'attend votre action.");
});

test("« Lu » retire l'avis et garde la marque avec le compte", async () => {
  faux.donnees.depenses = [depense(1, { saisiPar: "u1" })];
  faux.donnees.decisions_depenses = [{ id: "d1", approuve: false, motif: "pièce illisible", qualite: "directeur", par: "dir", parNom: "", le: Date.now() }];
  ouvrir("comptable");
  carte("À faire").getByText("Rien n'attend votre action.");
  await userEvent.click(carte("Pour information").getByRole("button", { name: /^Lu : .*pièce illisible/ }));
  expect(faux.setDoc).toHaveBeenCalledWith("lectures/u1", { avis: { depenses_d1: "maintenant" } }, { merge: true });
  changer("lectures/u1", { avis: { depenses_d1: Date.now() } });
  carte("Pour information").getByText("Aucun avis.");
});

test("les marques de plus de 30 jours s'effacent à la lecture suivante", async () => {
  const maintenant = Date.now();
  await marquerAvisLus("u1", ["neuf"], { vieux: maintenant - 40 * 86_400_000, recent: maintenant - 86_400_000 }, maintenant);
  expect(faux.setDoc).toHaveBeenCalledWith("lectures/u1", { avis: { vieux: "efface", neuf: "maintenant" } }, { merge: true });
});

test("les messages non lus ne comptent que pour la messagerie", () => {
  faux.donnees.conversations = [{ id: "c1", membres: ["u1", "x"], dernierLe: 50, dernierPar: "x" }, { id: "c2", membres: ["u1", "x"], dernierLe: 50, dernierPar: "u1" }];
  faux.donnees.sujets = [{ id: "s1", dernierLe: 50, dernierPar: "x" }, { id: "s2", dernierLe: 50, dernierPar: "x" }];
  faux.donnees["lectures/u1"] = { vus: { s2: 60 } };
  ouvrir("comptable");
  expect([badge(".side", "Messages"), badge(".bnav", "Accueil")]).toEqual(["2", ""]);
  carte("À faire").getByText("Rien n'attend votre action.");
});

test("sur téléphone, l'entrée Cotisations réunit les souches et les versements", () => {
  const carnets = [1, 2].map((n) => ({ recuId: `r${n}`, numeroCarnet: `${n}`, par: "u1", photo: false }));
  ouvrir("comptable", { carnets });
  expect([badge(".bnav", "Cotisations"), badge(".side", "Souches"), badge(".side", "Cotisations")]).toEqual(["2", "2", ""]);
  carte("À faire").getByText("Souches à photographier");
  // Les retards se lisent comme un chiffre, pas comme une action.
  screen.getByRole("link", { name: "Membres en retard : 0" });
});

test("une lecture refusée se signale au lieu de faire croire que tout est fait", () => {
  faux.refus = ["depenses"];
  ouvrir("directeur");
  carte("À faire").getByText(/Une partie des données n'a pas pu être lue/);
});

test("chaque profil n'écoute que ses listes", () => {
  ouvrir("ca_lecture");
  expect([...faux.ecoutes.keys()].filter((x) => x in { depenses: 1, paies: 1, aides: 1 })).toEqual([]);
  expect(SOURCES.chargee_genre).not.toContain("depenses");
  expect(Object.values(SOURCES).flat()).not.toContain("dossiers_sensibles");
});

test("le bouton d'assistance n'existe qu'avec un numéro, et nomme la page sans la personne", () => {
  ouvrir("comptable", { membres: [membre()] });
  expect(screen.queryByRole("link", { name: "Aide par WhatsApp" })).toBeNull();
  cleanup();
  afficher(<ContexteDAide value="+243900000000"><Accueil /></ContexteDAide>, "comptable");
  const lien = decodeURIComponent(screen.getByRole("link", { name: "Aide par WhatsApp" }).getAttribute("href")!);
  expect(lien).toBe("https://wa.me/243900000000?text=Bonjour, j'ai besoin d'aide sur Hub FGO.\nProfil : Comptable.\nPage : Accueil.");
});

test("sur la page de connexion, le numéro arrive sans compte", () => {
  faux.donnees["parametres/aide"] = { whatsapp: "+243900000000" };
  render(<FournisseurDAide><Connexion /></FournisseurDAide>);
  expect(decodeURIComponent(screen.getByRole("link", { name: "Aide par WhatsApp" }).getAttribute("href")!)).toContain("Page : Connexion.");
  act(() => { faux.donnees["parametres/aide"] = undefined; faux.ecoutes.get("parametres/aide")!(); });
  expect(screen.queryByRole("link", { name: "Aide par WhatsApp" })).toBeNull();
});
