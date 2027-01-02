import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Saisie } from "../../src/donnees/rejets";
import { Compte } from "../../src/ecrans/Compte";
import { MotDePasseOublie } from "../../src/ecrans/MotDePasseOublie";
import { Refusees } from "../../src/ecrans/Refusees";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ envoyerAvantDeSortir: vi.fn(), envoyerLien: vi.fn(), changerMotDePasse: vi.fn(), seDeconnecter: vi.fn(), renvoyerVersement: vi.fn(), renvoyerFiche: vi.fn(), abandonnerSaisie: vi.fn() }));
vi.mock("../../src/donnees/compte", () => faux);
vi.mock("../../src/donnees/reprise", () => faux);
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset().mockResolvedValue(undefined)); });
afterEach(cleanup);
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("mot de passe oublié : adresse de la fondation exigée, réponse identique que le compte existe ou non", async () => {
  render(<MotDePasseOublie />);
  await userEvent.type(screen.getByLabelText("Adresse de la fondation"), "x@ailleurs.org");
  await cliquer("Envoyer le lien");
  expect(screen.getByRole("alert").textContent).toContain("@exemple.org");
  expect(faux.envoyerLien).not.toHaveBeenCalled();
  await userEvent.clear(screen.getByLabelText("Adresse de la fondation"));
  await userEvent.type(screen.getByLabelText("Adresse de la fondation"), "demo@exemple.org");
  await cliquer("Envoyer le lien");
  expect(faux.envoyerLien).toHaveBeenCalledWith("demo@exemple.org");
  expect((await screen.findByRole("status")).textContent).toContain("Si un compte existe");
});

test("le nouveau mot de passe est contrôlé avant l'envoi", async () => {
  afficher(<Compte />, "comptable");
  await cliquer("Changer le mot de passe");
  expect(screen.getByRole("alert").textContent).toBe("Saisissez le mot de passe actuel.");
  await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "ancien-mdp");
  await userEvent.type(screen.getByLabelText(/^Nouveau mot de passe/), "nouveau-mdp");
  await userEvent.type(screen.getByLabelText(/^Confirmer/), "autre-mdp");
  await cliquer("Changer le mot de passe");
  expect(screen.getByRole("alert").textContent).toContain("diffèrent");
  await userEvent.clear(screen.getByLabelText(/^Confirmer/));
  await userEvent.type(screen.getByLabelText(/^Confirmer/), "nouveau-mdp");
  await cliquer("Changer le mot de passe");
  expect(faux.changerMotDePasse).toHaveBeenCalledWith("ancien-mdp", "nouveau-mdp");
  expect(await screen.findByText("Mot de passe changé.")).toBeTruthy();
});

const refusee: Saisie = {
  id: "j1", uid: "u1", resume: "Versement A-000001", action: "versement", objet: "versements/r1", etat: "refusee", motif: "Refusée par les règles d'accès.", creeLe: "2026-12-30T14:05:00Z",
  donnees: { membreId: "m1", nature: "cotisation", montant: 500, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-30", caisse: "caisse", recu: "manuel", numeroCarnet: "12", recuId: "r1", numero: "A-000001", codePublic: "c" },
};

test("se déconnecter avec des saisies en attente demande une confirmation", async () => {
  afficher(<Compte />, "comptable", { saisies: [{ ...refusee, etat: "attente" }] });
  const boutons = () => screen.getAllByRole("button", { name: "Se déconnecter" });
  await userEvent.click(boutons().at(-1)!);
  expect(faux.seDeconnecter).not.toHaveBeenCalled();
  await cliquer("Se déconnecter quand même");
  expect(faux.seDeconnecter).toHaveBeenCalledTimes(1);
});

test("la chargée genre : l'envoi est attendu, puis la perte annoncée avant d'effacer la copie", async () => {
  faux.envoyerAvantDeSortir.mockResolvedValue(1);
  afficher(<Compte />, "chargee_genre", { saisies: [{ ...refusee, etat: "attente" }] });
  await userEvent.click(screen.getAllByRole("button", { name: "Se déconnecter" }).at(-1)!);
  expect(screen.getByText(/ce qui n'est pas envoyé sera perdu/)).toBeTruthy();
  expect(faux.seDeconnecter).not.toHaveBeenCalled();
  await cliquer("Se déconnecter quand même");
  expect(faux.seDeconnecter).toHaveBeenCalledWith("u1");
});

test("une saisie refusée se corrige puis se renvoie", async () => {
  afficher(<Refusees />, "comptable", { membres: [membre({ ancien: true })], saisies: [refusee], carnets: [{ recuId: "r2", numeroCarnet: "12", par: "u2", photo: true }] });
  expect(screen.getByText(/1 saisie refusée à traiter/)).toBeTruthy();
  expect(screen.getByText(/Le numéro de carnet 12 est déjà enregistré/)).toBeTruthy();
  await cliquer("Corriger");
  await cliquer("Renvoyer");
  expect(screen.getByRole("alert").textContent).toBe("Corrigez la valeur avant de renvoyer.");
  await userEvent.clear(screen.getByLabelText("Numéro du reçu du carnet"));
  await userEvent.type(screen.getByLabelText("Numéro du reçu du carnet"), "13");
  await cliquer("Renvoyer");
  expect(faux.renvoyerVersement.mock.calls[0]![2]).toMatchObject({ recuId: "r1", numero: "A-000001", numeroCarnet: "13", montant: 500 });
});

test("l'abandon se confirme", async () => {
  afficher(<Refusees />, "comptable", { membres: [membre()], saisies: [refusee] });
  await cliquer("Abandonner");
  expect(faux.abandonnerSaisie).not.toHaveBeenCalled();
  await cliquer("Confirmer l'abandon");
  expect(faux.abandonnerSaisie).toHaveBeenCalledWith("u1", refusee);
});
