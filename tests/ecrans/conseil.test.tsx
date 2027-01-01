import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({
  listes: {} as Record<string, unknown[]>, accorderDelegation: vi.fn(), retirerDelegation: vi.fn(), enregistrerPv: vi.fn(), joindreCopie: vi.fn(), enregistrerActe: vi.fn(), validerActe: vi.fn(),
}));
vi.mock("../../src/donnees/circuit", () => faux);
vi.mock("../../src/donnees/conseil", () => faux);
vi.mock("../../src/donnees/suivi", () => ({ useFinances: () => null, useAgents: () => null }));
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AA" }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => ({ liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }) }));
import { aujourdhui } from "../../src/domaine/mois";
import { Conseil } from "../../src/ecrans/conseil/Conseil";
import { Decisions } from "../../src/ecrans/conseil/Decisions";
import { Delegations } from "../../src/ecrans/conseil/Delegations";
import { afficher } from "./outils";

const jour = aujourdhui();
const an = jour.slice(0, 4);
const signe = { par: "sg", parNom: "Secrétariat", le: 1 };
const pv = { id: `PV-${an}-01`, reunion: "conseil", date: `${an}-01-01`, presents: "Huit membres", decisions: "Budget adopté\nSiège loué", signe: false, ...signe };
const acte = (o = {}) => ({ id: "a1", numero: `R-${an}-01`, titre: "Plan d'action", texte: "Trois axes", date: `${an}-01-01`, strategique: true, pv: null, ...signe, ...o });
const delegation = (o = {}) => ({ id: "g1", pour: "u1", pourNom: "Secrétariat", prerogatives: ["decisions"], plafondCents: null, de: jour, a: jour, motif: "Mission", par: "p", parNom: "Présidence", president: "p", le: 1, retireeLe: null, ...o });
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
beforeEach(() => { Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset()); faux.listes = {}; });
afterEach(cleanup);

test("le secrétaire général enregistre un procès-verbal numéroté, puis joint la copie signée", async () => {
  faux.listes = { proces_verbaux: [pv] };
  afficher(<Conseil />, "secretaire_general");
  clic("Nouveau procès-verbal");
  clic("Enregistrer le projet");
  expect(screen.getByRole("alert").textContent).toContain("Écrivez les décisions.");
  ecrire("Décisions, une par ligne", "Programme adopté");
  clic("Enregistrer le projet");
  expect(faux.enregistrerPv).toHaveBeenCalledWith(expect.anything(), `PV-${an}-02`, expect.objectContaining({ decisions: "Programme adopté" }), false);
  fireEvent.change(screen.getByLabelText("Joindre la copie signée", { selector: "input" }), { target: { files: [new File(["x"], "pv.png", { type: "image/png" })] } });
  await waitFor(() => expect(faux.joindreCopie).toHaveBeenCalledWith(expect.anything(), pv, expect.any(String)));
});

test("un procès-verbal signé ne se corrige plus ; un membre du conseil le lit seulement", () => {
  faux.listes = { proces_verbaux: [{ ...pv, signe: true }] };
  const { unmount } = afficher(<Conseil />, "secretaire_general");
  expect(screen.queryByRole("button", { name: /^Corriger/ })).toBeNull();
  unmount();
  afficher(<Conseil />, "ca_lecture");
  clic(/^Lire : PV/);
  expect(screen.getByText("Siège loué")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Nouveau procès-verbal" })).toBeNull();
});

test("le directeur lit les actes, pas les procès-verbaux", () => {
  faux.listes = { proces_verbaux: [pv], actes: [acte({ strategique: false })] };
  afficher(<Conseil />, "directeur");
  expect(screen.getByText("Plan d'action")).toBeTruthy();
  expect(screen.queryByText(pv.id)).toBeNull();
});

test("le président valide ou renvoie une décision stratégique, avec un motif pour un renvoi", () => {
  faux.listes = { actes: [acte()] };
  afficher(<Decisions />, "president");
  clic(/^Renvoyer/);
  expect(screen.getByText("Indiquez le motif du renvoi.")).toBeTruthy();
  expect(faux.validerActe).not.toHaveBeenCalled();
  clic(/^Valider la décision/);
  expect(faux.validerActe).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "a1" }), true, "", { qualite: "president" });
});

test("le secrétaire général ne valide qu'avec une délégation, et jamais sa propre décision", () => {
  faux.listes = { actes: [acte()] };
  let vue = afficher(<Decisions />, "secretaire_general");
  expect(screen.queryByRole("button", { name: /^Valider la décision/ })).toBeNull();
  vue.unmount();
  faux.listes = { actes: [acte(), acte({ id: "a2", titre: "Partenariat", par: "u1" })], delegations: [delegation()] };
  vue = afficher(<Decisions />, "secretaire_general");
  clic(/^Valider la décision : Plan/);
  expect(faux.validerActe.mock.calls[0]![4]).toEqual({ qualite: "delegation", delegation: "g1" });
  expect(screen.queryByRole("button", { name: /^Valider la décision : Partenariat/ })).toBeNull();
  clic("Soumettre");
  expect(screen.getByText("Indiquez l'intitulé.")).toBeTruthy();
  ecrire("Intitulé", "Nouveau siège");
  clic("Soumettre");
  expect(faux.enregistrerActe).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ titre: "Nouveau siège", strategique: true, date: jour, numero: `R-${an}-02` }));
});

test("le président délègue par écrit, avec des dates, et retire", async () => {
  faux.listes = { annuaire: [{ id: "sg", nom: "Secrétariat", role: "secretaire_general", actif: true }], delegations: [delegation()] };
  afficher(<Delegations />, "president");
  clic("Accorder la délégation");
  expect(screen.getByRole("alert").textContent).toContain("Cochez au moins une prérogative.");
  fireEvent.click(screen.getByLabelText(/^Approuver les dépenses/));
  ecrire("Motif", "Mission à l'étranger");
  fireEvent.click(screen.getByLabelText("Je délègue expressément ces prérogatives"));
  clic("Accorder la délégation");
  await waitFor(() => expect(faux.accorderDelegation).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ pour: "sg", prerogatives: ["depenses"], plafondCents: null, confirme: true }), "Secrétariat"));
  clic("Retirer la délégation");
  await waitFor(() => expect(faux.retirerDelegation).toHaveBeenCalled());
});
