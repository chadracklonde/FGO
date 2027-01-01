import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { CartePublique } from "../../src/domaine/carte";
import { codeDuLien, type DetailDeDon, type DetailDeVersement } from "../../src/domaine/publique";
import { VerificationCarte, VerificationRecu } from "../../src/ecrans/Verification";
import { VerificationService } from "../../src/ecrans/VerificationService";

const { lirePublic, lireCopieService } = vi.hoisted(() => ({ lirePublic: vi.fn(), lireCopieService: vi.fn() }));
vi.mock("../../src/donnees/service", () => ({ lireCopieService }));
vi.mock("../../src/donnees/publique", () => ({ lirePublic }));
beforeEach(() => { lirePublic.mockReset(); });
afterEach(cleanup);
const code = "a".repeat(32);
const carte: CartePublique = { numero: "A-000012", nom: "ESSAI Amani Grâce", categorie: "Membre physique", dateAdhesion: "2025-12-15", historique: [{ mois: "2026-01", etat: "paye" }], resteCents: 1700, resteAu: "2026-12-31", active: true };

test("seuls les liens de code QR ouvrent une page publique", () => {
  expect(codeDuLien(`/c/${code}`)).toEqual({ type: "carte", code });
  expect(codeDuLien(`/r/${code}/`)).toEqual({ type: "recu", code });
  expect(codeDuLien("/r/abc")).toEqual({ type: "recu", code: "" });
  expect(codeDuLien("/cartes")).toBeNull();
  expect(codeDuLien("/")).toBeNull();
});

test("carte valable : les informations de la copie publique, et la mention de l'auteur", async () => {
  lirePublic.mockResolvedValue(carte);
  render(<VerificationCarte code={code} />);
  expect(await screen.findByText("Carte valable")).toBeTruthy();
  expect(screen.getByText("ESSAI Amani Grâce")).toBeTruthy();
  expect(screen.getByText("Cotisations 2026")).toBeTruthy();
  expect(screen.getByText("Chadrack Londe")).toBeTruthy();
  expect(lirePublic).toHaveBeenCalledWith("cartes", code);
});

test("membre mineur : ni photo, ni historique, ni reste à payer", async () => {
  lirePublic.mockResolvedValue({ nom: "PROTOTYPE Junior", numero: "B-000021", active: true });
  const { container } = render(<VerificationCarte code={code} />);
  expect(await screen.findByText(/membre mineur/)).toBeTruthy();
  expect(screen.queryByText("Reste à payer")).toBeNull();
  expect(container.querySelector(".photo-publique")).toBeNull();
});

test("carte désactivée : rien sur le membre, même si la copie en contient encore", async () => {
  lirePublic.mockResolvedValue({ ...carte, active: false });
  render(<VerificationCarte code={code} />);
  expect(await screen.findByText("Carte désactivée")).toBeTruthy();
  expect(screen.queryByText(/ESSAI/)).toBeNull();
});

test("reçu de don : numéro complet, nature et montant, sans donateur", async () => {
  lirePublic.mockResolvedValue({ numero: "A-000001", date: "2027-01-02", montant: 25000, devise: "USD", annule: false, don: "nature" });
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("DON-A-000001/2027")).toBeTruthy();
  expect(screen.getByText("Don en nature")).toBeTruthy();
  expect(screen.getByText("Valeur estimée")).toBeTruthy();
});

test("code inconnu, code mal formé et panne de réseau ne se confondent pas", async () => {
  lirePublic.mockResolvedValue(null);
  render(<VerificationCarte code={code} />);
  expect(await screen.findByText("Carte inconnue")).toBeTruthy();
  cleanup();
  lirePublic.mockReset();
  render(<VerificationCarte code="" />);
  expect(await screen.findByText("Carte inconnue")).toBeTruthy();
  expect(lirePublic).not.toHaveBeenCalled();
  cleanup();
  lirePublic.mockRejectedValue(new Error("hors ligne"));
  render(<VerificationCarte code={code} />);
  await waitFor(() => expect(screen.getByText("Vérification impossible")).toBeTruthy());
  expect(screen.queryByText("Carte inconnue")).toBeNull();
});

test("reçu : numéro, date, montant et annulation seulement", async () => {
  lirePublic.mockResolvedValue({ numero: "A-000119", date: "2026-12-05", montant: 800, devise: "USD", annule: false });
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("Reçu enregistré")).toBeTruthy();
  expect(screen.getByText("05/12/2026")).toBeTruthy();
  expect(lirePublic).toHaveBeenCalledWith("recus_publics", code);
  cleanup();
  lirePublic.mockResolvedValue({ numero: "A-000118", date: "2026-12-05", montant: 1600, devise: "USD", annule: true });
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("Reçu annulé")).toBeTruthy();
  cleanup();
  lirePublic.mockResolvedValue(null);
  render(<VerificationRecu code={code} />);
  expect(await screen.findByText("Reçu introuvable")).toBeTruthy();
});

const fondation = { lieu: "Kindu", adresse: "Avenue fictive 1", telephone: "+243 900 000 000" };
const detail: DetailDeVersement = {
  initiales: false, nom: "Essai", postnom: "Kilo", prenom: "Nadine", sexe: "Féminin", type: "personne", membre: "A-000042", annee: 2026, categorie: "Membre physique", rang: 0,
  objet: "cotisation", caisse: "caisse", taux: 2750, cents: 800, surplusCents: 0, resteCents: 200, moisCourant: "2026-12", par: "Comptable Démo", fondation,
  mois: [{ mois: "2026-11", verseCents: 500, resteCents: 0, tolere: false }, { mois: "2026-12", verseCents: 300, resteCents: 200, tolere: false }],
};
const recu = { numero: "A-000119", date: "2026-12-15", montant: 22000, devise: "CDF", annule: false };
const page = async (d: object, attendu = "Reçu enregistré") => {
  cleanup();
  lirePublic.mockResolvedValue(d);
  const { container } = render(<VerificationRecu code={code} />);
  await screen.findByText(attendu);
  return container.textContent!.replace(/[\u00a0\u202f]/g, " ");
};

test("reçu détaillé : membre, paiement, mois, enregistrement et coordonnées de la fondation", async () => {
  const t = await page({ ...recu, detail });
  for (const x of ["Reçu deMme ESSAI Kilo Nadine", "Numéro de membreA-000042/2026", "CatégorieMembre physique", "ObjetCotisation : novembre 2026, décembre 2026 (partiel)", "Somme22 000 CDF", "Mode de paiementEspèces à la caisse",
    "Taux du jour1 USD = 2 750 CDF", "Équivalent8,00 $", "Novembre 20265,00 $ · soldé", "Décembre 20263,00 $ · reste 2,00 $", "Reste dû au 31/12/20262,00 $", "Fait àKindu, le 15/12/2026", "Encaissé parComptable Démo", "AdresseAvenue fictive 1", "Téléphone+243 900 000 000"]) expect(t).toContain(x);
  expect(screen.getByRole("link", { name: /site de la fondation/ })).toBeTruthy();
});

test("adhésion avec surplus ; un mineur n'a que ses initiales", async () => {
  const t = await page({ ...recu, detail: { ...detail, objet: "adhesion", cents: 2000, surplusCents: 800, initiales: true, nom: "E", postnom: "K", prenom: "N", sexe: "" } });
  for (const x of ["Reçu deE. K. N.", "ObjetAdhésion, Membre physique et cotisations", "Équivalent28,00 $", "Adhésion20,00 $", "Cotisations8,00 $", "Reste sur l'adhésion2,00 $"]) expect(t).toContain(x);
});

test("une répartition par mois qui ne fait pas la somme versée ne s'affiche pas", async () => {
  for (const mois of [[{ ...detail.mois[0]!, verseCents: 900 }], [{ ...detail.mois[0]!, mois: "n'importe quoi" }, detail.mois[1]!]]) {
    const t = await page({ ...recu, detail: { ...detail, mois } });
    expect(t).not.toMatch(/Mois payés|Novembre|importe/);
    expect(t).toContain("ObjetCotisationSomme");
  }
});

test("reçu annulé : page courte, même si la copie garde un détail", async () => {
  const t = await page({ ...recu, annule: true, detail }, "Reçu annulé");
  expect(t).toContain("Annuléoui");
  expect(t).not.toMatch(/ESSAI|Encaissé par|Téléphone/);
});

const don: DetailDeDon = { donateur: "Entreprise Exemple", compte: "banque_cdf", taux: 2750, cents: 10000, description: "", projet: "Fournitures scolaires", bien: "", etat: "", par: "Comptable Démo", fondation };

test("don détaillé, en argent puis en nature ; un donateur anonyme le reste", async () => {
  let t = await page({ ...recu, don: "argent", detail: don });
  for (const x of ["Vérification d'un reçu de don", "Reçu deEntreprise Exemple", "DON-A-000119/2026", "Somme22 000 CDF", "Mode de paiementBanque, francs", "Équivalent100,00 $", "AffectationProjet « Fournitures scolaires »", "Enregistré parComptable Démo", "vous en remercie"]) expect(t).toContain(x);
  t = await page({ ...recu, devise: "USD", montant: 36000, don: "nature", detail: { ...don, donateur: "", compte: null, description: "Machines à coudre", bien: "A-000017", etat: "Bon", projet: "" } });
  for (const x of ["Reçu deDonateur anonyme", "DésignationMachines à coudre", "ÉtatBon", "Valeur estimée360,00 $", "INV-A-000017", "AffectationNon réservé"]) expect(t).toContain(x);
  expect(t).not.toMatch(/Mode de paiement|Taux|Quantité/);
});

test("le bouton vers le site de la fondation figure sur chaque page, quel que soit le résultat", async () => {
  const recu = { numero: "A-000119", date: "2026-12-05", montant: 800, devise: "USD", annule: false };
  const voir = async (page: ReactElement, titre: string) => {
    render(page);
    await screen.findByText(titre);
    expect(screen.getByRole("link", { name: "Aller à l'accueil du site de la fondation" }).getAttribute("href")).toBe("https://fgeorgesokanda.org");
    cleanup();
  };
  const carteLue = <VerificationCarte code={code} />, recuLu = <VerificationRecu code={code} />, serviceLu = <VerificationService code={code} />;
  for (const [page, lue, titre] of [[carteLue, carte, "Carte valable"], [carteLue, { ...carte, active: false }, "Carte désactivée"], [carteLue, null, "Carte inconnue"], [recuLu, recu, "Reçu enregistré"], [recuLu, { ...recu, don: "argent" }, "Don en argent"], [recuLu, { ...recu, annule: true }, "Reçu annulé"], [recuLu, null, "Reçu introuvable"]] as const) {
    lirePublic.mockResolvedValue(lue);
    await voir(page, titre);
  }
  for (const lue of [null, { numero: "S-001", etat: "annulee" }]) {
    lireCopieService.mockResolvedValue(lue);
    await voir(serviceLu, "Carte non valable");
  }
  lirePublic.mockRejectedValue(new Error("hors ligne"));
  lireCopieService.mockRejectedValue(new Error("hors ligne"));
  for (const page of [carteLue, recuLu, serviceLu]) await voir(page, "Vérification impossible");
});
