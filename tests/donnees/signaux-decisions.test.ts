import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";

vi.mock("../../src/donnees/firebase", () => ({ db: {}, auth: { currentUser: null } }));
const faux = vi.hoisted(() => ({ ecrireEnLigne: vi.fn() }));
vi.mock("../../src/donnees/envoi", () => ({ envoyerLot: vi.fn(async () => {}), ecrireEnLigne: faux.ecrireEnLigne, nouvelId: () => "n1", inscrire: vi.fn(), exigerConnexion: vi.fn() }));
import type { Budget } from "../../src/domaine/budget";
import type { Acte } from "../../src/domaine/conseil";
import type { Activite } from "../../src/domaine/projets";
import type { Utilisateur } from "../../src/domaine/roles";
import { decider, type ObjetDuCircuit } from "../../src/donnees/circuit";
import { validerActe } from "../../src/donnees/conseil";
import { deciderBudget } from "../../src/donnees/finances";
import { validerActivite } from "../../src/donnees/projets";
import { signauxEnAttente } from "../../src/donnees/signaux";
import { validerActiviteSociale } from "../../src/donnees/social";

const u: Utilisateur = { uid: "u", nom: "Personne fictive", role: "directeur", actif: true } as Utilisateur;
const file = () => signauxEnAttente("u").map((s) => `${s.type}:${s.id}`);
const objet = (genre: ObjetDuCircuit["genre"]): ObjetDuCircuit => ({ genre, id: "x1", nom: "demande", auteur: "autre" });
const activite = { id: "v1", rang: 1, titre: "Activité", date: "2027-01-02", par: "autre" };
const budget = { annee: 2027, rang: 2, lignes: {} } as unknown as Budget;

beforeEach(() => {
  localStorage.clear();
  faux.ecrireEnLigne.mockReset().mockResolvedValue(undefined);
});

test("une dépense ou une paie approuvée annonce un paiement ; un rejet et les autres demandes, non", () => {
  for (const genre of ["depenses", "paies", "demandes_financement", "sorties", "comptes_speciaux", "virements"] as const) decider(u, objet(genre), false, "Motif", { qualite: "directeur" });
  for (const genre of ["demandes_financement", "sorties", "comptes_speciaux", "virements"] as const) decider(u, objet(genre), true, "", { qualite: "directeur" });
  expect(file()).toEqual([]);
  decider(u, objet("depenses"), true, "", { qualite: "directeur" });
  decider(u, objet("paies"), true, "", { qualite: "directeur" });
  expect(file()).toEqual(["depense_a_payer:x1", "paie_a_payer:x1"]);
});

test("un renvoi pour correction s'annonce ; une validation, non", async () => {
  const tout = async (oui: boolean) => {
    validerActivite(u, activite as Activite, oui, "Motif", "directeur");
    validerActiviteSociale(u, "accompagnements", activite, oui, "Motif");
    validerActiviteSociale(u, "formations", activite, oui, "Motif");
    validerActe(u, { ...activite, numero: "R-1" } as unknown as Acte, oui, "Motif", { qualite: "president" });
    await deciderBudget(u, budget, oui, "Motif", { qualite: "president" });
  };
  await tout(true);
  expect(file()).toEqual([]);
  await tout(false);
  expect(file()).toEqual(["activite_renvoyee:v1", "accompagnement_renvoye:v1", "formation_renvoyee:v1", "acte_renvoye:v1", "budget_renvoye:2027_2"]);
});

test("un budget dont le renvoi est refusé par le serveur n'annonce rien", async () => {
  faux.ecrireEnLigne.mockRejectedValue(new Error("refusé"));
  await expect(deciderBudget(u, budget, false, "Motif", { qualite: "president" })).rejects.toThrow();
  expect(file()).toEqual([]);
});

test("le relais connaît tous les signaux de l'application", () => {
  const source = readFileSync("src/donnees/signaux.ts", "utf8"), relais = readFileSync("relais-email/Code.gs", "utf8");
  const types = [...source.slice(source.indexOf("export type TypeDeSignal"), source.indexOf("interface Signal")).matchAll(/"(\w+)"/g)].map((m) => m[1]!);
  const connus = [...relais.matchAll(/^ {2}(\w+): \{ collection/gm)].map((m) => m[1]);
  expect(types.filter((t) => !["message", "sujet", "lu"].includes(t)).sort()).toEqual(connus.sort());
});
