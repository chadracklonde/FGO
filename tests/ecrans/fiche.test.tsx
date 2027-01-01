import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import type { Role } from "../../src/domaine/roles";
import type { Magasin } from "../../src/donnees/magasin";
import { Fiche } from "../../src/ecrans/Fiche";
import { Membres } from "../../src/ecrans/Membres";
import { afficher, membre } from "./outils";

const faux = vi.hoisted(() => ({ lirePhoto: vi.fn(), preparerCarte: vi.fn() }));
vi.mock("../../src/donnees/membres", async () => ({ ...faux, suivrePhoto: (await import("./photo")).suiviDePhoto((id) => faux.lirePhoto(id)) }));
vi.mock("../../src/donnees/cartes", () => faux);
beforeEach(() => { Object.values(faux).forEach((f) => f.mockReset()); faux.lirePhoto.mockResolvedValue(null); });
afterEach(cleanup);

const mois = moisDe(aujourdhui());
const ancien = (o = {}) => membre({ ancien: true, dateAdhesion: "2024-01-05", premierMoisDu: ajouterMois(mois, -3), ...o });
const carte = { code: "c".repeat(32), membreId: "m1", active: true, delivreeLe: "2026-12-18" };
const ouvrir = (role: Role, o: Partial<Magasin> = {}) => afficher(<Fiche membreId="m1" />, role, { membres: [ancien()], ...o });
const bouton = (nom: string | RegExp) => screen.queryByRole("button", { name: nom });
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("les actions de la fiche suivent le rôle", () => {
  for (const [role, encaisse, modifie, prepare] of [["ca_lecture", 0, 0, 0], ["comptable", 1, 0, 1], ["secretaire", 0, 1, 1], ["directeur", 0, 0, 1], ["superadmin", 1, 1, 1]] as const) {
    ouvrir(role);
    expect(within(screen.getByRole("main")).queryAllByRole("link", { name: "Encaisser" }).length, role).toBe(encaisse);
    expect(screen.queryAllByRole("link", { name: "Modifier" }).length, role).toBe(modifie);
    expect(screen.queryAllByRole("link", { name: "Exemption de cotisation" }).length, role).toBe(role === "directeur" ? 1 : 0);
    expect(!!bouton("Préparer la carte"), role).toBe(!!prepare);
    cleanup();
  }
});

test("la fiche annonce l'exemption et le changement de catégorie prévu", () => {
  ouvrir("comptable", { membres: [ancien({ exemptions: [{ de: mois, a: null }], categories: [{ categorieId: "physique", depuis: "2026-01" }, { categorieId: "simple", depuis: ajouterMois(mois, 1) }] })] });
  expect(screen.getByText(/Exempté de cotisation à partir/)).toBeTruthy();
  expect(screen.getByText(/^Membre simple à partir/)).toBeTruthy();
});

test("la carte se prépare plus tard, une fois l'adhésion soldée", async () => {
  ouvrir("secretaire");
  await cliquer("Préparer la carte");
  expect(faux.preparerCarte).toHaveBeenCalledTimes(1);
  cleanup();
  ouvrir("secretaire", { membres: [membre()] });
  expect(bouton("Préparer la carte")).toBeNull();
  cleanup();
  ouvrir("secretaire", { carteActive: () => carte });
  expect(bouton("Préparer la carte")).toBeNull();
  expect(screen.getByText("Préparée le 18/12/2026, à valider")).toBeTruthy();
  cleanup();
  ouvrir("secretaire", { membres: [ancien({ statut: "suspendu" })] });
  expect(bouton("Préparer la carte")).toBeNull();
});

test("l'aperçu de la carte s'affiche même sans adhésion soldée, barré, sans code QR ni signature ni impression", () => {
  const { container } = ouvrir("superadmin", { membres: [membre()] });
  const apercu = container.querySelector(".apercu-carte")!;
  expect(apercu.querySelectorAll(".face").length).toBe(2);
  expect([...apercu.querySelectorAll(".filigrane")].map((x) => x.textContent)).toEqual(["APERÇU, non valable", "APERÇU, non valable"]);
  expect(apercu.querySelector(".qr")).toBeNull();
  expect(apercu.textContent).not.toMatch(/Scanner|Délivrée/);
  expect(apercu.textContent).toContain("N° A-000001");
  expect(within(screen.getByRole("region", { name: "Aperçu de la carte" })).getByText("Reste à payer").nextSibling?.textContent).toBe("5,00 $");
  expect(bouton(/Imprimer/)).toBeNull();
});

test("la liste des membres ouvre la fiche ; un membre inconnu est signalé", () => {
  afficher(<Membres />, "ca_lecture");
  expect(screen.getAllByRole("link", { name: /EXEMPLE Kilo Nadine/ })[0]!.getAttribute("href")).toBe("/fiche?membre=m1");
  cleanup();
  afficher(<Fiche membreId="x" />, "comptable");
  expect(screen.getByText(/Membre introuvable/)).toBeTruthy();
});

test("une photo qui n'est pas encore là est annoncée, au lieu de passer pour absente", async () => {
  faux.lirePhoto.mockReturnValue(new Promise(() => {}));
  ouvrir("secretaire");
  expect(screen.getByText("Chargement…")).toBeTruthy();
  cleanup();
  faux.lirePhoto.mockRejectedValue(new Error("hors ligne"));
  ouvrir("secretaire");
  expect(await screen.findByText(/La photo n'est pas sur cet appareil/)).toBeTruthy();
  cleanup();
  faux.lirePhoto.mockResolvedValue("data:image/webp;base64,AAAA");
  ouvrir("secretaire");
  expect(await screen.findByAltText("Photo du membre")).toBeTruthy();
});

test("à côté de l'aperçu, une adhésion soldée avec des cotisations dues le dit", () => {
  ouvrir("comptable");
  const apercu = screen.getByRole("region", { name: "Aperçu de la carte" });
  expect(apercu.textContent).toContain("L'adhésion est soldée ; il reste des cotisations à payer.");
});
