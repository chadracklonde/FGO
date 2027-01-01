import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { lireReglagesEtats } from "../../src/domaine/etats";
import { RUBRIQUES_DE_DEPART } from "../../src/domaine/rubriques";
import { EtatsAnnuels } from "../../src/ecrans/finances/Etats";
import { ModeleDesEtats } from "../../src/ecrans/parametres/Modeles";
import { afficher } from "./outils";
import { ecriture, finances } from "./outils-lot2";

const faux = vi.hoisted(() => ({ donnees: null as unknown, reglages: null as unknown, marquerEtats: vi.fn(), enregistrerParametre: vi.fn(), imprimer: vi.fn(), telecharger: vi.fn(), liste: [] as unknown[] }));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (actif: boolean) => (actif ? faux.donnees : null) }));
vi.mock("../../src/donnees/finances", () => faux);
vi.mock("../../src/donnees/administration", () => ({ useListe: () => ({ liste: faux.liste, erreur: false }) }));
vi.mock("../../src/donnees/reglages", () => ({ useParametre: () => faux.reglages, enregistrerParametre: faux.enregistrerParametre }));
vi.mock("../../src/composants/partage", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);

const ecritures = [ecriture({}), ecriture({ id: "e2", type: "depense", rubrique: "loyer", montant: 15000, cents: 15000, libelle: "Loyer" })];
const exercice = { annee: 2026, soldes: {} as never, taux: 2800, par: "a", parNom: "A", le: 10 };
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
const choisir2026 = () => userEvent.selectOptions(screen.getByLabelText("Exercice"), "2026");
beforeEach(() => { faux.liste = RUBRIQUES_DE_DEPART; [faux.marquerEtats, faux.enregistrerParametre].forEach((f) => f.mockReset().mockResolvedValue(undefined)); faux.imprimer.mockReset(); faux.telecharger.mockReset(); faux.donnees = finances({ ecritures }); faux.reglages = lireReglagesEtats({}); });
afterEach(cleanup);

test("année non close : les étapes attendent et l'impression porte « modèle provisoire »", async () => {
  afficher(<EtatsAnnuels />, "comptable");
  await choisir2026();
  expect(screen.getByText("Année non close")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /vérifiés par le Trésorier/ })).toBeNull();
  await cliquer("Export PDF");
  const texte = (faux.imprimer.mock.calls[0]![0] as HTMLElement).textContent!;
  expect(texte).toContain("MODÈLE PROVISOIRE");
  expect(texte).toMatch(/Total des recettes500,00 \$/);
  expect(texte).toMatch(/Excédent de l'exercice350,00 \$/);
  await cliquer("Export tableur");
  expect(faux.telecharger.mock.calls[0]![1]).toContain("Loyer");
});

test("une rubrique sans poste bloque la vérification", async () => {
  faux.donnees = finances({ ecritures, exercices: [exercice] });
  faux.reglages = lireReglagesEtats({ valide: true, correspondance: { don: "KA" } });
  afficher(<EtatsAnnuels />, "tresorier");
  await choisir2026();
  await cliquer(/vérifiés par le Trésorier/);
  expect(faux.marquerEtats).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Loyer");
});

test("tout est classé et vérifié : le document officiel sort sans la mention", async () => {
  faux.reglages = lireReglagesEtats({ valide: true, correspondance: { don: "KA", loyer: "JB" } });
  faux.donnees = finances({ ecritures, exercices: [exercice] });
  afficher(<EtatsAnnuels />, "tresorier");
  await choisir2026();
  await cliquer(/vérifiés par le Trésorier/);
  expect(faux.marquerEtats.mock.calls[0]!.slice(1)).toEqual([2026, "verifies"]);
  cleanup();
  faux.donnees = finances({ ecritures, exercices: [exercice], etats_annuels: [{ id: "2026_verifies", annee: 2026, etape: "verifies", par: "c", parNom: "Trésorier Démo", le: 1 }] });
  afficher(<EtatsAnnuels />, "directeur");
  await choisir2026();
  await cliquer("Export PDF");
  const texte = (faux.imprimer.mock.calls[0]![0] as HTMLElement).textContent!;
  expect(texte).not.toContain("PROVISOIRE");
  expect(texte).toContain("Dépenses sur loyers");
});

test("le modèle se règle dans les paramètres ; la classification proposée ne s'applique qu'à la demande", async () => {
  afficher(<ModeleDesEtats />, "superadmin");
  const loyer = screen.getByLabelText("Poste officiel : Loyer") as HTMLSelectElement;
  expect(loyer.value).toBe("");
  await cliquer("Reprendre la classification proposée");
  expect(loyer.value).toBe("JB");
  await cliquer("Enregistrer le modèle");
  expect(faux.enregistrerParametre.mock.calls[0]![3]).toMatchObject({ correspondance: { loyer: "JB" }, valide: false });
});
