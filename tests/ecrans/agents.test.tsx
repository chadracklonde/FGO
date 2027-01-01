import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AGENT_VIDE, type Agent } from "../../src/domaine/agents";
import { aujourdhui, moisDe } from "../../src/domaine/mois";
import { netDe, totauxDePaie, type ElementDePaie, type Paie } from "../../src/domaine/paie";
import { lireReglagesRetenues } from "../../src/domaine/retenues";
import { copieService, lireReglagesAgents, type CarteDeService } from "../../src/domaine/service";
import { definirAssistance } from "../../src/donnees/assistance";
import { CarteService } from "../../src/ecrans/agents/CarteService";
import { Bulletin } from "../../src/ecrans/agents/Bulletin";
import { FicheAgent } from "../../src/ecrans/agents/Fiche";
import { ListeAgents } from "../../src/ecrans/agents/Liste";
import { PaieDuMois } from "../../src/ecrans/agents/Paie";
import { afficher } from "./outils";
import { agents, ecriture, finances } from "./outils-lot2";

const f = vi.hoisted(() => ({
  agents: null as unknown, finances: null as unknown, retenues: null as unknown, annuaire: [] as unknown[],
  creerAgent: vi.fn(), modifierAgent: vi.fn(), fixerConditions: vi.fn(), noterConge: vi.fn(), lireImageAgent: vi.fn(),
  demanderAvance: vi.fn(), nomDeListe: () => "paie du mois", envoyerPaie: vi.fn(), decider: vi.fn(), donnerAvis: vi.fn(), payerPaie: vi.fn(),
  preparerCarteService: vi.fn(), validerCarteService: vi.fn(), changerEtatService: vi.fn(), remplacerCarteService: vi.fn(), noterImpressionService: vi.fn(), terminerEngagement: vi.fn(),
  lireImages: vi.fn(), imprimer: vi.fn(), preparerFichiers: vi.fn(),
}));
vi.mock("../../src/donnees/suivi", () => ({ useAgents: (actif: boolean) => (actif ? f.agents : null), useFinances: (actif: boolean) => (actif ? f.finances : null) }));
vi.mock("../../src/donnees/agents", () => f);
vi.mock("../../src/donnees/paie", () => f);
vi.mock("../../src/donnees/service", () => f);
vi.mock("../../src/donnees/circuit", () => f);
vi.mock("../../src/donnees/administration", () => ({ useListe: () => ({ liste: f.annuaire, erreur: false }) }));
vi.mock("../../src/donnees/cartes", () => f);
vi.mock("../../src/impressions/imprimer", () => f);
vi.mock("../../src/impressions/fichiers", async (o) => ({ ...(await o<object>()), preparerFichiers: f.preparerFichiers }));
vi.mock("../../src/donnees/reglages", () => ({ useParametre: (id: string, lire: (x: unknown) => unknown) => (id === "seuils" ? lire({}) : id === "retenues" ? f.retenues : lireReglagesAgents({ telephonePerte: "000 111" })), enregistrerParametre: vi.fn() }));
afterEach(() => { cleanup(); definirAssistance("", null); });
beforeEach(() => {
  Object.values(f).forEach((x) => { if (vi.isMockFunction(x)) x.mockReset(); });
  f.lireImageAgent.mockResolvedValue("data:image/png;base64,AA");
  f.retenues = lireReglagesRetenues({});
  f.finances = finances();
});

const jour = aujourdhui();
const mois = moisDe(jour);
const agent = (o: Partial<Agent> = {}): Agent => ({ ...AGENT_VIDE, id: "a1", matricule: "A-001", nom: "Exemple", prenom: "Patrick", fonction: "Chargé des programmes", service: "Programmes", lieuNaissance: "Ville-Exemple", dateNaissance: "1990-03-12", adresse: "Avenue fictive 4", debut: "2026-02-01", creePar: "u9", ...o });
const salaire = (montant: number) => ({ depuis: "2026-02", salaire: { montant, devise: "USD" as const }, primes: [] });
const ligne = (a: Agent, elements: ElementDePaie[]) => ({ matricule: a.matricule, nom: "EXEMPLE Patrick", fonction: a.fonction, elements, net: netDe(elements) });
const liste = (o: Partial<Paie> = {}): Paie => {
  const lignes = o.lignes ?? { a1: ligne(agent(), [{ nature: "salaire", libelle: "Salaire", montant: 25000, devise: "USD" }]) };
  return { id: `${mois}_1`, mois, rang: 1, lignes, totaux: totauxDePaie(lignes), taux: null, cents: totauxDePaie(lignes).USD, prepareePar: "u9", prepareeParNom: "Comptable Démo", ...o };
};
const carte = (o: Partial<CarteDeService> = {}): CarteDeService & { id: string } => ({ id: "c".repeat(32), code: "c".repeat(32), agentId: "a1", numero: "S-001", etat: "active", delivreeLe: jour, expireLe: "2099-01-01", copie: copieService(agent(), "S-001", "data:image/png;base64,AA", jour, "2099-01-01"), ...o });
const validation = { id: "c".repeat(32), code: "c".repeat(32), par: "u1", nom: "Compte Démo", fonction: "Directeur exécutif", absenceDirecteur: false, le: 1 } as never;
const clic = (nom: string | RegExp) => userEvent.click(screen.getByRole("button", { name: nom }));

test("la liste cherche par nom ou matricule et cache les engagements terminés", async () => {
  f.agents = agents({ agents: [agent(), agent({ id: "a2", matricule: "A-002", nom: "Démo", fin: "2026-03-01" })], cartes_service: [carte()], validations_service: [validation] });
  afficher(<ListeAgents />, "directeur");
  expect(screen.getByText("1 agent affiché sur 2")).toBeTruthy();
  expect(screen.getByText("Validée")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Nouvel agent" })).toBeNull();
  await userEvent.selectOptions(screen.getByLabelText("Engagement"), "");
  await userEvent.type(screen.getByLabelText("Rechercher"), "a-002");
  expect(screen.getByText(/DÉMO Patrick/)).toBeTruthy();
});

test("le conseil ne voit pas les agents", () => {
  f.agents = agents({ agents: [agent()] });
  afficher(<ListeAgents />, "ca_lecture");
  expect(screen.queryByText(/EXEMPLE/)).toBeNull();
});

test("un nouvel agent sans fonction est refusé, puis enregistré", async () => {
  f.agents = agents();
  f.creerAgent.mockReturnValue(agent());
  afficher(<FicheAgent agentId={null} nouveau />, "secretaire");
  await userEvent.type(screen.getByLabelText("Nom"), "Exemple");
  await userEvent.type(screen.getByLabelText("Prénom"), "Patrick");
  fireEvent.change(screen.getByLabelText("Début"), { target: { value: "2027-01-01" } });
  await clic("Enregistrer");
  expect(screen.getByRole("alert").textContent).toContain("fonction");
  await userEvent.type(screen.getByLabelText("Fonction"), "Secrétaire");
  await clic("Enregistrer");
  expect(f.creerAgent.mock.calls[0]![1]).toMatchObject({ nom: "Exemple", fonction: "Secrétaire", debut: "2027-01-01" });
});

test("une prime s'ajoute aux conditions du mois sans effacer le salaire", async () => {
  f.agents = agents({ agents: [agent()], remunerations: [{ id: "a1", conditions: [salaire(25000)] }] });
  afficher(<FicheAgent agentId="a1" />, "comptable");
  await clic("Rémunération");
  await userEvent.selectOptions(screen.getByLabelText("Élément"), "prime");
  await userEvent.type(screen.getByLabelText("Nom de la prime"), "Transport");
  await userEvent.type(screen.getByLabelText("Montant"), "30");
  await clic("Ajouter ce montant");
  expect(f.fixerConditions.mock.calls[0]![3]).toEqual({ depuis: mois, salaire: { montant: 25000, devise: "USD" }, primes: [{ libelle: "Transport", montant: 3000, devise: "USD" }] });
});

test("la fin d'engagement se confirme et annule la carte en cours", async () => {
  f.agents = agents({ agents: [agent()], cartes_service: [carte()] });
  afficher(<FicheAgent agentId="a1" />, "secretaire");
  await clic("Mettre fin à l'engagement");
  expect(f.terminerEngagement).not.toHaveBeenCalled();
  await clic(/^Confirmer la fin/);
  expect(f.terminerEngagement.mock.calls[0]!.slice(2)).toEqual([jour, [expect.objectContaining({ numero: "S-001" })]]);
});

test("le directeur lit la fiche sans la modifier", () => {
  f.agents = agents({ agents: [agent()] });
  afficher(<FicheAgent agentId="a1" />, "directeur");
  expect(screen.queryByRole("button", { name: "Modifier" })).toBeNull();
  expect(screen.queryByText("Fin d'engagement")).toBeNull();
});

test("le secrétaire administratif n'ouvre pas la paie", () => {
  f.agents = agents({ agents: [agent()] });
  afficher(<PaieDuMois />, "secretaire");
  expect(screen.getByText(/Votre rôle ne donne pas accès/)).toBeTruthy();
});

test("la paie se prépare, s'ajuste à la main et part à l'approbation", async () => {
  f.agents = agents({ agents: [agent()], remunerations: [{ id: "a1", conditions: [salaire(25000)] }] });
  afficher(<PaieDuMois />, "comptable");
  expect(screen.getByText("À préparer")).toBeTruthy();
  expect(screen.queryByText("IPR")).toBeNull();
  await clic(/^Ajuster/);
  await userEvent.type(screen.getByLabelText("IRPP"), "15");
  await userEvent.type(screen.getByLabelText("CNSS"), "12,50");
  await clic("Garder");
  await clic("Envoyer la liste à approuver");
  expect(f.envoyerPaie.mock.calls[0]![4]).toBeNull();
  const lignes = f.envoyerPaie.mock.calls[0]![3];
  expect(f.envoyerPaie.mock.calls[0]!.slice(1, 3)).toEqual([mois, 1]);
  expect(lignes.a1.net).toEqual({ USD: 22250, CDF: 0 });
  expect(lignes.a1.elements.slice(1)).toEqual([{ nature: "retenue", libelle: "IRPP", montant: 1500, devise: "USD" }, { nature: "retenue", libelle: "CNSS", montant: 1250, devise: "USD" }]);
});

test("une liste avec des francs demande le taux du jour, qui décide du circuit", async () => {
  f.agents = agents({ agents: [agent()], remunerations: [{ id: "a1", conditions: [{ ...salaire(25000), primes: [{ libelle: "Transport", montant: 280000, devise: "CDF" }] }] }] });
  afficher(<PaieDuMois />, "comptable");
  await clic("Envoyer la liste à approuver");
  expect(f.envoyerPaie).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText(/^Taux du jour/), "2800");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  expect(screen.getByText(/350,00/)).toBeTruthy();
  await clic("Envoyer la liste à approuver");
  expect(f.envoyerPaie.mock.calls[0]![4]).toBe(2800);
});

test("les retenues proposées ne s'appliquent que si la personne les reprend ; sans barème du mois, pas d'IRPP", async () => {
  f.agents = agents({ agents: [agent()], remunerations: [{ id: "a1", conditions: [salaire(25000)] }] });
  f.retenues = lireReglagesRetenues({ irpp: { ...lireReglagesRetenues({}).irpp, de: "2020-01", a: "2020-12" } });
  afficher(<PaieDuMois />, "comptable");
  await clic(/^Ajuster/);
  expect((screen.getByLabelText("CNSS") as HTMLInputElement).value).toBe("");
  await clic("Reprendre les montants proposés");
  expect((screen.getByLabelText("CNSS") as HTMLInputElement).value).toBe("12,50");
  expect((screen.getByLabelText("IRPP") as HTMLInputElement).value).toBe("");
  expect(screen.getByText(/barème .* à confirmer/i)).toBeTruthy();
});

test("la liste s'approuve, sauf par qui l'a préparée, et un total faux bloque", async () => {
  f.agents = agents({ agents: [agent()], paies: [liste()] });
  afficher(<PaieDuMois />, "directeur");
  await clic("Approuver");
  expect(f.decider.mock.calls[0]!.slice(1, 3)).toEqual([{ genre: "paies", id: `${mois}_1`, nom: expect.any(String), auteur: "u9" }, true]);
  cleanup();
  f.agents = agents({ agents: [agent()], paies: [liste({ prepareePar: "u1" })] });
  afficher(<PaieDuMois />, "directeur");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  cleanup();
  f.decider.mockReset();
  f.agents = agents({ agents: [agent()], paies: [liste({ totaux: { USD: 1, CDF: 0 } })] });
  afficher(<PaieDuMois />, "directeur");
  await clic("Approuver");
  expect(screen.getByRole("alert").textContent).toContain("total");
  expect(f.decider).not.toHaveBeenCalled();
});

test("au-dessus du seuil, le Directeur donne un avis, puis le Président approuve", async () => {
  const p = liste({ lignes: { a1: ligne(agent(), [{ nature: "salaire", libelle: "Salaire", montant: 40000, devise: "USD" }]) } });
  f.agents = agents({ agents: [agent()], paies: [p] });
  afficher(<PaieDuMois />, "president");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  cleanup();
  afficher(<PaieDuMois />, "directeur");
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  await clic("Avis favorable");
  expect(f.donnerAvis).toHaveBeenCalledOnce();
  cleanup();
  f.agents = agents({ agents: [agent()], paies: [p], avis_paies: [{ id: p.id, favorable: true, motif: "", qualite: "directeur", par: "u5", parNom: "Directeur Démo", le: 1 }] });
  afficher(<PaieDuMois />, "president");
  await clic("Approuver");
  expect(f.decider).toHaveBeenCalledOnce();
});

test("le Directeur qui figure sur la liste la transmet au Président", async () => {
  f.annuaire = [{ id: "u1", role: "directeur", actif: true }];
  f.agents = agents({ agents: [agent()], paies: [liste()], agents_comptes: [{ id: "u1", agentId: "a1" }] });
  afficher(<PaieDuMois />, "directeur");
  expect(screen.getByText(/vous concerne/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Approuver" })).toBeNull();
  await clic("Avis favorable");
  expect(f.donnerAvis).toHaveBeenCalledOnce();
  f.annuaire = [];
});

test("le super admin n'approuve qu'au nom d'une personne", async () => {
  f.agents = agents({ agents: [agent()], paies: [liste()] });
  afficher(<PaieDuMois />, "superadmin");
  await clic("Approuver");
  expect(f.decider).not.toHaveBeenCalled();
  definirAssistance("u1", { pour: { uid: "u5", nom: "Directeur Démo", email: "", role: "directeur", actif: true, remplacantJusquau: null }, motif: "Essai" });
  await clic("Approuver");
  expect(f.decider).toHaveBeenCalledOnce();
});

test("la liste approuvée se paie une fois le taux confirmé", async () => {
  f.agents = agents({ agents: [agent()], paies: [liste()], approbations_paies: [{ id: `${mois}_1`, approuve: true, motif: "", par: "u5", parNom: "Directeur Démo", le: 1 }] });
  f.finances = finances({ comptes: [{ id: "caisse_usd", ouverture: 1, ouvertLe: "2026-01-01" }] });
  afficher(<PaieDuMois />, "comptable");
  await clic("Marquer la liste payée");
  await userEvent.type(screen.getByLabelText(/^Taux/), "2800");
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await clic("Enregistrer le paiement");
  expect(screen.getByRole("alert").textContent).toBe("Solde insuffisant sur ce compte.");
  cleanup();
  f.finances = finances({ comptes: [{ id: "caisse_usd", ouverture: 1000000, ouvertLe: "2026-01-01" }, { id: "caisse_cdf", ouverture: 1000000000, ouvertLe: "2026-01-01", taux: 2800 }] });
  afficher(<PaieDuMois />, "comptable");
  await clic("Marquer la liste payée");
  await userEvent.type(screen.getByLabelText(/^Taux/), "2800");
  await clic("Enregistrer le paiement");
  expect(f.payerPaie).not.toHaveBeenCalled();
  await userEvent.click(screen.getByLabelText(/Je confirme ce taux/));
  await clic("Enregistrer le paiement");
  expect(f.payerPaie.mock.calls[0]!.slice(2)).toEqual([{ comptes: { USD: "caisse_usd", CDF: "caisse_cdf" }, taux: 2800, date: jour }]);
});

test("bulletin d'un salarié et reçu d'un bénévole indemnisé", () => {
  const p = liste({ lignes: { a1: ligne(agent(), [{ nature: "salaire", libelle: "Salaire", montant: 25000, devise: "USD" }, { nature: "retenue", libelle: "IRPP", montant: 1500, devise: "USD" }]) } });
  f.agents = agents({ agents: [agent()], paies: [p] });
  f.finances = finances({ ecritures: [ecriture({ id: `paie_${mois}_1_usd`, type: "depense", rubrique: "remuneration", date: jour, compte: "caisse_usd" })] });
  afficher(<Bulletin paieId={p.id} agentId="a1" />, "comptable");
  expect(screen.getByText("BULLETIN DE PAIE")).toBeTruthy();
  expect(screen.getByText("Net payé").parentElement!.textContent).toContain("235,00 $");
  expect(screen.getByText(/en espèces/)).toBeTruthy();
  expect(screen.queryByText("Compte Démo", { selector: ".document *" })).toBeNull();
  cleanup();
  f.agents = agents({ agents: [agent({ statut: "benevole_indemnise" })], paies: [p] });
  afficher(<Bulletin paieId={p.id} agentId="a1" />, "comptable");
  expect(screen.getByText("REÇU D'INDEMNITÉ")).toBeTruthy();
});

test("la carte se prépare seulement quand rien ne manque", async () => {
  f.agents = agents({ agents: [agent({ service: "" })] });
  afficher(<CarteService agentId="a1" />, "secretaire");
  await screen.findByAltText("Photo de l'agent");
  await clic("Préparer la carte");
  expect(screen.getByRole("alert").textContent).toContain("le service");
  await userEvent.type(screen.getByLabelText("Service"), "Programmes");
  await clic("Préparer la carte");
  expect(f.modifierAgent.mock.calls[0]![2]).toMatchObject({ service: "Programmes" });
  expect(f.preparerCarteService.mock.calls[0]![1]).toMatchObject({ service: "Programmes" });
});

test("le directeur valide ; l'impression attend le choix du support", async () => {
  f.agents = agents({ agents: [agent()], cartes_service: [carte()] });
  afficher(<CarteService agentId="a1" />, "directeur");
  await clic("Valider la carte");
  expect(f.validerCarteService.mock.calls[0]![2]).toBe("Directeur exécutif");
  cleanup();
  f.agents = agents({ agents: [agent()], cartes_service: [carte()], validations_service: [validation] });
  f.lireImages.mockResolvedValue({ signature: "data:image/png;base64,AA", sceau: "data:image/png;base64,AA", nom: "Compte Démo", fonction: "Directeur exécutif" });
  afficher(<CarteService agentId="a1" />, "directeur");
  for (const r of screen.getAllByRole("radio") as HTMLInputElement[]) expect(r.checked).toBe(false);
  await clic("Imprimer la carte");
  expect(screen.getByRole("alert").textContent).toContain("support");
  expect(f.imprimer).not.toHaveBeenCalled();
  await userEvent.click(screen.getByLabelText(/Carte PVC \(imprimante/));
  await clic("Imprimer la carte");
  await vi.waitFor(() => expect(f.imprimer).toHaveBeenCalledWith(expect.anything(), "size:54mm 85.6mm;margin:0"));
  expect(f.noterImpressionService.mock.calls[0]!.slice(2)).toEqual([true, "pvc"]);
});

test("carte de service sur Epson : recto et verso téléchargés, impression notée seulement si les fichiers sont prêts", async () => {
  f.agents = agents({ agents: [agent()], cartes_service: [carte()], validations_service: [validation] });
  f.lireImages.mockResolvedValue({ signature: "data:image/png;base64,AA", sceau: "data:image/png;base64,AA", nom: "Compte Démo", fonction: "Directeur exécutif" });
  afficher(<CarteService agentId="a1" />, "directeur");
  await userEvent.click(screen.getByLabelText(/Epson Photo/));
  expect(screen.getByText(/imprimables au jet d'encre/)).toBeTruthy();
  f.preparerFichiers.mockRejectedValueOnce(new Error("panne"));
  await clic("Télécharger le recto et le verso");
  expect((await screen.findByRole("alert")).textContent).toContain("Rien n'est enregistré");
  expect(f.noterImpressionService).not.toHaveBeenCalled();
  const enregistrer = vi.fn();
  let images = 0;
  f.preparerFichiers.mockImplementationOnce(async (e: HTMLElement) => { images = e.querySelectorAll('img[src="data:image/png;base64,AA"]').length; return enregistrer; });
  await clic("Télécharger le recto et le verso");
  await vi.waitFor(() => expect(enregistrer).toHaveBeenCalledTimes(1));
  expect(images).toBe(3); // photo, signature et sceau
  expect(f.noterImpressionService.mock.calls[0]!.slice(2)).toEqual([true, "epson"]);
  expect(f.imprimer).not.toHaveBeenCalled();
});

test("carte de service, impression directe : recto puis verso, une seule impression notée", async () => {
  localStorage.clear();
  f.agents = agents({ agents: [agent()], cartes_service: [carte()], validations_service: [validation] });
  f.lireImages.mockResolvedValue({ signature: "data:image/png;base64,AA", sceau: "data:image/png;base64,AA", nom: "Compte Démo", fonction: "Directeur exécutif" });
  afficher(<CarteService agentId="a1" />, "directeur");
  await userEvent.click(screen.getByLabelText(/Impression directe/));
  await clic("1. Imprimer le recto");
  await vi.waitFor(() => expect(f.imprimer).toHaveBeenCalledTimes(1));
  const [recto, page] = f.imprimer.mock.calls[0]! as [HTMLElement, string];
  expect(page).toContain("A4 portrait");
  expect(recto.querySelectorAll(".face.recto")).toHaveLength(1);
  expect(recto.querySelector(".face.verso")).toBeNull();
  expect(recto.querySelector<HTMLElement>(".face")!.style.transform).toBe("");
  expect(recto.querySelectorAll('img[src="data:image/png;base64,AA"]')).toHaveLength(3);
  expect(f.noterImpressionService.mock.calls.map((c) => c.slice(2))).toEqual([[true, "epson"]]);
  await clic("2. Imprimer le verso");
  await vi.waitFor(() => expect(f.imprimer).toHaveBeenCalledTimes(2));
  expect(f.imprimer.mock.calls[1]![0].querySelectorAll(".face.verso")).toHaveLength(1);
  expect(f.noterImpressionService).toHaveBeenCalledTimes(1);
  // Un verso seul, sans recto juste avant, laisse une trace.
  await clic("2. Imprimer le verso");
  await vi.waitFor(() => expect(f.noterImpressionService).toHaveBeenCalledTimes(2));
});

test("une carte modifiée se refait et repasse à valider", async () => {
  f.agents = agents({ agents: [agent()], cartes_service: [carte()], validations_service: [validation] });
  afficher(<CarteService agentId="a1" />, "secretaire");
  const champ = screen.getByLabelText("Fonction");
  await userEvent.clear(champ);
  await userEvent.type(champ, "Coordinateur");
  await clic("Enregistrer et refaire la carte");
  expect(f.remplacerCarteService.mock.calls[0]!.at(-1)).toBe("annulee");
  expect(f.remplacerCarteService.mock.calls[0]![2]).toMatchObject({ fonction: "Coordinateur" });
});

test("une carte suspendue ne s'imprime pas et peut être rétablie", async () => {
  f.agents = agents({ agents: [agent()], cartes_service: [carte({ etat: "suspendue" })], validations_service: [validation] });
  afficher(<CarteService agentId="a1" />, "directeur");
  expect(screen.queryByRole("button", { name: /^Imprimer/ })).toBeNull();
  await clic("Rétablir");
  expect(f.changerEtatService.mock.calls[0]!.slice(2)).toEqual(["active", true]);
});

test("le recto porte le nom de la personne qui a validé, jamais celui du super admin", () => {
  f.agents = agents({ agents: [agent()], cartes_service: [carte()], validations_service: [{ ...(validation as object), par: "u1", pour: "u5", nom: "Directeur Démo" } as never] });
  afficher(<CarteService agentId="a1" />, "superadmin");
  const recto = screen.getByLabelText("Recto de la carte de service");
  expect(within(recto).getByText("Directeur Démo")).toBeTruthy();
  expect(within(recto).queryByText("Compte Démo")).toBeNull();
  expect(screen.getByLabelText("Verso de la carte de service").textContent).toContain("000 111");
});
