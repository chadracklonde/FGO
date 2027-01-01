import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const faux = vi.hoisted(() => ({ listes: {} as Record<string, unknown[]>, inscrireCourrier: vi.fn(), marquerTraite: vi.fn(), archiverCourrier: vi.fn(), archiver: vi.fn() }));
vi.mock("../../src/donnees/courrier", () => faux);
vi.mock("../../src/donnees/suivi", () => ({ useFinances: () => null, useAgents: () => null }));
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AA" }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string | null) => ({ liste: nom ? faux.listes[nom] ?? [] : undefined, erreur: false }) }));
import { aujourdhui } from "../../src/domaine/mois";
import { Archives } from "../../src/ecrans/courrier/Archives";
import { Registre } from "../../src/ecrans/courrier/Registre";
import { afficher } from "./outils";

const jour = aujourdhui();
const an = jour.slice(0, 4);
const signe = { par: "s", parNom: "Secrétariat", le: 1 };
const courrier = (o = {}) => ({ id: `A-${an}-001`, sens: "recu", date: jour, correspondant: "Structure fictive", objet: "Invitation", oriente: "Comptable", suite: "a_traiter", ...signe, ...o });
const clic = (nom: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: nom }));
const ecrire = (nom: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(nom), { target: { value } });
beforeEach(() => { Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset()); faux.listes = { courriers: [courrier()], archives: [] }; });
afterEach(cleanup);

test("le courrier reçu prend le numéro suivant", () => {
  afficher(<Registre />, "secretaire");
  clic("Enregistrer un courrier reçu");
  clic("Inscrire au registre");
  expect(screen.getByRole("alert").textContent).toContain("Indiquez le correspondant et l'objet.");
  ecrire("Expéditeur", "Structure B");
  ecrire("Objet", "Demande");
  clic("Inscrire au registre");
  expect(faux.inscrireCourrier).toHaveBeenCalledWith(expect.anything(), `A-${an}-002`, expect.objectContaining({ sens: "recu", correspondant: "Structure B" }), null);
  expect(screen.getByText(`Inscrit sous le numéro A-${an}-002.`)).toBeTruthy();
});

test("un courrier reçu se traite, puis s'archive avec sa cote", () => {
  const vue = afficher(<Registre />, "secretaire");
  clic(/^Marquer traité/);
  expect(faux.marquerTraite).toHaveBeenCalled();
  vue.unmount();
  faux.listes = { courriers: [courrier({ suite: "traite" })], archives: [{ id: "COU-004" }] };
  afficher(<Registre />, "secretaire");
  clic(/^Archiver/);
  expect(faux.archiverCourrier).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: `A-${an}-001` }), "COU-005");
});

test("la direction consulte sans rien changer", () => {
  afficher(<Registre />, "directeur");
  expect(screen.getByText("Invitation")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^(Marquer traité|Enregistrer un courrier)/ })).toBeNull();
});

test("les archives se cherchent par titre ou par cote", () => {
  faux.listes.archives = [{ id: "ADM-001", titre: "Statuts signés", classe: "administration", date: "2020-05-01", lieu: "Armoire 1", courrier: null, ...signe }, { id: "PRJ-001", titre: "Convention", classe: "projets", date: "2021-05-01", lieu: "", courrier: null, ...signe }];
  afficher(<Archives />, "secretaire");
  ecrire("Rechercher dans les archives", "signes");
  expect(screen.getByText("Statuts signés")).toBeTruthy();
  expect(screen.queryByText("Convention")).toBeNull();
  clic("Ajouter un document");
  ecrire("Titre", "Règlement");
  clic("Archiver le document");
  expect(faux.archiver).toHaveBeenCalledWith(expect.anything(), "ADM-002", expect.objectContaining({ titre: "Règlement", classe: "administration" }), null);
});
