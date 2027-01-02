import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import { Accueil } from "../../src/ecrans/Accueil";
import { Adhesion } from "../../src/ecrans/Adhesion";
import { Encaisser } from "../../src/ecrans/Encaisser";
import { Membres } from "../../src/ecrans/Membres";
import { Carte } from "../../src/impressions/Carte";
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import { afficher, membre } from "./outils";

const { encaisser, passerAuCarnet, creerMembre } = vi.hoisted(() => ({ encaisser: vi.fn(), passerAuCarnet: vi.fn(), creerMembre: vi.fn() }));
vi.mock("../../src/donnees/appareil", () => ({ lireAppareil: () => ({ serie: "A", recu: 0, membre: 0 }), enregistrerAppareil: vi.fn(), prochainNumero: vi.fn() }));
vi.mock("../../src/donnees/versements", () => ({ encaisser }));
vi.mock("../../src/donnees/souches", () => ({ passerAuCarnet, ajouterSouche: vi.fn() }));
vi.mock("../../src/donnees/membres", () => ({ creerMembre, lirePhoto: vi.fn() }));

beforeEach(() => {
  window.scrollTo = vi.fn();
  encaisser.mockReset().mockReturnValue({ recuId: "r1", numero: "A-000001", codePublic: "c".repeat(32), versements: [] });
  passerAuCarnet.mockReset();
  creerMembre.mockReset();
});
afterEach(cleanup);

const ancien = (premierMoisDu = ajouterMois(moisDe(aujourdhui()), -3)) => membre({ ancien: true, premierMoisDu });
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
async function saisir(somme: string, taux = "2800") {
  await userEvent.type(screen.getByLabelText("Somme reçue"), somme);
  await userEvent.type(screen.getByLabelText(/Taux du jour/), taux);
}

test("chaque écran porte la mention, et la carte ne la porte pas", () => {
  for (const ecran of [<Accueil />, <Membres />, <Adhesion />, <Encaisser membreId="m1" />]) {
    const { container } = afficher(ecran, "superadmin");
    expect(container.querySelector("footer")?.textContent).toBe("Made with love in DRC by Chadrack Londe");
    cleanup();
  }
  const { container } = afficher(<Carte membre={membre()} association={ASSOCIATION_DE_DEPART} categorie="Membre physique" code="abc" delivreeLe="2026-12-31" photo={null} />, "superadmin");
  expect(container.textContent).not.toContain("Chadrack");
  expect(container.textContent).toContain("N° A-000001");
});

test("les actions suivent le rôle", () => {
  afficher(<Accueil />, "ca_lecture");
  expect(screen.queryByRole("link", { name: "Nouvelle adhésion" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Encaisser une cotisation" })).toBeNull();
  cleanup();
  afficher(<Encaisser membreId="m1" />, "secretaire");
  expect(screen.getByText("Votre rôle ne permet pas d'encaisser.")).toBeTruthy();
});

test("un appareil jamais synchronisé n'encaisse pas", () => {
  afficher(<Encaisser membreId="m1" />, "comptable", { complet: false });
  expect(screen.queryByLabelText("Somme reçue")).toBeNull();
});

test("le taux doit être confirmé avant d'enregistrer", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable", { membres: [ancien()] });
  await saisir("5");
  await cliquer("Enregistrer le versement");
  expect(screen.getByRole("alert").textContent).toBe("Cochez « Je confirme ce taux ».");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Enregistrer le versement");
  expect(screen.getByText("Voulez-vous un reçu électronique ?")).toBeTruthy();
  expect(encaisser).not.toHaveBeenCalled();
});

test("le reçu électronique enregistre une seule fois, puis peut passer au carnet", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable", { membres: [ancien()] });
  await saisir("5");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Enregistrer le versement");
  await cliquer("Oui, reçu électronique");
  expect(screen.getByText("Reçu n° A-000001")).toBeTruthy();
  await cliquer(/Impression impossible/);
  await userEvent.type(screen.getByLabelText("Numéro du reçu du carnet"), "12");
  await cliquer("Enregistrer sans photo");
  expect(encaisser).toHaveBeenCalledTimes(1);
  expect(encaisser.mock.calls[0]![2]).toMatchObject({ nature: "cotisation", montant: 500, devise: "USD", recu: "electronique" });
  expect(passerAuCarnet.mock.calls[0]!.slice(1)).toEqual([expect.objectContaining({ recuId: "r1" }), "12", null]);
});

test("le reçu du carnet n'enregistre rien avant la validation et refuse un doublon", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable", { membres: [ancien()], carnets: [{ recuId: "x", numeroCarnet: "0012", par: "u1", photo: true }] });
  await saisir("5");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Enregistrer le versement");
  await cliquer("Non, reçu du carnet");
  expect(encaisser).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Numéro du reçu du carnet"), "12");
  await cliquer("Enregistrer sans photo");
  expect(encaisser).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Numéro du reçu du carnet"), "3");
  await cliquer("Enregistrer sans photo");
  expect(encaisser.mock.calls[0]![2]).toMatchObject({ recu: "manuel", numeroCarnet: "123" });
});

test("l'adhésion se paie avant les cotisations", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable");
  await cliquer("Cotisation");
  expect(screen.getByText(/n'est pas encore payée/)).toBeTruthy();
  expect(screen.queryByLabelText("Somme reçue")).toBeNull();
});

test("la fiche incomplète est refusée, un mineur est signalé", async () => {
  afficher(<Adhesion />, "secretaire");
  await cliquer("Enregistrer la fiche");
  expect(screen.getByRole("alert").textContent).toContain("la catégorie");
  expect(creerMembre).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Date de naissance"), ajouterMois(moisDe(aujourdhui()), -120) + "-01");
  expect(screen.getByText(/Personne mineure/)).toBeTruthy();
});

test("la liste cherche et compte les membres", async () => {
  afficher(<Membres />, "comptable", { membres: [membre(), membre({ id: "m2", nom: "Démo", numero: "A-000002" })] });
  expect(screen.getByRole("status").textContent).toBe("2 membres affichés sur 2");
  await userEvent.type(screen.getByLabelText("Rechercher"), "demo");
  expect(screen.getByRole("status").textContent).toBe("1 membre affiché sur 2");
  expect(within(screen.getByRole("table")).getByRole("link", { name: "Encaisser" }).getAttribute("href")).toBe("/encaisser?membre=m2");
});

test("adhésion : le secrétaire distingue un membre d'avant la mise en service et saisit ce qu'il a déjà payé", async () => {
  afficher(<Adhesion />, "secretaire", { association: { ...ASSOCIATION_DE_DEPART, miseEnService: aujourdhui() } });
  expect(screen.queryByLabelText(/Adhésion déjà payée/)).toBeNull();
  await userEvent.click(screen.getByLabelText(/déjà enregistré avant la mise en service/));
  await userEvent.type(screen.getByLabelText(/Adhésion déjà payée/), "3");
  expect(screen.getByText("3,00 $")).toBeTruthy();
  await cliquer("Enregistrer la fiche");
  expect(screen.getByRole("alert").textContent).toContain("une date d'adhésion antérieure au");
});

test("aucun ancien membre tant que la mise en service n'est pas réglée", () => {
  afficher(<Adhesion />, "secretaire");
  expect((screen.getByLabelText(/déjà enregistré avant la mise en service/) as HTMLInputElement).disabled).toBe(true);
  expect(screen.getByText(/L'administrateur technique doit d'abord régler la date de mise en service/)).toBeTruthy();
});

test("choisir le membre : par nom, numéro ou téléphone, sans passer par la liste", async () => {
  afficher(<Encaisser membreId={null} />, "comptable", { membres: [membre(), membre({ id: "m2", nom: "Démo", numero: "A-000002", telephone: "+243 900 000 222" })] });
  const champ = screen.getByLabelText("Nom, numéro ou téléphone");
  for (const t of ["demo nadine", "000002", "0900 000 222"]) {
    await userEvent.clear(champ);
    await userEvent.type(champ, t);
    expect([t, screen.getAllByRole("button", { name: /A-00000/ }).length]).toEqual([t, 1]);
  }
  await cliquer(/A-000002/);
  expect(location.pathname + location.search).toBe("/encaisser?membre=m2");
});

test("changer de devise vide toujours le montant : 2 500 francs ne deviennent pas 2 500 dollars", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable", { membres: [ancien()] });
  await cliquer("CDF");
  await saisir("2500");
  const somme = () => (screen.getByLabelText("Somme reçue") as HTMLInputElement).value;
  expect(somme()).toBe("2500");
  await cliquer("USD");
  expect(somme()).toBe("");
  await userEvent.type(screen.getByLabelText("Somme reçue"), "5");
  await cliquer("CDF");
  expect(somme()).toBe("");
});

test("le taux est exigé même pour un versement en dollars", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable", { membres: [ancien()] });
  await userEvent.type(screen.getByLabelText("Somme reçue"), "5");
  await cliquer("Enregistrer le versement");
  expect(screen.getByRole("alert").textContent).toBe("Saisissez la somme reçue et le taux.");
  expect(screen.queryByText("Voulez-vous un reçu électronique ?")).toBeNull();
});

test("après l'enregistrement, l'ancien formulaire ne laisse plus croire que rien n'est payé", async () => {
  afficher(<Encaisser membreId="m1" />, "comptable");
  await saisir("5");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Enregistrer le versement");
  await cliquer("Oui, reçu électronique");
  expect(screen.queryByText("Déjà versé")).toBeNull();
  expect(screen.queryByText("Reste dû sur l'adhésion")).toBeNull();
  screen.getByText(/^Versement enregistré : 5,00 \$, reçu A-000001/);
});

test("quitter l'étape du carnet pose la question", async () => {
  const question = vi.spyOn(window, "confirm").mockReturnValue(false);
  history.replaceState(null, "", "/encaisser?membre=m1");
  afficher(<Encaisser membreId="m1" />, "comptable", { membres: [ancien()] });
  await saisir("5");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Enregistrer le versement");
  await cliquer("Non, reçu du carnet");
  await userEvent.click(screen.getByRole("link", { name: "Changer de membre" }));
  expect(question).toHaveBeenCalledTimes(1);
  expect(location.pathname + location.search).toBe("/encaisser?membre=m1");
  question.mockRestore();
});
