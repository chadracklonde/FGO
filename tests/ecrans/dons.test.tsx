import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Don } from "../../src/domaine/dons";

const faux = vi.hoisted(() => ({ finances: null as unknown, dons: null as unknown, inventaire: null as unknown, listes: {} as Record<string, unknown[]>, enregistrerDon: vi.fn(), modifierDonateur: vi.fn(), demanderAnnulationFinance: vi.fn(), deciderAnnulationFinance: vi.fn(), imprimer: vi.fn() }));
vi.mock("../../src/donnees/dons", () => faux);
vi.mock("../../src/donnees/operations", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (x: boolean) => (x ? faux.finances : null), useDons: (x: boolean) => (x ? faux.dons : null), useInventaire: (x: boolean) => (x ? faux.inventaire : null), useAgents: () => null }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => ({ liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }) }));
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AA" }));
import { aujourdhui } from "../../src/domaine/mois";
import { FicheDonateur } from "../../src/ecrans/dons/FicheDonateur";
import { NouveauDon } from "../../src/ecrans/dons/NouveauDon";
import { EcranDuRecu } from "../../src/ecrans/dons/Recu";
import { RegistreDesDons } from "../../src/ecrans/dons/Registre";
import { AApprouver } from "../../src/ecrans/finances/AApprouver";
import { afficher } from "./outils";
import { ecriture, finances } from "./outils-lot2";

const jour = aujourdhui();
const an = jour.slice(0, 4);
const don = (o: Partial<Don> = {}): Don => ({
  id: "d1", numero: "A-000001", date: `${an}-01-01`, nature: "argent", donateurId: "x1", donateurNom: "Association d'essai", montant: 10000, devise: "USD", taux: 2800, cents: 10000, compte: "caisse_usd", description: "", durable: false,
  codePublic: "c".repeat(32), piece: false, par: "u9", parNom: "Comptable Démo", creeLe: 1, ...o,
});
const donateur = { id: "x1", nom: "Association d'essai", contact: "", telephone: "0800", email: "", adresse: "", par: "u9", parNom: "x", le: 1 };
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
beforeEach(() => {
  Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset());
  faux.finances = finances({ ecritures: [ecriture({ id: "p", type: "depense", projetId: "p0", cents: 4000 })] });
  faux.dons = { dons: [don({ projetId: "p0" }), don({ id: "d2", numero: "A-000002", nature: "nature", description: "Livres", compte: null, donateurId: null, donateurNom: "", cents: 5000, montant: 5000 })], donateurs: [donateur] };
  faux.inventaire = { biens: [{ id: "d3", numero: "A-000007" }] };
  faux.listes = { projets: [{ id: "p0", nom: "Projet d'essai" }] };
});
afterEach(cleanup);

test("annulation demandée : le reçu mène à l'écran où elle s'approuve", () => {
  faux.finances = finances({ demandes_finances: [{ id: "d1", cible: "dons", motif: "Erreur", demandeePar: "x", demandeeParNom: "Comptable Démo", le: 1, rang: 1 }] } as never);
  afficher(<EcranDuRecu id="d1" />, "directeur");
  expect(screen.getByRole("link", { name: "Finances, À approuver" }).getAttribute("href")).toBe("/finances/approbations");
});

test("registre : totaux, emploi d'un don réservé, filtres, et saisie réservée au comptable", () => {
  const vue = afficher(<RegistreDesDons />, "comptable");
  expect(screen.getByRole("link", { name: "Enregistrer un don" })).toBeTruthy();
  expect(screen.getByText("2 dons")).toBeTruthy();
  expect(screen.getAllByText("60,00 $")).toHaveLength(2); // réservé non dépensé, et reste du don
  expect(screen.getByText("Donateur anonyme")).toBeTruthy();
  ecrire("Rechercher", "a-000002");
  expect(screen.getByText("1 don")).toBeTruthy();
  vue.unmount();
  for (const role of ["directeur", "tresorier", "president"] as const) {
    afficher(<RegistreDesDons />, role);
    expect(screen.queryByRole("link", { name: "Enregistrer un don" })).toBeNull();
    cleanup();
  }
  afficher(<RegistreDesDons />, "secretaire");
  expect(screen.getByText(/ne donne pas accès/)).toBeTruthy();
});

test("un don en argent d'un nouveau donateur", () => {
  faux.enregistrerDon.mockReturnValue({ don: don(), bien: null });
  afficher(<NouveauDon />, "comptable");
  clic("Nouveau");
  ecrire("Montant", "100");
  ecrire("Taux : 1 USD en CDF", "2800");
  clic("Enregistrer le don");
  expect(screen.getByRole("alert").textContent).toContain("nom du donateur");
  ecrire("Nom ou raison sociale", "Association B");
  clic("Enregistrer le don");
  expect(faux.enregistrerDon).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ donateur: "nouveau", nom: "Association B", montant: 10000, compte: "caisse_usd", taux: 2800 }), null, null, expect.objectContaining({ projet: "" }));
  expect(screen.getByRole("status").textContent).toContain(`DON-A-000001/${an}`);
  expect(screen.getByRole("link", { name: "Voir le reçu" })).toBeTruthy();
});

test("un bien durable demande son emplacement et annonce son numéro d'inventaire", () => {
  faux.enregistrerDon.mockReturnValue({ don: don({ nature: "nature" }), bien: { numero: "A-000007" } });
  afficher(<NouveauDon />, "comptable");
  clic("Anonyme");
  clic("En nature");
  expect(screen.getByText(/sans recette ni bien/)).toBeTruthy();
  ecrire("Description", "Ordinateur");
  ecrire("Valeur estimée", "250");
  ecrire("Taux : 1 USD en CDF", "2800");
  fireEvent.click(screen.getByLabelText(/Bien durable/));
  clic("Enregistrer le don");
  expect(screen.getByRole("alert").textContent).toContain("l'emplacement et le détenteur");
  ecrire("Emplacement", "Bureau");
  ecrire("Détenteur", "Secrétariat");
  clic("Enregistrer le don");
  expect(faux.enregistrerDon.mock.calls[0]![1]).toMatchObject({ donateur: "anonyme", nature: "nature", durable: true, emplacement: "Bureau" });
  expect(screen.getByRole("status").textContent).toContain("Bien INV-A-000007 ajouté à l'inventaire.");
});

test("les contacts d'un donateur se corrigent, pas son nom", () => {
  afficher(<FicheDonateur id="x1" />, "comptable");
  clic("Modifier les contacts");
  ecrire("Téléphone", "0811");
  clic("Enregistrer les contacts");
  expect(faux.modifierDonateur).toHaveBeenCalledWith(expect.anything(), donateur, { contact: "", telephone: "0811", email: "", adresse: "" });
  expect(screen.queryByLabelText(/^Nom/)).toBeNull();
  cleanup();
  afficher(<FicheDonateur id="x1" />, "directeur");
  expect(screen.queryByRole("button", { name: "Modifier les contacts" })).toBeNull();
});

test("le reçu porte la personne qui enregistre et le code QR, et le comptable demande l'annulation", () => {
  afficher(<EcranDuRecu id="d1" />, "comptable");
  expect(screen.getByText(`REÇU DE DON N° DON-A-000001/${an}`)).toBeTruthy();
  expect(screen.getByText("Comptable Démo")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Code QR du reçu de don" })).toBeTruthy();
  clic(/^Imprimer/);
  expect(faux.imprimer).toHaveBeenCalled();
  clic(/^Demander l'annulation/);
  ecrire("Motif de l'annulation", "Erreur");
  clic("Envoyer la demande");
  expect(faux.demanderAnnulationFinance).toHaveBeenCalledWith(expect.anything(), "dons", "d1", `DON-A-000001/${an}`, "Erreur", 1);
});

test("un don annulé n'a plus de reçu à imprimer ; le Directeur exécutif approuve en marquant le reçu public", () => {
  const demande = { id: "d1", cible: "dons" as const, rang: 1, motif: "Erreur", demandeePar: "u9", demandeeParNom: "x", le: 1 };
  faux.listes.dons = [don()];
  faux.finances = finances({ demandes_finances: [demande as never] });
  afficher(<AApprouver />, "directeur");
  clic("Approuver l'annulation");
  expect(faux.deciderAnnulationFinance).toHaveBeenCalledWith(expect.anything(), demande, true, "c".repeat(32));
  cleanup();
  faux.finances = finances({ demandes_finances: [demande as never], decisions_finances: [{ id: "d1", rang: 1, approuve: true, par: "u8", le: 2 } as never] });
  afficher(<EcranDuRecu id="d1" />, "comptable");
  expect(screen.getByText(/Son reçu n'a plus de valeur/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Imprimer/ })).toBeNull();
});
