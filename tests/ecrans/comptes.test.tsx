import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({
  f: null as unknown, decider: vi.fn(), donnerAvis: vi.fn(), ouvrirCompte: vi.fn(), renommerCompte: vi.fn(), fermerCompte: vi.fn(async () => {}), recetteDirecte: vi.fn(), demanderVirement: vi.fn(), demanderReversement: vi.fn(), executerVirement: vi.fn(() => () => {}),
  payerDepense: vi.fn(), ajouterPiece: vi.fn(), lirePiece: vi.fn(), telecharger: vi.fn(), imprimer: vi.fn(),
}));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (x: boolean) => (x ? faux.f : null), useAgents: () => null }));
vi.mock("../../src/donnees/circuit", () => faux);
vi.mock("../../src/donnees/comptes-speciaux", () => faux);
vi.mock("../../src/donnees/depenses", () => faux);
vi.mock("../../src/composants/partage", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AA" }));
vi.mock("../../src/donnees/reglages", () => ({ enregistrerParametre: vi.fn(), useParametre: (_: string, lire: (d: object) => unknown) => lire({}) }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string) => ({ liste: nom === "projets" ? [{ id: "p1", nom: "Projet essai" }, { id: "p2", nom: "Autre projet" }] : [], erreur: false }) }));
import type { CompteId } from "../../src/domaine/comptes";
import type { CompteSpecial, Virement } from "../../src/domaine/comptes-speciaux";
import type { Depense } from "../../src/domaine/depenses";
import type { Role } from "../../src/domaine/roles";
import { Comptes } from "../../src/ecrans/finances/Comptes";
import type { Magasin } from "../../src/donnees/magasin";
import { afficher } from "./outils";
import { ecriture, finances } from "./outils-lot2";

const A = "banque_usd_aaaaaaaaaaaaaaaaaaaa" as CompteId;
const B = "banque_usd_bbbbbbbbbbbbbbbbbbbb" as CompteId;
const special = (o: Partial<CompteSpecial> = {}): CompteSpecial => ({ id: A, nom: "Fonds essai", cle: "fonds-essai", projetId: "p1", fermeLe: null, par: "u9", parNom: "Comptable Démo", le: 1, ...o });
const virement = (o: Partial<Virement> = {}): Virement => ({ id: "v1", de: "banque_usd", vers: A, montant: 20000, taux: 2800, par: "u9", parNom: "Comptable Démo", le: 1, ...o });
const accord = (id: string, approuve = true, motif = "") => ({ id, approuve, motif, qualite: "directeur" as const, par: "u2", parNom: "Directeur Démo", le: 2 });
const depense = (o: Partial<Depense> = {}): Depense => ({ id: "d1", numero: "A-000001", rubrique: "fournitures", libelle: "Cahiers", beneficiaire: "", date: "2026-12-20", montant: 10000, devise: "USD", taux: 2800, cents: 10000, saisiPar: "u9", saisiParNom: "Comptable Démo", creeLe: 1, ...o });
const ouvrir = (role: Role, o: Parameters<typeof finances>[0] = {}, m: Partial<Magasin> = {}) => {
  faux.f = finances({ ecritures: [ecriture({ montant: 50000 }), ecriture({ id: "e2", compte: A, montant: 15000, cents: 15000 })], comptes_speciaux: [special()], decisions_comptes: [accord(A)], ...o });
  afficher(<Comptes />, role, m);
};
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
const alerte = () => screen.getByRole("alert").textContent;
beforeEach(() => Object.values(faux).forEach((x) => typeof x === "function" && (x as ReturnType<typeof vi.fn>).mockClear()));
afterEach(cleanup);

test("situation générale : part réservée, somme bloquée, disponible et exports", () => {
  ouvrir("tresorier", { virements: [virement()] });
  const lignes = within(screen.getAllByRole("table")[0]!).getAllByRole("row").map((r) => r.textContent!.replace(/\s/g, " "));
  expect(lignes.find((l) => l.startsWith("Total"))).toContain("650,00 $");
  expect(lignes.find((l) => l.includes("réservé)"))).toContain("150,00 $");
  expect(lignes.find((l) => l.includes("bloqué)"))).toContain("200,00 $");
  expect(lignes.find((l) => l.startsWith("Disponible"))).toContain("300,00 $");
  expect(screen.getAllByText(/Au dernier taux saisi : 1 \$ = .*le 10\/12\/2026/).length).toBeGreaterThan(0);
  expect(screen.getByText("Consultation seule.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Renommer|Approuver|Ouvrir un compte/ })).toBeNull();
  clic("Exporter en tableur");
  expect(faux.telecharger.mock.calls[0]![1]).toContain("Fonds essai;150");
  clic("Exporter en PDF");
  expect(faux.imprimer).toHaveBeenCalledOnce();
});

test("le secrétaire administratif n'y a pas accès", () => {
  ouvrir("secretaire");
  expect(screen.getByText(/Votre rôle ne donne pas accès/)).toBeTruthy();
});

test("ouverture : nom unique, puis demande au Directeur exécutif", () => {
  ouvrir("comptable");
  clic("Ouvrir un compte");
  clic("Envoyer au Directeur exécutif");
  expect(alerte()).toBe("Indiquez un nom.");
  ecrire("Nom du compte", "FONDS ESSAI");
  clic("Envoyer au Directeur exécutif");
  expect(alerte()).toBe("Ce nom est déjà pris.");
  ecrire("Nom du compte", "Fonds neuf");
  ecrire("Type", "mobile"); ecrire("Devise", "CDF"); ecrire(/Projet concerné/, "p2");
  clic("Envoyer au Directeur exécutif");
  expect(faux.ouvrirCompte.mock.calls[0]!.slice(1)).toEqual([{ nom: "Fonds neuf", lieu: "mobile", devise: "CDF", projetId: "p2" }]);
});

test("le Directeur exécutif approuve ou rejette avec un motif, sans transmettre au Président", () => {
  ouvrir("directeur", { decisions_comptes: [], ecritures: [] });
  expect(screen.getByText("1 compte attend l'approbation du Directeur exécutif.")).toBeTruthy();
  expect(screen.getByText("Aucune écriture")).toBeTruthy();
  expect(screen.queryByText(/Transmettre/)).toBeNull();
  clic("Rejeter le compte");
  expect(alerte()).toBe("Écrivez le motif.");
  ecrire(/^Motif/, "Pas utile");
  clic("Rejeter le compte");
  expect(faux.decider.mock.calls[0]!.slice(1, 4)).toEqual([expect.objectContaining({ genre: "comptes_speciaux", id: A }), false, "Pas utile"]);
});

test("virement : revérifié à l'approbation, sur le solde et avec internet", () => {
  ouvrir("directeur", { virements: [virement(), virement({ id: "v2", montant: 40000 })] });
  // Les deux ensemble dépassent le solde : chacun reste possible seul.
  fireEvent.click(screen.getAllByRole("button", { name: "Approuver le virement" })[0]!);
  expect(faux.decider.mock.calls[0]!.slice(1, 3)).toEqual([expect.objectContaining({ genre: "virements", id: "v1" }), true]);
  cleanup();
  // Le premier est parti : le second ne passe plus.
  ouvrir("directeur", { virements: [virement(), virement({ id: "v2", montant: 40000 })], decisions_virements: [accord("v1")], mouvements: [{ id: "v1", type: "virement", de: "banque_usd", vers: A, montantDe: 20000, montantVers: 20000, taux: 2800, date: "2026-12-12", annee: 2026, libelle: "", saisiPar: "u9", creeLe: 3 }] });
  clic("Approuver le virement");
  expect(alerte()).toBe("Solde insuffisant sur le compte d'origine.");
  cleanup();
  ouvrir("directeur", { virements: [virement()] }, { enLigne: false });
  clic("Approuver le virement");
  expect(alerte()).toMatch(/demande internet/);
  ecrire(/^Motif/, "Plus tard");
  clic("Rejeter le virement");
  expect(faux.decider).toHaveBeenCalledTimes(2);
});

test("alimenter : virement limité à la somme disponible", () => {
  ouvrir("comptable", { virements: [virement({ montant: 45000 })] });
  clic("Alimenter");
  ecrire("Compte spécial", A);
  clic("Virement depuis un compte général");
  ecrire(/Compte général d'origine/, "banque_usd");
  ecrire(/^Montant/, "60");
  fireEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  clic("Envoyer au Directeur exécutif");
  expect(alerte()).toBe("Solde insuffisant sur le compte d'origine.");
  ecrire(/^Montant/, "50");
  clic("Envoyer au Directeur exécutif");
  expect(faux.demanderVirement.mock.calls[0]!.slice(1)).toEqual([{ de: "banque_usd", vers: A, montant: 5000, taux: 2800 }]);
});

test("alimenter : une recette directe demande provenance, montant et justificatif", async () => {
  ouvrir("comptable");
  clic("Alimenter");
  clic("Enregistrer la recette");
  expect(alerte()).toBe("Choisissez le compte spécial.");
  ecrire("Compte spécial", A);
  fireEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  clic("Enregistrer la recette");
  expect(alerte()).toBe("Indiquez la provenance. Indiquez le montant. Photographiez le justificatif.");
  ecrire(/Provenance/, "Versement essai"); ecrire(/^Montant/, "120");
  clic("Enregistrer la recette");
  expect(alerte()).toBe("Photographiez le justificatif.");
  fireEvent.change(screen.getByLabelText("Photographier le justificatif"), { target: { files: [new File(["x"], "x.png", { type: "image/png" })] } });
  await screen.findByText("Justificatif photographié.");
  clic("Enregistrer la recette");
  expect(faux.recetteDirecte.mock.calls[0]!.slice(1)).toEqual([expect.objectContaining({ compte: A, montant: 12000, libelle: "Versement essai", rubrique: "autre_recette" }), "data:image/webp;base64,AA"]);
});

test("payer : comptes de même devise et du projet, solde disponible seulement", () => {
  const o = { depenses: [depense({ projetId: "p1" }), depense({ id: "d2", numero: "A-000002", libelle: "Essence", montant: 48000, cents: 48000 })], decisions_depenses: [accord("d1"), accord("d2")], virements: [virement({ montant: 5000 })], comptes_speciaux: [special(), special({ id: B, nom: "Fonds libre", cle: "fonds-libre", projetId: null })], decisions_comptes: [accord(A), accord(B)] };
  ouvrir("comptable", o);
  clic("Payer une dépense");
  fireEvent.click(screen.getByLabelText(/Essence/));
  const comptes = () => [...(screen.getByLabelText("Compte de paiement") as HTMLSelectElement).options].map((x) => x.value);
  expect(comptes()).toEqual(["caisse_usd", "banque_usd", "mobile_usd", B]);
  ecrire("Compte de paiement", "banque_usd");
  expect(screen.getByText(/bloqués par un virement en attente/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  clic("Enregistrer le paiement");
  expect(alerte()).toBe("Solde insuffisant sur ce compte.");
  fireEvent.click(screen.getByLabelText(/Cahiers/));
  expect(comptes()).toContain(A);
  ecrire("Compte de paiement", A);
  fireEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  clic("Enregistrer le paiement");
  expect(faux.payerDepense.mock.calls[0]![2]).toMatchObject({ compte: A });
});

test("renommer à tout moment ; fermer à zéro seulement", async () => {
  ouvrir("comptable");
  expect((screen.getByRole("button", { name: /Fermer le compte/ }) as HTMLButtonElement).disabled).toBe(true);
  clic(/Renommer/);
  ecrire("Nouveau nom", "Fonds renommé");
  clic("Enregistrer le nom");
  expect(faux.renommerCompte.mock.calls[0]![2]).toBe("Fonds renommé");
  cleanup();
  ouvrir("comptable", { ecritures: [ecriture()], virements: [virement()] });
  expect((screen.getByRole("button", { name: /Fermer le compte/ }) as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  ouvrir("comptable", { ecritures: [ecriture()] });
  clic(/Fermer le compte/);
  clic("Confirmer la fermeture");
  await waitFor(() => expect(faux.fermerCompte).toHaveBeenCalledOnce());
});

test("reverser : reste proposé, motif, et accord du bailleur pour un compte de projet", () => {
  ouvrir("comptable");
  clic("Reverser le reste");
  ecrire("Compte spécial", A);
  expect((screen.getByLabelText(/^Montant/) as HTMLInputElement).value).toBe("150,00");
  expect(screen.getByText(/suppose l'accord du bailleur/)).toBeTruthy();
  ecrire(/Compte général qui reçoit/, "banque_usd");
  ecrire("Motif", "Fin du projet");
  fireEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  clic("Envoyer au Directeur exécutif");
  expect(alerte()).toBe("Joignez l'accord du bailleur, ou indiquez sa référence.");
  ecrire(/^Accord du bailleur/, "Lettre du 10 décembre");
  clic("Envoyer au Directeur exécutif");
  expect(faux.demanderReversement.mock.calls[0]!.slice(1)).toEqual([expect.objectContaining({ de: A, vers: "banque_usd", montant: 15000, taux: 2800, motif: "Fin du projet", accord: "Lettre du 10 décembre", projetId: "p1" }), null]);
});

test("reversement en attente : somme bloquée, compte impossible à fermer, décision du Directeur exécutif", () => {
  const r = virement({ id: "r1", de: A, vers: "banque_usd", montant: 15000, motif: "Fin du projet", accord: "Lettre", piece: false, projetId: "p1" });
  ouvrir("comptable", { virements: [r] });
  expect(screen.getByText(/dont 150,00.*bloqués/)).toBeTruthy();
  expect((screen.getByRole("button", { name: /Fermer le compte/ }) as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  ouvrir("directeur", { virements: [r] });
  expect(screen.getByText("Fin du projet")).toBeTruthy();
  clic("Approuver le reversement");
  expect(faux.decider.mock.calls[0]!.slice(1, 3)).toEqual([expect.objectContaining({ genre: "virements", id: "r1" }), true]);
  cleanup();
  ouvrir("directeur", { virements: [r], ecritures: [ecriture({ montant: 50000 }), ecriture({ id: "e2", compte: A, montant: 14000, cents: 14000 })] });
  clic("Approuver le reversement");
  expect(alerte()).toMatch(/Solde insuffisant/);
});
