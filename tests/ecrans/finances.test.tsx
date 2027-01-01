import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Depense } from "../../src/domaine/depenses";
import { aujourdhui } from "../../src/domaine/mois";
import type { Role } from "../../src/domaine/roles";
import { definirAssistance } from "../../src/donnees/assistance";
import { AApprouver } from "../../src/ecrans/finances/AApprouver";
import { Budget } from "../../src/ecrans/finances/Budget";
import { Caisses } from "../../src/ecrans/finances/Caisses";
import { Rapprochements } from "../../src/ecrans/finances/Rapprochements";
import { Operations } from "../../src/ecrans/finances/Operations";
import { SaisieDepense } from "../../src/ecrans/finances/SaisieDepense";
import { afficher } from "./outils";
import { ecriture, finances, type F } from "./outils-lot2";

const faux = vi.hoisted(() => ({
  donnees: null as unknown, enregistrerRecette: vi.fn(), enregistrerMouvement: vi.fn(), demanderAnnulationFinance: vi.fn(), deciderAnnulationFinance: vi.fn(),
  saisirDepense: vi.fn(), decider: vi.fn(), donnerAvis: vi.fn(), payerDepense: vi.fn(), ajouterPiece: vi.fn(), lirePiece: vi.fn(),
  initialiserRubriques: vi.fn(), enregistrerRubrique: vi.fn(), reglerCompte: vi.fn(), enregistrerComptage: vi.fn(), cloturer: vi.fn(), enregistrerBudget: vi.fn(),
  telecharger: vi.fn(), imprimer: vi.fn(), liste: [] as unknown[], aides: [] as unknown[], lirePieceDAide: vi.fn(),
}));
vi.mock("../../src/donnees/suivi", () => ({ useFinances: (actif: boolean) => (actif ? faux.donnees : null), useAgents: () => null }));
vi.mock("../../src/donnees/operations", () => faux);
vi.mock("../../src/donnees/circuit", () => faux);
vi.mock("../../src/donnees/reglages", () => ({ useParametre: (_: string, lire: (x: unknown) => unknown) => lire({}), enregistrerParametre: vi.fn() }));
vi.mock("../../src/donnees/depenses", () => faux);
vi.mock("../../src/donnees/finances", () => faux);
vi.mock("../../src/donnees/social", () => faux);
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string) => ({ liste: nom === "aides" ? faux.aides : nom === "projets" ? [] : faux.liste, erreur: false }) }));
vi.mock("../../src/composants/partage", () => faux);
vi.mock("../../src/impressions/imprimer", () => faux);
vi.mock("../../src/donnees/images", () => ({ reduireSouche: async () => "data:image/webp;base64,AA" }));

const jour = aujourdhui();
const annee = Number(jour.slice(0, 4));
beforeEach(() => { Object.values(faux).forEach((f) => typeof f === "function" && (f as ReturnType<typeof vi.fn>).mockReset()); faux.liste = []; faux.aides = []; faux.donnees = finances(); faux.lirePiece.mockResolvedValue("data:image/webp;base64,AA"); });
afterEach(cleanup);

const poser = (f: F) => { faux.donnees = f; };
const cliquer = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));
const remplir = async (champ: string | RegExp, texte: string) => { const e = screen.getByLabelText(champ); await userEvent.clear(e); await userEvent.type(e, texte); };
const depense = (o: Partial<Depense> = {}): Depense => ({
  id: "d1", numero: "D-A-000001", rubrique: "fournitures", libelle: "Papier", beneficiaire: "Papeterie Exemple", date: "2026-12-20", montant: 126000, devise: "CDF", taux: 2800, cents: 4500, saisiPar: "u9", saisiParNom: "Comptable Démo", creeLe: 1, ...o,
});

test("le secrétaire n'a pas accès aux finances", () => {
  for (const ecran of [<Operations />, <AApprouver />, <Caisses />, <Budget />, <SaisieDepense reprise={null} />]) {
    afficher(ecran, "secretaire");
    expect(screen.getByText(/Votre rôle ne donne pas accès/)).toBeTruthy();
    cleanup();
  }
});

test("écritures : totaux et filtres du mois affiché", async () => {
  poser(finances({ ecritures: [
    ecriture({ id: "a", date: jour, annee }), ecriture({ id: "b", date: jour, annee, type: "depense", rubrique: "loyer", montant: 15000, cents: 15000, libelle: "Loyer d'essai" }),
    ecriture({ id: "c", date: `${annee - 1}-01-05`, annee: annee - 1, libelle: "Ancien don" }),
  ] }));
  afficher(<Operations />, "comptable");
  expect(screen.getByText("500,00 $")).toBeTruthy();
  expect(screen.getByText("150,00 $")).toBeTruthy();
  expect(screen.queryByText("Ancien don")).toBeNull();
  await userEvent.selectOptions(screen.getByLabelText("Type"), "depense");
  expect(screen.queryByText("Don d'essai")).toBeNull();
  await cliquer("Export tableur");
  expect(faux.telecharger.mock.calls[0]![1]).toContain("Loyer d'essai");
});

test("recette : taux à confirmer, puis enregistrée une seule fois", async () => {
  afficher(<Operations />, "comptable");
  await cliquer("Saisir une recette");
  await userEvent.selectOptions(screen.getByLabelText("Rubrique de la recette"), "autre_recette");
  await remplir(/^Montant/, "100");
  await remplir(/^Taux du jour/, "2800");
  await remplir("Libellé", "Vente de papier");
  await cliquer("Enregistrer la recette");
  expect(screen.getByRole("alert").textContent).toContain("Je confirme ce taux");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Enregistrer la recette");
  expect(faux.enregistrerRecette).toHaveBeenCalledTimes(1);
  expect(faux.enregistrerRecette.mock.calls[0]![1]).toMatchObject({ rubrique: "autre_recette", montant: 10000, devise: "USD", taux: 2800, compte: "caisse_usd", libelle: "Vente de papier", date: jour });
  expect(screen.getByRole("status").textContent).toContain("Recette enregistrée");
});

test("écriture : annulation demandée avec un motif ; une cotisation s'annule par son reçu", async () => {
  poser(finances({ ecritures: [ecriture({ id: "a", date: jour, annee }), ecriture({ id: "v1", date: jour, annee, rubrique: "cotisation", versementId: "v1", recuId: "r1", libelle: "Reçu A-000001" })] }));
  afficher(<Operations />, "comptable");
  expect(screen.getAllByRole("button", { name: /Demander l'annulation/ })).toHaveLength(1);
  await cliquer(/Demander l'annulation/);
  await cliquer("Envoyer la demande");
  expect(faux.demanderAnnulationFinance).not.toHaveBeenCalled();
  await remplir("Motif de l'annulation", "Erreur");
  await cliquer("Envoyer la demande");
  expect(faux.demanderAnnulationFinance.mock.calls[0]!.slice(1)).toEqual(["ecritures", "a", "Don d'essai", "Erreur", 1]);
});

test("dépense : ce qui manque est nommé, la photo comprise ; le solde dépassé alerte", async () => {
  const { container } = afficher(<SaisieDepense reprise={null} />, "comptable");
  await cliquer("Envoyer à l'approbation");
  expect(screen.getByRole("alert").textContent).toMatch(/Il manque : la rubrique, le libellé, le montant.*la photo du justificatif/);
  await userEvent.selectOptions(screen.getByLabelText("Rubrique"), "fournitures");
  await remplir("Libellé", "Papier");
  await remplir("Payé à", "Papeterie Exemple");
  await userEvent.selectOptions(screen.getByLabelText("Compte prévu"), "caisse_cdf");
  await remplir(/^Montant/, "126000");
  await remplir(/^Taux/, "2800");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  expect(screen.getByText("Le montant dépasse le solde du compte.")).toBeTruthy();
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], "f.jpg", { type: "image/jpeg" }));
  await screen.findByAltText("Justificatif");
  await cliquer("Envoyer à l'approbation");
  expect(faux.saisirDepense.mock.calls[0]!.slice(1)).toEqual([
    { rubrique: "fournitures", libelle: "Papier", beneficiaire: "Papeterie Exemple", date: jour, montant: 126000, devise: "CDF", taux: 2800, tauxConfirme: true }, "data:image/webp;base64,AA", {},
  ]);
  expect(screen.getByRole("status").textContent).toContain("Elle ne peut pas être payée avant approbation");
});

test("aide : rubrique et justificatif de la chargée genre repris dans la demande", async () => {
  faux.aides = [{ id: "a1", beneficiaireId: "b1", numero: "M-000001", date: jour, nature: "soins", detail: "", montant: 4000, devise: "USD", projetId: null, enDon: false, remiseLe: null, par: "g", parNom: "Genre", le: 1 }];
  faux.lirePieceDAide.mockResolvedValue("data:image/webp;base64,BB");
  afficher(<SaisieDepense reprise={null} />, "comptable");
  await userEvent.selectOptions(screen.getByLabelText("Aide à un bénéficiaire"), "a1");
  expect((screen.getByLabelText("Rubrique") as HTMLSelectElement).value).toBe("aide");
  expect((screen.getByLabelText("Payé à") as HTMLInputElement).value).toBe("Bénéficiaire BEN-M-000001");
  expect((await screen.findByAltText("Justificatif") as HTMLImageElement).src).toContain("BB");
  await remplir(/^Taux/, "2800");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await cliquer("Envoyer à l'approbation");
  expect(faux.saisirDepense.mock.calls[0]!.slice(2)).toEqual(["data:image/webp;base64,BB", { aide: "a1" }]);
});

test("fractionnement : signalé à la saisie, sans bloquer, et à l'approbation", async () => {
  poser(finances({ depenses: [depense({ date: jour, montant: 20000, devise: "USD", cents: 20000 })] }));
  afficher(<SaisieDepense reprise={null} />, "comptable");
  await remplir("Payé à", "papeterie exemple");
  await remplir(/^Taux/, "2800");
  await remplir(/^Montant/, "100");
  expect(screen.queryByText(/Fractionnement possible/)).toBeNull();
  await remplir(/^Montant/, "150");
  expect(screen.getByText(/Fractionnement possible/).parentElement!.textContent).toContain("le total atteint 350,00 $");
  cleanup();
  poser(finances({ depenses: [depense({ date: jour, cents: 20000 }), depense({ id: "d2", libelle: "Encre", date: jour, cents: 15000 })] }));
  afficher(<AApprouver />, "directeur");
  expect(screen.getAllByText(/Fractionnement possible/)).toHaveLength(2);
});

test("sans rubrique, l'écran dit où les créer", () => {
  poser({ ...finances(), rubriques: [] });
  afficher(<SaisieDepense reprise={null} />, "comptable");
  expect(within(screen.getByText(/Aucune rubrique de dépense/)).getByRole("link", { name: "Caisses" }).getAttribute("href")).toBe("/finances/caisses");
});

test("approbation : ni par le comptable, ni par la personne qui a saisi ; le rejet demande un motif", async () => {
  poser(finances({ depenses: [depense(), depense({ id: "d2", numero: "D-A-000002", libelle: "Encre", saisiPar: "u1" })] }));
  afficher(<AApprouver />, "comptable");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  cleanup();
  afficher(<AApprouver />, "directeur");
  expect(screen.getByText("En attente (2)")).toBeTruthy();
  expect(screen.getByText(/Vous avez saisi cette demande/)).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Approuver" })).toHaveLength(1);
  await cliquer("Rejeter");
  expect(faux.decider).not.toHaveBeenCalled();
  await remplir(/^Motif/, "Facture illisible");
  await cliquer("Rejeter");
  expect(faux.decider.mock.calls[0]!.slice(2, 4)).toEqual([false, "Facture illisible"]);
});

test("le secrétaire général déclare l'absence du Directeur avant d'approuver à sa place ; pas le Directeur", async () => {
  poser(finances({ depenses: [depense()], demandes_finances: [{ id: "e1", cible: "ecritures", motif: "Erreur", demandeePar: "u9", demandeeParNom: "Comptable Démo", le: 1, rang: 1 }], ecritures: [ecriture()] } as never));
  afficher(<AApprouver />, "directeur");
  expect(screen.queryByLabelText("Le Directeur exécutif est absent")).toBeNull();
  cleanup();
  afficher(<AApprouver />, "secretaire_general");
  await cliquer("Approuver");
  await cliquer("Approuver l'annulation");
  expect(faux.decider).not.toHaveBeenCalled();
  expect(faux.deciderAnnulationFinance).not.toHaveBeenCalled();
  for (const c of screen.getAllByLabelText("Le Directeur exécutif est absent")) await userEvent.click(c);
  await cliquer("Approuver");
  await cliquer("Approuver l'annulation");
  expect(faux.decider.mock.calls[0]!.at(-1)).toMatchObject({ qualite: "absence" });
  expect(faux.deciderAnnulationFinance).toHaveBeenCalledTimes(1);
});

test("au-dessus du seuil : avis du Directeur, puis approbation du Président ; rien à payer entre les deux", async () => {
  const grosse = depense({ montant: 1400000, taux: 3500, cents: 40000 });
  poser(finances({ depenses: [grosse] }));
  afficher(<AApprouver />, "president");
  expect(screen.queryByRole("button", { name: /Approuver|Avis/ })).toBeNull();
  cleanup();
  afficher(<AApprouver />, "directeur");
  await cliquer("Avis favorable");
  expect(faux.donnerAvis.mock.calls[0]!.slice(1, 3)).toEqual([expect.objectContaining({ genre: "depenses", id: "d1" }), true]);
  cleanup();
  poser(finances({ depenses: [grosse], avis_depenses: [{ id: "d1", favorable: true, motif: "", qualite: "directeur", par: "u5", parNom: "Directeur Démo", le: 1 }] }));
  afficher(<AApprouver />, "comptable");
  expect(screen.queryByRole("button", { name: "Payer" })).toBeNull();
  cleanup();
  afficher(<AApprouver />, "president");
  await cliquer("Approuver");
  expect(faux.decider.mock.calls[0]!.at(-1)).toMatchObject({ qualite: "president" });
});

test("l'approbateur voit le taux, l'équivalent et l'écart de plus de 10 %", () => {
  const d = depense({ montant: 1000000, taux: 3500, cents: 28571, creeLe: 5 });
  poser(finances({ depenses: [d], ecritures: [ecriture({ taux: 2800, creeLe: 1 })] }));
  afficher(<AApprouver />, "directeur");
  expect(screen.getByText(/1 USD = 3.500 CDF/).textContent).toMatch(/285,71/);
  expect(screen.getByText(/s'écarte de plus de 10 %/).textContent).toMatch(/2.800/);
  cleanup();
  poser(finances({ depenses: [d], ecritures: [ecriture({ taux: 3400, creeLe: 1 })] }));
  afficher(<AApprouver />, "directeur");
  expect(screen.queryByText(/s'écarte de plus de 10 %/)).toBeNull();
});

test("paiement : proposé seulement après approbation, dans la devise approuvée", async () => {
  poser(finances({ depenses: [depense()] }));
  afficher(<AApprouver />, "comptable");
  expect(screen.queryByRole("button", { name: "Payer" })).toBeNull();
  cleanup();
  poser(finances({ depenses: [depense()], decisions_depenses: [{ id: "d1", approuve: true, motif: "", par: "u2", parNom: "Directeur Démo", le: 1 }], comptes: [{ id: "caisse_cdf", ouverture: 126000, ouvertLe: "2026-01-01", taux: 2800 }] }));
  afficher(<AApprouver />, "comptable");
  await cliquer("Payer");
  expect([...screen.getByLabelText<HTMLSelectElement>("Compte de paiement").options].map((o) => o.value)).toEqual(["caisse_cdf", "banque_cdf", "mobile_cdf"]);
  await remplir(/^Taux/, "2800");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await userEvent.selectOptions(screen.getByLabelText("Compte de paiement"), "banque_cdf");
  await cliquer("Enregistrer le paiement");
  expect(screen.getByRole("alert").textContent).toBe("Solde insuffisant sur ce compte.");
  await userEvent.selectOptions(screen.getByLabelText("Compte de paiement"), "caisse_cdf");
  await cliquer("Enregistrer le paiement");
  expect(faux.payerDepense.mock.calls[0]![2]).toEqual({ compte: "caisse_cdf", taux: 2800, tauxConfirme: true, date: jour });
});

test("une ancienne dépense payée sans approbation demande une régularisation", async () => {
  poser(finances({
    depenses: [depense({ bon: true })], ecritures: [ecriture({ id: "d1", type: "depense", rubrique: "fournitures", depenseId: "d1", montant: 126000, devise: "CDF", compte: "caisse_cdf", cents: 4500 })],
    decisions_depenses: [{ id: "d1", approuve: false, motif: "Illisible", par: "u2", parNom: "Directeur Démo", le: 1 }],
  }));
  afficher(<AApprouver />, "comptable");
  expect(screen.getByText("Payée sans approbation, à régulariser")).toBeTruthy();
  await cliquer(/Demander l'annulation/);
  await remplir("Motif de l'annulation", "Argent rendu");
  await cliquer("Envoyer la demande");
  expect(faux.demanderAnnulationFinance.mock.calls[0]!.slice(1)).toEqual(["depenses", "d1", "D-A-000001", "Argent rendu", 1]);
});

test("annulation : décidée par le directeur, pas par la personne qui l'a demandée", async () => {
  const demande = { id: "a", cible: "ecritures" as const, motif: "Erreur", demandeePar: "u9", demandeeParNom: "Comptable Démo", le: 1, rang: 1 };
  poser(finances({ ecritures: [ecriture({ id: "a" })], demandes_finances: [demande] }));
  afficher(<AApprouver />, "comptable");
  expect(screen.queryByRole("button", { name: "Approuver l'annulation" })).toBeNull();
  cleanup();
  afficher(<AApprouver />, "directeur");
  await cliquer("Approuver l'annulation");
  expect(faux.deciderAnnulationFinance.mock.calls[0]!.slice(1)).toEqual([demande, true]);
});

test("caisses : un change garde les deux sommes", async () => {
  poser(finances({ ecritures: [ecriture({ compte: "caisse_cdf", devise: "CDF", montant: 560000, cents: 20000, date: jour, annee })] }));
  afficher(<Caisses />, "comptable");
  await userEvent.selectOptions(screen.getByLabelText("De"), "caisse_cdf");
  await userEvent.selectOptions(screen.getByLabelText("Vers"), "caisse_usd");
  await remplir(/^Montant sorti/, "280000");
  await remplir(/^Taux obtenu/, "2800");
  expect(screen.getByText("100,00 $")).toBeTruthy();
  await cliquer("Enregistrer le change");
  expect(faux.enregistrerMouvement.mock.calls[0]![1]).toMatchObject({ de: "caisse_cdf", vers: "caisse_usd", montantDe: 280000, montantVers: 10000 });
});

test("clôture : bloquée tant qu'un point reste à régler, puis confirmée", async () => {
  const an = annee - 1;
  const d = { ecritures: [ecriture({ date: `${an}-06-01`, annee: an, compte: "caisse_usd" })] };
  poser(finances(d));
  afficher(<Caisses />, "comptable");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: `Clôturer ${an}` }).disabled).toBe(true);
  cleanup();
  poser(finances({ ...d, comptages: [{ id: "c", compte: "caisse_usd", date: `${an}-12-31`, montant: 50000, par: "u9", parNom: "x", le: 1 }] }));
  afficher(<Caisses />, "comptable");
  await remplir(/^Taux de clôture/, "2800");
  await cliquer(`Clôturer ${an}`);
  expect(faux.cloturer).not.toHaveBeenCalled();
  await cliquer("Clôturer définitivement");
  await waitFor(() => expect(faux.cloturer).toHaveBeenCalledTimes(1));
  const [, a, soldes, taux, obstacles] = faux.cloturer.mock.calls[0]!;
  expect([a, soldes.caisse_usd, taux, obstacles]).toEqual([an, 50000, 2800, []]);
});

test("les autres rôles voient l'état de la clôture sans pouvoir clore", () => {
  afficher(<Caisses />, "directeur");
  expect(screen.queryByRole("button", { name: /^Clôturer/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Enregistrer le change" })).toBeNull();
});

test("budget : suivi, reprise du réalisé et avertissement", async () => {
  poser(finances({
    ecritures: [ecriture({ date: `${annee}-01-01`, annee, montant: 12340, cents: 12340 }), ecriture({ id: "b", date: `${annee}-01-01`, annee, type: "depense", rubrique: "loyer", montant: 30000, cents: 30000 })],
    decisions_budgets: [{ id: `${annee}_1`, annee, lignes: { don: 20000, loyer: 15000 }, approuve: true, motif: "", par: "u5", parNom: "Président Démo", le: 1 }],
  }));
  afficher(<Budget />, "comptable");
  expect(screen.getByText("200 %").className).toContain("bad");
  await cliquer(`Budget ${annee + 1}, à préparer`);
  await cliquer(`Reprendre le réalisé ${annee}`);
  expect(screen.getByLabelText<HTMLInputElement>(/pour Dons/).value).toBe("120");
  await cliquer(`Enregistrer le budget ${annee + 1}`);
  await waitFor(() => expect(faux.enregistrerBudget).toHaveBeenCalled());
  expect(faux.enregistrerBudget.mock.calls[0]![2]).toEqual({ annee: annee + 1, lignes: { don: 12000, loyer: 30000 } });
  expect(await screen.findByText(/Les dépenses prévues dépassent les recettes prévues/)).toBeTruthy();
});

test("lecture seule pour le conseil en lecture", () => {
  for (const ecran of [<Operations />, <Budget />]) {
    afficher(ecran, "ca_lecture" as Role);
    expect(screen.queryByRole("button", { name: /Saisir|à préparer|Enregistrer/ })).toBeNull();
    cleanup();
  }
  void within;
});

test("super admin : rien ne part sans une personne qui a le droit, puis la décision part en son nom", async () => {
  poser(finances({ depenses: [depense({ saisiPar: "u1", pour: "Compta" })] }));
  faux.liste = [
    { id: "Dir", nom: "Dir Démo", email: "", role: "directeur", actif: true, remplacantJusquau: null },
    { id: "Compta", nom: "Compta Démo", email: "", role: "comptable", actif: true, remplacantJusquau: null },
  ];
  afficher(<AApprouver />, "superadmin");
  await cliquer("Approuver");
  expect(faux.decider).not.toHaveBeenCalled();
  expect(within(screen.getByLabelText("Au nom de")).getAllByRole("option").map((x) => x.textContent)).toEqual(["Choisir", "Dir Démo, Directeur exécutif"]);
  await userEvent.selectOptions(screen.getByLabelText("Au nom de"), "Dir");
  await remplir("Motif", "Téléphone en panne");
  await cliquer("Commencer");
  await cliquer("Approuver");
  expect(faux.decider).toHaveBeenCalledTimes(1);
  definirAssistance("u1", null);
});

test("une dépense saisie en mon nom ne s'approuve pas par moi, et dit qui a agi", () => {
  const note = { id: "j1", par: "u9", pour: "u1", pourNom: "Compte Démo", motif: "Téléphone en panne", action: "dépense saisie", objet: "depenses/d1", propre: false, le: 1 };
  poser(finances({ depenses: [depense({ saisiPar: "u9", pour: "u1" })], assistances: [note] }));
  afficher(<AApprouver />, "directeur");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  expect(screen.getByText(/fait par le super administrateur au nom de Compte Démo/)).toBeTruthy();
});

test("rapprochement : le relevé se pointe, l'écart s'explique et la pièce est demandée", async () => {
  poser(finances({ ecritures: [ecriture({ id: "a", date: jour, annee, montant: 50000 }), ecriture({ id: "b", date: jour, annee, type: "depense", rubrique: "loyer", montant: 15000, cents: 15000, libelle: "Loyer d'essai" })] }));
  const { container } = afficher(<Rapprochements />, "comptable");
  await cliquer("Banque, dollars");
  await remplir(/^Solde du relevé de banque/, "500");
  expect(screen.getByRole("status").textContent).toContain("150,00 $");
  await userEvent.click(screen.getByLabelText(/Loyer d'essai/));
  expect(screen.getByRole("status").textContent).toContain("Aucun écart");
  await cliquer("Enregistrer le rapprochement");
  expect(screen.getByRole("alert").textContent).toContain("Photographiez");
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], "r.jpg", { type: "image/jpeg" }));
  await screen.findByText("Pièce photographiée.");
  await cliquer("Enregistrer le rapprochement");
  expect(faux.enregistrerComptage.mock.calls[0]![1]).toMatchObject({ compte: "banque_usd", montant: 50000, nonPointees: ["b"], explication: "", piece: "data:image/webp;base64,AA" });
  cleanup();
  afficher(<Rapprochements />, "tresorier");
  expect(screen.queryByRole("button", { name: "Enregistrer le rapprochement" })).toBeNull();
});
