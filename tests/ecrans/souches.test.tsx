import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Role } from "../../src/domaine/roles";
import { completer, lesTaches } from "../../src/domaine/taches";
import type { Versement } from "../../src/domaine/versement";
import { Accueil } from "../../src/ecrans/Accueil";
import { Souches } from "../../src/ecrans/Souches";
import type { Magasin } from "../../src/donnees/magasin";
import { afficher } from "./outils";

const faux = vi.hoisted(() => ({ ajouterSouche: vi.fn(), lireSouche: vi.fn(), signalerEcart: vi.fn(), verifierRecu: vi.fn() }));
vi.mock("../../src/donnees/souches", () => faux);
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AAAA" }));
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); faux.lireSouche.mockResolvedValue("data:image/webp;base64,AAAA"); });
afterEach(cleanup);

const v = (recuId: string, encaissePar: string): Versement => ({
  id: recuId, recuId, numero: `A-${recuId}`, membreId: "m1", type: "cotisation", montant: 500, devise: "USD", taux: 2800, cents: 500, toleranceCents: 0,
  date: "2026-12-01", caisse: "caisse", recu: "manuel", numeroCarnet: recuId, encaissePar, encaisseParNom: "Comptable Démo", codePublic: "c",
});
const ouvrir = (role: Role, o: Partial<Magasin> = {}) => afficher(<Souches />, role, {
  versements: [v("10", "autre"), v("11", "u1"), v("12", "autre")],
  carnets: [{ recuId: "10", numeroCarnet: "10", par: "autre", photo: true }, { recuId: "11", numeroCarnet: "11", par: "u1", photo: false }, { recuId: "12", numeroCarnet: "12", par: "autre", photo: false }],
  ...o,
});
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("le directeur compare le montant avant de marquer vérifié", async () => {
  ouvrir("directeur");
  const champ = await screen.findByLabelText("Montant lu sur la souche (USD)");
  await cliquer("Marquer vérifié");
  expect(screen.getByRole("alert").textContent).toBe("Saisissez le montant lu sur la souche.");
  await userEvent.type(champ, "7");
  await cliquer("Marquer vérifié");
  expect(screen.getByRole("alert").textContent).toContain("Écart");
  expect(faux.verifierRecu).not.toHaveBeenCalled();
  await userEvent.clear(champ);
  await userEvent.type(champ, "5,00");
  await cliquer("Marquer vérifié");
  expect(faux.verifierRecu.mock.calls[0]![1]).toMatchObject({ recuId: "10" });
});

test("un écart garde le montant lu", async () => {
  ouvrir("directeur");
  await userEvent.type(await screen.findByLabelText(/Montant lu/), "7");
  await cliquer("Signaler un écart");
  expect(faux.signalerEcart.mock.calls[0]!.slice(1)).toEqual([expect.objectContaining({ recuId: "10" }), 700]);
});

test("sans la photo sous les yeux, ou sans le rôle, pas de vérification", async () => {
  faux.lireSouche.mockResolvedValue(null);
  ouvrir("directeur");
  expect(await screen.findByText(/n'est pas sur cet appareil/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Marquer vérifié" })).toBeNull();
  cleanup();
  faux.lireSouche.mockResolvedValue("data:image/webp;base64,AAAA");
  ouvrir("comptable");
  await screen.findByAltText("Souche du carnet 10");
  expect(screen.queryByRole("button", { name: "Marquer vérifié" })).toBeNull();
});

test("seule la personne qui a encaissé photographie, et elle contrôle la lisibilité", async () => {
  ouvrir("comptable");
  await cliquer("Souche manquante (2)");
  expect(screen.queryByText("Photographier la souche")).toBeNull();
  await cliquer(/Carnet 11/);
  await userEvent.upload(screen.getByLabelText("Photographier la souche"), new File(["x"], "s.png", { type: "image/png" }));
  await cliquer("Enregistrer la photo");
  expect(faux.ajouterSouche).not.toHaveBeenCalled();
  await userEvent.click(screen.getByLabelText("La photo est lisible"));
  await cliquer("Enregistrer la photo");
  expect(faux.ajouterSouche.mock.calls[0]![1]).toMatchObject({ recuId: "11" });
});

test("un remplaçant ne voit que ses souches, un secrétaire sans remplacement ne voit pas l'entrée", async () => {
  ouvrir("secretaire", { utilisateur: { uid: "u1", nom: "Démo", email: "", role: "secretaire", actif: true, remplacantJusquau: "2026-12-05" } });
  expect(screen.getByRole("button", { name: "Souche manquante (1)" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "À vérifier (0)" })).toBeTruthy();
  cleanup();
  afficher(<Accueil />, "secretaire");
  expect(screen.queryByRole("link", { name: "Souches" })).toBeNull();
  cleanup();
  afficher(<Accueil />, "directeur");
  expect(screen.getAllByRole("link", { name: "Souches" }).length).toBe(1);
  cleanup();
  ouvrir("directeur");
  expect(screen.getAllByRole("link", { name: "Souches" }).length).toBe(2);
});

test("un écart renvoie au versement, où l'annulation se demande", async () => {
  ouvrir("comptable", { ecarts: [{ recuId: "10", le: 0, absenceDirecteur: false }] });
  await cliquer("Écarts (1)");
  expect(screen.getByRole("link", { name: "Ouvrir le versement" }).getAttribute("href")).toBe("/versements?q=A-10");
});

test("l'accueil signale l'écart au comptable et ne le laisse pas à vérifier", () => {
  const o = { versements: [v("10", "autre")], carnets: [{ recuId: "10", numeroCarnet: "10", par: "autre", photo: true }], ecarts: [{ recuId: "10", le: 0, absenceDirecteur: false }] };
  const accueil = (role: Role) => lesTaches({ utilisateur: { uid: "u1", nom: "", email: "", role, actif: true, remplacantJusquau: null }, jour: "2026-12-10", seuils: { usd: 30000 }, sources: completer({}), fiches: { membres: [], annulations: [], approbations: [], refus_annulations: [], annules: new Set(), verifications: [], cartes_membres: [], validations_cartes: [], adhesionSoldee: () => false, ...o } });
  expect(accueil("comptable").map((t) => [t.titre, t.n])).toEqual([["Écarts de souche signalés", 1]]);
  expect(accueil("directeur")).toEqual([]);
});
