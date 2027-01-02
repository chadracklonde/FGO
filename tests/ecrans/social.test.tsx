import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({
  listes: {} as Record<string, unknown[]>, lues: [] as string[], enregistrerBeneficiaire: vi.fn(), ajouterSuivi: vi.fn(), enregistrerAssociationFeminine: vi.fn(), enregistrerAide: vi.fn(), remettreAide: vi.fn(), joindrePieceDAide: vi.fn(),
  enregistrerActiviteSociale: vi.fn(), validerActiviteSociale: vi.fn(), creerDossier: vi.fn(), ouvrirDossier: vi.fn(), ajouterNoteSensible: vi.fn(), cloreDossier: vi.fn(), publierStatistiques: vi.fn(), transmettreRapport: vi.fn(), recevoirRapport: vi.fn(), telecharger: vi.fn(),
}));
vi.mock("../../src/donnees/social", () => faux);
vi.mock("../../src/donnees/projets", () => faux);
vi.mock("../../src/composants/partage", () => faux);
vi.mock("../../src/donnees/suivi", () => ({ useFinances: () => null, useAgents: () => null }));
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AA" }));
vi.mock("../../src/donnees/reglages", () => ({ useParametre: (_: string, lire: (x: unknown) => unknown) => lire({}) }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => { if (nom) faux.lues.push(nom); return { liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }; } }));
import { aujourdhui } from "../../src/domaine/mois";
import { ActivitesSociales } from "../../src/ecrans/social/Activites";
import { SaisieAide } from "../../src/ecrans/social/SaisieAide";
import { Beneficiaires } from "../../src/ecrans/social/Beneficiaires";
import { Dossiers } from "../../src/ecrans/social/Dossiers";
import { FicheBeneficiaire } from "../../src/ecrans/social/FicheBeneficiaire";
import { RapportsSociaux } from "../../src/ecrans/social/RapportsSociaux";
import { afficher } from "./outils";

const jour = aujourdhui();
const annee = Number(jour.slice(0, 4));
const signe = { par: "g", parNom: "Genre", le: 1 };
const beneficiaire = { id: "b1", numero: "A-000001", nom: "EXEMPLE Rose", situation: "Veuve ou veuf", dateNaissance: null, sexe: "F", adresse: "", telephone: "", associationId: null, membreId: null, besoins: "Semences", creePar: "g", creeLe: 1 };
const dossier = { id: "s1", numero: "A-000001", type: "enfant", nom: "Enfant fictif", motif: "Motif réservé", tuteur: "Tante", ouvertLe: jour, closLe: null, notes: [{ date: jour, texte: "Note réservée", parNom: "Genre" }], creePar: "g", creeLe: 1 };
const reunion = { id: "x1", associationId: null, type: "reunion", date: jour, participantes: 12, compteRendu: "", rang: 1, ...signe };
const aide = (o = {}) => ({ id: "d1", beneficiaireId: "b1", numero: "A-000001", date: jour, nature: "soins", detail: "", montant: 2500, devise: "USD", projetId: null, enDon: false, remiseLe: null, ...signe, ...o });
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
beforeEach(() => {
  Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset());
  faux.ouvrirDossier.mockResolvedValue(dossier);
  for (const f of [faux.creerDossier, faux.ajouterNoteSensible, faux.cloreDossier]) f.mockResolvedValue(undefined);
  faux.publierStatistiques.mockResolvedValue(undefined);
  faux.lues = [];
  faux.listes = { beneficiaires: [beneficiaire], registre_dossiers: [{ id: "s1", numero: "A-000001", type: "enfant", ouvertLe: jour, closLe: null }], statistiques_sociales: [{ id: String(annee), annee, personnes: 46, associations: 7, aides: 64, enfants: 14, familles: 4, dossiersOuverts: 9, femmesAccompagnees: 30, femmesFormees: 20, hommesFormes: 5, le: 1 }] };
});
afterEach(cleanup);

test("le président voit des totaux, sans lire un seul nom ni dossier", () => {
  afficher(<Beneficiaires />, "president");
  expect(screen.getByText("46")).toBeTruthy();
  expect(screen.getByText("18")).toBeTruthy();
  expect(screen.queryByText("EXEMPLE Rose")).toBeNull();
  expect(faux.lues.filter((x) => x !== "statistiques_sociales")).toEqual([]);
});

test("la liste des bénéficiaires renvoie aux dossiers sensibles sans les nommer", () => {
  afficher(<Beneficiaires />, "chargee_genre");
  expect(screen.getByText(/^BEN-A-000001/)).toBeTruthy();
  expect(screen.getByText(/Dossiers sensibles suivis : 1/)).toBeTruthy();
  expect(screen.queryByText(/Enfant fictif|DOS-/)).toBeNull();
  expect(faux.lues).not.toContain("dossiers_sensibles");
});

test("le super administrateur tient les fiches ordinaires, jamais les dossiers sensibles", () => {
  let vue = afficher(<Beneficiaires />, "superadmin");
  expect(screen.getByText("EXEMPLE Rose")).toBeTruthy();
  expect(screen.queryByText("Enfant fictif")).toBeNull();
  clic("Nouveau bénéficiaire");
  expect(screen.queryByLabelText(/^Dossier sensible/)).toBeNull();
  vue.unmount();
  vue = afficher(<Dossiers />, "superadmin");
  expect(screen.getByText(/Votre rôle ne donne pas accès/)).toBeTruthy();
  expect(faux.lues).not.toContain("dossiers_sensibles");
  expect(faux.lues).not.toContain("registre_dossiers");
});

test("la chargée genre crée une fiche ordinaire ou un dossier sensible", () => {
  afficher(<Beneficiaires />, "chargee_genre");
  clic("Nouveau bénéficiaire");
  clic("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("Indiquez les noms.");
  ecrire("Noms", "DÉMO Nadine");
  clic("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("Choisissez la situation.");
  ecrire("Situation", "Veuve ou veuf");
  clic("Enregistrer");
  expect(faux.enregistrerBeneficiaire).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ nom: "DÉMO Nadine", situation: "Veuve ou veuf" }));
  clic("Nouveau bénéficiaire");
  ecrire("Noms", "Enfant fictif B");
  ecrire("Situation", "Orphelin");
  expect((screen.getByLabelText(/^Dossier sensible/) as HTMLInputElement).checked).toBe(true);
  clic("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("Écrivez le motif.");
  ecrire("Motif du suivi", "Scolarité");
  clic("Enregistrer");
  expect(faux.creerDossier).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ type: "enfant", nom: "Enfant fictif B", motif: "Scolarité" }));
  expect(faux.enregistrerBeneficiaire).toHaveBeenCalledTimes(1);
});

test("les totaux du président se recopient sans nom quand ils changent", () => {
  afficher(<Beneficiaires />, "chargee_genre");
  expect(faux.publierStatistiques).toHaveBeenCalledTimes(1);
  expect(faux.publierStatistiques.mock.calls[0]![0]).toMatchObject({ annee, personnes: 1, enfants: 1 });
  expect(JSON.stringify(faux.publierStatistiques.mock.calls[0])).not.toContain("fictif");
});

test("un dossier sensible s'ouvre après son inscription au journal", async () => {
  let inscrire = () => {};
  faux.ouvrirDossier.mockReturnValue(new Promise((r) => { inscrire = () => r(dossier); }));
  afficher(<Dossiers />, "directeur");
  expect(screen.queryByText(/Motif réservé|Enfant fictif/)).toBeNull();
  clic(/^Ouvrir le dossier DOS-A-000001/);
  expect(screen.queryByText("Motif réservé")).toBeNull();
  inscrire();
  expect(await screen.findByText("Motif réservé")).toBeTruthy();
  clic("Ajouter la note");
  expect(screen.getByRole("alert").textContent).toContain("Écrivez la note.");
  ecrire("Nouvelle note", "Visite");
  clic("Ajouter la note");
  expect(faux.ajouterNoteSensible.mock.calls[0]![2]).toMatchObject({ date: jour, texte: "Visite" });
  expect(await screen.findByText("Note ajoutée.")).toBeTruthy();
  expect(screen.getByText("Visite")).toBeTruthy();
});

test("une aide annonce son circuit, et un don en nature ne crée aucune dépense", () => {
  afficher(<SaisieAide beneficiaire="b1" />, "chargee_genre");
  ecrire("Nature", "soins");
  ecrire("Valeur", "60");
  expect(screen.getByText(/dans le seuil : approbation du Directeur exécutif/)).toBeTruthy();
  ecrire("Valeur", "301");
  expect(screen.getByText(/au-dessus du seuil : avis du Directeur exécutif, puis approbation du Président/)).toBeTruthy();
  ecrire("Devise", "CDF");
  expect(screen.getByText(/au taux du jour de la demande/)).toBeTruthy();
  ecrire("Devise", "USD");
  fireEvent.click(screen.getByLabelText(/^Tirée d'un don en nature/));
  expect(screen.getByText(/elle sort du stock, sans dépense/)).toBeTruthy();
  clic("Enregistrer l'aide");
  expect(faux.enregistrerAide).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ beneficiaireId: "b1", numero: "A-000001", montant: 30100, enDon: true }), null);
});

test("la chargée genre joint le justificatif de l'aide, à la demande ou ensuite", async () => {
  const photo = { target: { files: [new File(["x"], "f.png", { type: "image/png" })] } };
  const vue = afficher(<SaisieAide beneficiaire="b1" />, "chargee_genre");
  ecrire("Valeur", "40");
  fireEvent.change(screen.getByLabelText("Photographier le justificatif", { selector: "input" }), photo);
  expect(await screen.findByAltText("Justificatif de l'aide")).toBeTruthy();
  clic("Enregistrer l'aide");
  expect(faux.enregistrerAide.mock.calls[0]!.slice(1)).toEqual([expect.objectContaining({ montant: 4000, enDon: false }), expect.stringMatching(/^data:image/)]);
  vue.unmount();
  faux.listes.aides = [aide()];
  const fiche = afficher(<FicheBeneficiaire id="b1" />, "chargee_genre");
  fireEvent.change(screen.getByLabelText("Joindre le justificatif", { selector: "input" }), photo);
  await waitFor(() => expect(faux.joindrePieceDAide).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "d1" }), expect.any(String)));
  fiche.unmount();
  faux.listes.depenses = [{ id: "d1" }];
  afficher(<FicheBeneficiaire id="b1" />, "chargee_genre");
  expect(screen.queryByLabelText("Joindre le justificatif")).toBeNull();
  expect(screen.getByRole("button", { name: "Voir le justificatif" })).toBeTruthy();
});

test("une aide se remet seulement après l'approbation de sa dépense", async () => {
  faux.listes.aides = [aide()];
  faux.listes.depenses = [{ id: "d1" }];
  const vue = afficher(<FicheBeneficiaire id="b1" />, "chargee_genre");
  expect(screen.getByText("Attend son approbation")).toBeTruthy();
  expect(screen.queryByLabelText("Photographier la décharge signée")).toBeNull();
  vue.unmount();
  faux.listes.decisions_depenses = [{ id: "d1", approuve: true }];
  afficher(<FicheBeneficiaire id="b1" />, "chargee_genre");
  fireEvent.change(screen.getByLabelText("Photographier la décharge signée", { selector: "input" }), { target: { files: [new File(["x"], "d.png", { type: "image/png" })] } });
  await waitFor(() => expect(faux.remettreAide).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "d1" }), jour, expect.any(String)));
});

test("le directeur valide un accompagnement ; la chargée genre ne valide pas le sien", () => {
  faux.listes.accompagnements = [reunion];
  const vue = afficher(<ActivitesSociales genre="accompagnements" />, "chargee_genre");
  expect(screen.queryByRole("button", { name: /^Valider/ })).toBeNull();
  clic("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("Indiquez le nombre de participantes.");
  ecrire("Participantes", "20");
  clic("Enregistrer");
  expect(faux.enregistrerActiviteSociale).toHaveBeenCalledWith(expect.anything(), "accompagnements", expect.objectContaining({ participantes: 20, associationId: null }), undefined);
  vue.unmount();
  afficher(<ActivitesSociales genre="accompagnements" />, "directeur");
  expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull();
  clic(/^Valider l'activité/);
  expect(faux.validerActiviteSociale.mock.calls[0]!.slice(1)).toEqual(["accompagnements", reunion, true, ""]);
});

test("formations : le thème, les femmes et les hommes présents", () => {
  afficher(<ActivitesSociales genre="formations" />, "chargee_genre");
  clic("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("Indiquez le thème.");
  ecrire("Thème", "Droits");
  ecrire("Femmes présentes", "30");
  clic("Enregistrer");
  expect(faux.enregistrerActiviteSociale.mock.calls[0]![2]).toMatchObject({ theme: "Droits", femmes: 30, hommes: 0 });
});

test("le rapport périodique ne contient que des totaux ; une activité renvoyée n'y compte pas", () => {
  faux.listes.accompagnements = [reunion, { ...reunion, id: "x2", participantes: 5 }];
  faux.listes.validations_sociales = [{ id: "x2", genre: "accompagnements", valide: false, rang: 1, motif: "Nombre", ...signe }];
  afficher(<RapportsSociaux />, "chargee_genre");
  ecrire("Faits marquants et difficultés", "Saison de pluie");
  clic("Transmettre au Directeur");
  const r = faux.transmettreRapport.mock.calls[0]![1];
  expect(r).toMatchObject({ type: "social", projetId: null, chiffres: { "Femmes accompagnées": 12, "Dossiers de protection suivis": 1 } });
  expect(JSON.stringify(r)).not.toMatch(/fictif|Rose|réservé/);
});
