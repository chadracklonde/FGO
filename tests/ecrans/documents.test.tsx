import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Versement } from "../../src/domaine/versement";
import { FicheImprimee } from "../../src/ecrans/FicheImprimee";
import { Impression } from "../../src/ecrans/Impression";
import { TicketDeCaisse } from "../../src/ecrans/TicketDeCaisse";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ lirePhoto: vi.fn(), noterImpression: vi.fn(), lireImages: vi.fn(), imprimer: vi.fn(), preparerFichiers: vi.fn() }));
vi.mock("../../src/donnees/membres", async () => ({ ...faux, suivrePhoto: (await import("./photo")).suiviDePhoto((id) => faux.lirePhoto(id)) }));
vi.mock("../../src/donnees/cartes", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/impressions/fichiers", async (o) => ({ ...(await o<object>()), preparerFichiers: faux.preparerFichiers }));

const image = "data:image/png;base64,AAAA";
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); faux.lirePhoto.mockResolvedValue(null); faux.lireImages.mockResolvedValue({ signature: image, sceau: image }); localStorage.clear(); });
afterEach(cleanup);

const code = "c".repeat(32);
const cartes_membres = [{ code, membreId: "m1", active: true, delivreeLe: "2026-12-31" }];
const solde = { membres: [membre({ ancien: true })], cartes_membres };
const valide = { ...solde, validations_cartes: [{ code, par: "u1", le: 1, absenceDirecteur: false }], impressions_cartes: [{ code, le: 1, signee: true, tirages: [{ le: Date.UTC(2026, 11, 20), signee: true }] }] };
const imprime = () => faux.imprimer.mock.calls[0]![0] as HTMLElement;

test("une carte non validée s'imprime sur A4, sans proposer la signature", async () => {
  afficher(<Impression membreId="m1" />, "directeur", solde);
  expect(screen.queryByLabelText(/Apposer la signature/)).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Feuille A4 à découper" }));
  await userEvent.click(screen.getByRole("button", { name: "Imprimer" }));
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalled());
  expect(faux.imprimer.mock.calls[0]![1]).toContain("A4");
  expect(imprime().className).toContain("feuille");
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([false, false]);
  expect(faux.lireImages).not.toHaveBeenCalled();
});

test("la personne qui a validé appose sa signature, une autre non", async () => {
  afficher(<Impression membreId="m1" />, "directeur", valide);
  expect(screen.getByText("20/12/2026")).toBeTruthy();
  await userEvent.click(screen.getByLabelText(/Apposer la signature/));
  await userEvent.click(screen.getByRole("button", { name: "Imprimer" }));
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalled());
  expect(imprime().querySelectorAll(`img[src="${image}"]`)).toHaveLength(2);
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([true, true]);
  cleanup();
  afficher(<Impression membreId="m1" />, "secretaire_general", { ...valide, validations_cartes: [{ code, par: "u2", le: 1, absenceDirecteur: false }] });
  expect(screen.queryByLabelText(/Apposer la signature/)).toBeNull();
  cleanup();
  afficher(<Impression membreId="m1" />, "comptable", valide);
  expect(screen.queryByRole("button", { name: "Imprimer" })).toBeNull();
});

test("carte de membre sur Epson : recto et verso téléchargés, avec la même trace", async () => {
  const enregistrer = vi.fn();
  faux.preparerFichiers.mockRejectedValueOnce(new Error("panne")).mockResolvedValueOnce(enregistrer);
  afficher(<Impression membreId="m1" />, "directeur", valide);
  await userEvent.click(screen.getByRole("button", { name: /Epson Photo/ }));
  expect(screen.getByText(/imprimables au jet d'encre/)).toBeTruthy();
  await userEvent.click(screen.getByLabelText(/Apposer la signature/));
  await userEvent.click(screen.getByRole("button", { name: "Télécharger le recto et le verso" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Rien n'est enregistré");
  expect(faux.noterImpression).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Télécharger le recto et le verso" }));
  await waitFor(() => expect(enregistrer).toHaveBeenCalledTimes(1));
  expect(faux.preparerFichiers.mock.calls[1]![0].className).toContain("carte-faces");
  expect(faux.noterImpression.mock.calls[0]!.slice(3)).toEqual([true, true]);
  expect(faux.imprimer).not.toHaveBeenCalled();
});

test("carte de membre, impression directe : emplacement, réglage gardé, essai sans trace, recto puis verso", async () => {
  localStorage.clear();
  afficher(<Impression membreId="m1" />, "directeur", valide);
  const clic = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
  await clic(/Impression directe/);
  expect(screen.getByText(/À régler avec votre imprimante/)).toBeTruthy();
  await clic(/Les deux/);
  await clic("Emplacement 2, vers la droite");
  await clic("Emplacement 2, vers le haut");
  expect(screen.getByLabelText("Emplacement 2, décalage horizontal").textContent).toBe("+0,5 mm");
  await clic("Essai d'alignement");
  expect(imprime().querySelectorAll("text")).toHaveLength(2);
  expect(imprime().querySelector(".face")).toBeNull();
  expect(faux.noterImpression).not.toHaveBeenCalled();
  await clic("1. Imprimer le recto");
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(2));
  await clic("2. Imprimer le verso");
  await waitFor(() => expect(faux.imprimer).toHaveBeenCalledTimes(3));
  const [recto, verso] = faux.imprimer.mock.calls.slice(1).map((c) => c[0] as HTMLElement);
  expect([...recto!.querySelectorAll<HTMLElement>(".pose")].map((p) => [p.style.left, p.style.top])).toEqual([["8.6mm", "38.5mm"], ["86.5mm", "38mm"]]);
  expect(recto!.querySelector<HTMLElement>(".face.recto")!.style.transform).toContain("rotate(90deg)");
  expect(verso!.querySelector<HTMLElement>(".face.verso")!.style.transform).toContain("rotate(-90deg)");
  expect(faux.noterImpression.mock.calls.map((c) => c.slice(3))).toEqual([[false, true]]);
  cleanup();
  afficher(<Impression membreId="m1" />, "directeur", valide);
  await clic(/Impression directe/);
  await clic("Emplacement 2");
  expect(screen.getByLabelText("Emplacement 2, décalage vertical").textContent).toBe("-0,5 mm");
});

test("sur un téléphone, l'impression directe est expliquée mais fermée", async () => {
  Object.defineProperty(navigator, "userAgentData", { value: { mobile: true }, configurable: true });
  afficher(<Impression membreId="m1" />, "directeur", valide);
  await userEvent.click(screen.getByRole("button", { name: /Impression directe/ }));
  expect(screen.getByText(/depuis un ordinateur/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "1. Imprimer le recto" }) as HTMLButtonElement).disabled).toBe(true);
  Reflect.deleteProperty(navigator, "userAgentData");
});

test("une carte dont l'adhésion n'est plus soldée ne s'imprime pas", () => {
  afficher(<Impression membreId="m1" />, "directeur", { ...solde, membres: [membre()] });
  expect(screen.queryByRole("button", { name: "Imprimer" })).toBeNull();
});

test("la fiche d'adhésion s'imprime remplie ou vierge, sans la mention de l'auteur", async () => {
  afficher(<FicheImprimee membreId="m1" />, "secretaire");
  await waitFor(() => expect((screen.getByRole("button", { name: "Imprimer (A4)" }) as HTMLButtonElement).disabled).toBe(false));
  await userEvent.click(screen.getByRole("button", { name: "Imprimer (A4)" }));
  expect(imprime().textContent).toContain("EXEMPLE Kilo Nadine");
  expect(imprime().textContent).not.toContain("Chadrack");
  await userEvent.click(screen.getByRole("button", { name: "Fiche vierge" }));
  expect(screen.queryByText(/EXEMPLE/)).toBeNull();
});

test("le ticket suit la largeur du papier ; un reçu annulé ne s'imprime plus", async () => {
  const v: Versement = { id: "r1", recuId: "r1", numero: "A-000001", membreId: "m1", type: "adhesion", montant: 500, devise: "USD", taux: 2800, cents: 500, toleranceCents: 0, date: "2026-02-10", caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: "u1", encaisseParNom: "Compte Démo", codePublic: code };
  afficher(<TicketDeCaisse recuId="r1" />, "comptable", { versements: [v] });
  await userEvent.click(screen.getByRole("button", { name: "80 mm" }));
  await userEvent.click(screen.getByRole("button", { name: "Imprimer le ticket" }));
  expect(faux.imprimer.mock.calls[0]![1]).toMatch(/^size:80mm/);
  expect(imprime().style.width).toBe("72mm");
  cleanup();
  afficher(<TicketDeCaisse recuId="r1" />, "comptable", { versements: [v], annules: new Set(["r1"]) });
  expect(screen.getByText(/Ce reçu est annulé/)).toBeTruthy();
  cleanup();
  afficher(<TicketDeCaisse recuId="r1" />, "comptable", { versements: [v], carnets: [{ recuId: "r1", numeroCarnet: "1", par: "u1", photo: false }] });
  expect(screen.queryByRole("button", { name: "Imprimer le ticket" })).toBeNull();
});
