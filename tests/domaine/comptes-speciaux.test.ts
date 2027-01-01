import { expect, test } from "vitest";
import { comptesARapprocher } from "../../src/domaine/cloture";
import { COMPTES, deviseDuCompte, lireComptes, nomDuCompte, nommerComptes, type CompteId } from "../../src/domaine/comptes";
import { cleDuNom, comptesDePaiement, controlerNom, controlerReversement, controlerVirement, etatDuCompte, lignesDeSituation, obstaclesALaFermeture, situationEnTableur, situationGenerale, sommesBloquees, type CompteSpecial, type Virement } from "../../src/domaine/comptes-speciaux";
import { etatAnnuel } from "../../src/domaine/etats";
import { soldes, tenirLivre } from "../../src/domaine/livre";
import { ecriture } from "../ecrans/outils-lot2";

const A = "banque_usd_aaaaaaaaaaaaaaaaaaaa" as CompteId;
const B = "mobile_cdf_bbbbbbbbbbbbbbbbbbbb" as CompteId;
const special = (o: Partial<CompteSpecial> = {}): CompteSpecial => ({ id: A, nom: "Fonds essai", cle: "fonds-essai", projetId: null, fermeLe: null, par: "u9", parNom: "Démo", le: 1, ...o });
const virement = (o: Partial<Virement> = {}): Virement => ({ id: "v1", de: "banque_usd", vers: A, montant: 20000, taux: 2800, par: "u9", parNom: "Démo", le: 1, ...o });
const oui = [{ id: A, approuve: true }];

test("la devise et le nom d'un compte spécial viennent de son identifiant, puis du nom choisi", () => {
  expect([deviseDuCompte(A), deviseDuCompte(B)]).toEqual(["USD", "CDF"]);
  expect(nomDuCompte(B)).toBe("Monnaie mobile, francs (compte spécial)");
  nommerComptes([{ id: B, nom: "Fonds mobile" }]);
  expect(nomDuCompte(B)).toBe("Fonds mobile");
  expect(nomDuCompte("caisse_usd")).toBe("Caisse, dollars");
});

test("état d'un compte", () => {
  expect(etatDuCompte(special(), [])).toBe("attente");
  expect(etatDuCompte(special(), [{ id: A, approuve: false }])).toBe("rejete");
  expect(etatDuCompte(special(), oui)).toBe("ouvert");
  expect(etatDuCompte(special({ fermeLe: 5 }), oui)).toBe("ferme");
});

test("un nom est unique, sans tenir compte de la casse ni des espaces", () => {
  expect(cleDuNom("  Fonds  Essai ")).toBe("fonds-essai");
  expect(controlerNom(" ", [], [])).toEqual(["Indiquez un nom."]);
  expect(controlerNom("FONDS essai", [special()], [])).toEqual(["Ce nom est déjà pris."]);
  expect(controlerNom("Fonds essai", [special()], oui, A)).toEqual([]);
  expect(controlerNom("Fonds essai", [special()], [{ id: A, approuve: false }])).toEqual([]);
  expect(controlerNom("Banque, dollars", [], [])).toEqual(["Ce nom est déjà pris."]);
});

test("un virement en attente bloque la somme d'origine jusqu'à la décision", () => {
  const deux = [virement(), virement({ id: "v2", montant: 5000 })];
  expect(sommesBloquees(deux, []).get("banque_usd")).toBe(25000);
  // Rejeté ou approuvé, il ne bloque plus : dans le second cas, l'argent est parti.
  expect(sommesBloquees(deux, [{ id: "v1", approuve: false }, { id: "v2", approuve: true }]).size).toBe(0);
  expect(controlerVirement({ de: "banque_usd", vers: A, montant: 5001 }, 30000 - 25000)).toEqual(["Solde insuffisant sur le compte d'origine."]);
  expect(controlerVirement({ de: "banque_usd", vers: A, montant: 5000 }, 5000)).toEqual([]);
  expect(controlerVirement({ de: "", vers: "", montant: null }, 0)).toHaveLength(3);
});

const reversement = (o: Partial<Virement> = {}) => virement({ id: "r1", de: A, vers: "banque_usd", montant: 6000, motif: "Fin du projet", accord: "", piece: false, projetId: null, ...o });

test("un reversement demande un motif, et l'accord du bailleur si le compte est lié à un projet", () => {
  const r = { de: A, vers: "banque_usd", montant: 6000, motif: "Fin du projet", accord: "", piece: false, projetId: null };
  expect(controlerReversement(r, 6000)).toEqual([]);
  expect(controlerReversement(r, 5999)).toEqual(["Solde insuffisant sur le compte spécial."]);
  expect(controlerReversement({ ...r, motif: " " }, 6000)).toEqual(["Indiquez le motif."]);
  const lie = { ...r, projetId: "p1" };
  expect(controlerReversement(lie, 6000)).toEqual(["Joignez l'accord du bailleur, ou indiquez sa référence."]);
  expect([controlerReversement({ ...lie, accord: "Lettre" }, 6000), controlerReversement({ ...lie, piece: true }, 6000)]).toEqual([[], []]);
  expect(controlerReversement({ ...r, de: "", vers: "", montant: null, motif: "" }, 0)).toHaveLength(4);
});

test("un reversement en attente bloque la somme sur le compte spécial, sans la compter deux fois dans la situation", () => {
  const comptes = lireComptes([], [{ id: A, ferme: false }]);
  const bloquees = sommesBloquees([reversement()], []);
  expect(bloquees.get(A)).toBe(6000);
  const s = situationGenerale(soldes(livre(), comptes), bloquees, null);
  expect([s.total.USD, s.reserve.USD, s.bloque.USD, s.aReverser.USD, s.disponible.USD]).toEqual([60000, 15000, 0, 6000, 45000]);
  expect(lignesDeSituation(s)).toHaveLength(8);
});

test("un reversement exécuté déplace l'argent : ni recette ni dépense", () => {
  const comptes = lireComptes([], [{ id: A, ferme: false }]);
  const avec = tenirLivre({
    ecritures: [ecriture({ compte: A, montant: 10000, cents: 10000 })],
    mouvements: [{ id: "r1", type: "virement", de: A, vers: "banque_usd", montantDe: 10000, montantVers: 10000, taux: 2800, date: "2026-12-12", annee: 2026, libelle: "Reversement : fin", saisiPar: "u9", creeLe: 3 }],
    exercices: [], annulees: new Map(), comptes,
  }).lignes;
  const e = etatAnnuel({ annee: 2026, lignes: avec, comptes, exercices: [], correspondance: {}, tauxCloture: 2800 });
  expect(e.tresorerie.at(-1)).toMatchObject({ compte: A, entrees: 10000, internes: -10000, cloture: 0 });
  expect(e.clotureCents).toBe(10000);
  expect(soldes(avec, comptes).banque_usd).toBe(10000);
});

test("un compte lié à un projet ne paie que ce projet, un compte sans projet paie tout", () => {
  const comptes = lireComptes([], [{ id: A, ferme: false }]);
  const avec = (projetId: string | null, pour?: string) => comptesDePaiement(comptes, [special({ projetId })], "USD", pour).includes(A);
  expect([avec(null), avec(null, "p1"), avec("p1", "p1"), avec("p1", "p2"), avec("p1")]).toEqual([true, true, true, false, false]);
  expect(comptesDePaiement(comptes, [special()], "CDF")).not.toContain(A);
  expect(comptesDePaiement(lireComptes([], [{ id: A, ferme: true }]), [special({ fermeLe: 1 })], "USD")).toEqual(COMPTES.filter((c) => c.endsWith("usd")));
});

test("un compte se ferme à zéro, sans rien en attente", () => {
  expect(obstaclesALaFermeture({ solde: 0, virements: 0, annulations: 0 })).toEqual([]);
  expect(obstaclesALaFermeture({ solde: 1, virements: 1, annulations: 1 })).toHaveLength(3);
});

const livre = (comptes = lireComptes([], [{ id: A, ferme: false }])) => tenirLivre({
  ecritures: [ecriture({ compte: "banque_usd", montant: 50000 }), ecriture({ id: "e2", compte: A, montant: 10000, cents: 10000 }), ecriture({ id: "e3", compte: "caisse_cdf", montant: 280000, cents: 10000, devise: "CDF" })],
  mouvements: [{ id: "v0", type: "virement", de: "banque_usd", vers: A, montantDe: 5000, montantVers: 5000, taux: 2800, date: "2026-12-11", annee: 2026, libelle: "", saisiPar: "u9", creeLe: 2 }],
  exercices: [], annulees: new Map(), comptes,
}).lignes;

test("situation générale : types, devises, réservé, bloqué, disponible et estimation", () => {
  const comptes = lireComptes([], [{ id: A, ferme: false }]);
  const s = situationGenerale(soldes(livre(), comptes), sommesBloquees([virement()], []), { taux: 2800, date: "2026-12-10" });
  expect(s.lieux.map((l) => [l.nom, l.USD, l.CDF])).toEqual([["Caisse", 0, 280000], ["Banque", 60000, 0], ["Monnaie mobile", 0, 0]]);
  expect([s.total, s.reserve, s.bloque, s.disponible]).toEqual([{ USD: 60000, CDF: 280000 }, { USD: 15000, CDF: 0 }, { USD: 20000, CDF: 0 }, { USD: 25000, CDF: 280000 }]);
  expect([s.totalCents, s.disponibleCents]).toEqual([70000, 35000]);
  expect(situationGenerale(soldes(livre(), comptes), new Map(), null).totalCents).toBeNull();
  expect(lignesDeSituation(s)).toHaveLength(7);
  const csv = situationEnTableur(s, [{ id: A, nom: "Fonds essai", solde: 15000 }]);
  expect(csv).toContain("Situation générale;Disponible, hors réservé et bloqué;250;280000");
  expect(csv).toContain("Comptes;Fonds essai;150;");
  expect(csv).toContain("Estimation;Taux du 10/12/2026;;2800");
});

test("les états annuels et la clôture comptent les comptes spéciaux", () => {
  const comptes = lireComptes([], [{ id: A, ferme: false }]);
  const e = etatAnnuel({ annee: 2026, lignes: livre(), comptes, exercices: [], correspondance: {}, tauxCloture: 2800 });
  expect(e.tresorerie.at(-1)).toMatchObject({ compte: A, entrees: 10000, internes: 5000, cloture: 15000 });
  expect(e.clotureCents).toBe(70000);
  expect(e.ecartDeChangeCents).toBe(0);
  const aFaire = (c: typeof comptes, lignes = livre()) => comptesARapprocher({ annee: 2026, lignes, comptes: c, comptages: [] });
  expect(aFaire(comptes)).toContain(A);
  const ferme = lireComptes([], [{ id: A, ferme: true }]);
  expect(aFaire(ferme)).toContain(A);
  expect(aFaire(ferme, livre().filter((l) => l.compte !== A))).not.toContain(A);
});
