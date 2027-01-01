import { expect, test } from "vitest";
import type { Agent, Conditions } from "../../src/domaine/agents";
import type { Ecriture } from "../../src/domaine/livre";
import { agentsDejaListes, approbateursRetenus, bulletin, controlerAvance, controlerPaie, ecritureDePaie, etatPaie, preparerLignes, restesDesAvances, totauxDePaie, type Avance, type LigneDePaie, type Paie } from "../../src/domaine/paie";

const agent = (id: string, o: Partial<Agent> = {}) => ({ id, matricule: id.toUpperCase(), nom: id, postnom: "", prenom: "Essai", fonction: "Agent", debut: "2026-01-01", fin: null, ...o }) as Agent;
const salaire = (montant: number, o: Partial<Conditions> = {}): Conditions[] => [{ depuis: "2026-01", salaire: { montant, devise: "USD" }, primes: [], ...o }];
const avance: Avance = { id: "av", agentId: "a", montant: 10000, devise: "USD", date: "2027-01-05", motif: "", mensualite: 4000, creePar: "u" };
const paie = (lignes: Record<string, LigneDePaie>, o: Partial<Paie> = {}): Paie => ({ id: "2027-01_1", mois: "2027-01", rang: 1, lignes, totaux: totauxDePaie(lignes), prepareePar: "comptable", prepareeParNom: "C", ...o });
const preparer = (o: Partial<Parameters<typeof preparerLignes>[0]> = {}) => preparerLignes({ mois: "2027-01", agents: [agent("a")], conditions: { a: salaire(30000) }, avances: [], restes: new Map(), deja: new Set(), ...o });

test("salaire et primes, chacun dans sa devise, moins l'avance", () => {
  const l = preparer({ conditions: { a: salaire(30000, { primes: [{ libelle: "Transport", montant: 20000, devise: "CDF" }] }) }, avances: [avance], restes: new Map([["av", 10000]]) });
  expect(l.a!.net).toEqual({ USD: 26000, CDF: 20000 });
  expect(l.a!.elements.map((e) => [e.nature, e.montant, e.devise])).toEqual([["salaire", 30000, "USD"], ["prime", 20000, "CDF"], ["avance", 4000, "USD"]]);
  expect(controlerPaie(paie(l))).toEqual([]);
});

test("les agents partis, sans conditions ou déjà sur une liste du mois sont écartés", () => {
  const agents = [agent("a"), agent("b"), agent("c", { fin: "2026-12-31" }), agent("d")];
  const conditions = { a: salaire(1), b: salaire(1), c: salaire(1) };
  expect(Object.keys(preparer({ agents, conditions, deja: new Set(["b"]) }))).toEqual(["a"]);
});

test("une avance de 100 $ retenue à 40 $ par mois donne 40, 40 puis 20", () => {
  const sortie = { id: "av", type: "depense" } as Ecriture;
  const paies: Paie[] = [];
  const retenues: number[] = [];
  for (const mois of ["2027-01", "2027-02", "2027-03", "2027-04"]) {
    const restes = restesDesAvances([avance], paies, new Set(), [sortie], new Set());
    const l = preparer({ mois, avances: [avance], restes });
    retenues.push(l.a!.elements.find((e) => e.nature === "avance")?.montant ?? 0);
    paies.push(paie(l, { id: `${mois}_1`, mois }));
  }
  expect(retenues).toEqual([4000, 4000, 2000, 0]);
});

test("le reste d'une avance suit les refus, les annulations et les remboursements", () => {
  const sortie = { id: "av", type: "depense" } as Ecriture;
  const p = paie(preparer({ avances: [avance], restes: new Map([["av", 10000]]) }));
  const reste = (refusees: string[], ecritures: Ecriture[], annulees: string[]) => restesDesAvances([avance], [p], new Set(refusees), ecritures, new Set(annulees)).get("av");
  expect(reste([], [sortie], [])).toBe(6000);
  expect(reste([p.id], [sortie], [])).toBe(10000);
  expect(reste([], [sortie], [ecritureDePaie(p.id, "USD")])).toBe(10000);
  expect(reste([], [], [])).toBe(0);
  expect(reste([], [sortie], ["av"])).toBe(0);
  expect(reste([], [sortie, { id: "r", type: "recette", avanceId: "av", montant: 1000 } as Ecriture], [])).toBe(5000);
});

test("la retenue ne dépasse pas ce que l'agent gagne dans cette devise", () => {
  const l = preparer({ conditions: { a: salaire(3000) }, avances: [avance], restes: new Map([["av", 10000]]) });
  expect(l.a!.net.USD).toBe(0);
});

test("une liste est refusée si un net est négatif, un total faux ou si elle est vide", () => {
  const l = preparer();
  expect(controlerPaie(paie({}))).toHaveLength(1);
  expect(controlerPaie(paie(l, { totaux: { USD: 1, CDF: 0 } }))[0]).toMatch(/total/i);
  const negatif = { a: { ...l.a!, elements: [...l.a!.elements, { nature: "retenue" as const, libelle: "IPR", montant: 40000, devise: "USD" as const }], net: { USD: -10000, CDF: 0 } } };
  expect(controlerPaie(paie(negatif)).join()).toMatch(/dépassent/);
});

test("un agent n'est repris dans le mois que si sa liste est refusée ou annulée en entier", () => {
  const p = paie(preparer({ conditions: { a: salaire(30000, { primes: [{ libelle: "T", montant: 5, devise: "CDF" }] }) } }));
  const deja = (refusees: string[], annulees: string[]) => [...agentsDejaListes("2027-01", [p], new Set(refusees), new Set(annulees))];
  expect(deja([], [])).toEqual(["a"]);
  expect(deja([p.id], [])).toEqual([]);
  expect(deja([], [ecritureDePaie(p.id, "USD")])).toEqual(["a"]);
  expect(deja([], [ecritureDePaie(p.id, "USD"), ecritureDePaie(p.id, "CDF")])).toEqual([]);
});

test("un approbateur absent de la liste suffit, un approbateur présent en demande un second", () => {
  const p = paie(preparer());
  const liens = { directeur: "a", sg: "b" };
  expect(approbateursRetenus(p, [], liens)).toBe(null);
  expect(approbateursRetenus(p, ["sg"], liens)).toEqual(["sg"]);
  expect(approbateursRetenus(p, ["directeur"], liens)).toBe(null);
  expect(approbateursRetenus(p, ["directeur", "sg"], liens)).toEqual(["sg"]);
  expect(approbateursRetenus(p, ["directeur", "sg"], { directeur: "a", sg: "a" })).toEqual(["directeur", "sg"]);
  expect(approbateursRetenus(p, ["comptable"], {})).toBe(null);
  expect(approbateursRetenus({ ...p, prepareePar: "admin", pour: "comptable" }, ["comptable"], {})).toBe(null);
});

test("états d'une liste", () => {
  const p = paie(preparer());
  const e = (o: object) => etatPaie(p, { refusee: false, approbations: [], liens: { directeur: "a" }, ecritures: new Set(), annulees: new Set(), ...o });
  expect(e({})).toBe("a_approuver");
  expect(e({ approbations: ["directeur"] })).toBe("a_completer");
  expect(e({ approbations: ["sg"] })).toBe("approuvee");
  expect(e({ approbations: ["sg"], ecritures: new Set([ecritureDePaie(p.id, "USD")]) })).toBe("payee");
  expect(e({ refusee: true })).toBe("refusee");
  expect(e({ approbations: ["sg"], ecritures: new Set([ecritureDePaie(p.id, "USD")]), annulees: new Set([ecritureDePaie(p.id, "USD")]) })).toBe("annulee");
});

test("bulletin d'un agent et contrôle d'une avance", () => {
  const p = paie(preparer({ avances: [avance], restes: new Map([["av", 10000]]) }));
  expect(bulletin(p, "a")).toMatchObject({ mois: "2027-01", matricule: "A", gains: [{ montant: 30000 }], retenues: [{ montant: 4000 }], net: { USD: 26000, CDF: 0 } });
  expect(bulletin(p, "z")).toBe(null);
  const s = { montant: 10000, devise: "USD" as const, taux: 2800, tauxConfirme: true, date: "2027-01-05", motif: "Santé", mensualite: 4000, bon: null };
  expect(controlerAvance(s, "2027-01-06", ["USD"])).toEqual([]);
  expect(controlerAvance({ ...s, mensualite: 20000 }, "2027-01-06", ["USD"])).toHaveLength(1);
  expect(controlerAvance({ ...s, devise: "CDF", montant: 100000 }, "2027-01-06", ["USD"])[0]).toMatch(/francs/);
});
