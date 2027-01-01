import { describe, expect, test } from "vitest";
import { actionPermise, auDessus, controlerDelegation, controlerSeuils, tauxEcarte, totalEnCents, delegationPour, etapeDuCircuit, etatDelegation, lireSeuils, qualiteDePresidence, SEUILS_DE_DEPART, type Delegation } from "../../src/domaine/circuit";
import { fractionnements, marqueDe, type Controle } from "../../src/domaine/controle";
import type { Role, Utilisateur } from "../../src/domaine/roles";

const qui = (role: Role, uid = role as string): Utilisateur => ({ uid, nom: uid, email: "", role, actif: true, remplacantJusquau: null });
const usd = (montant: number) => ({ montant, devise: "USD" as const, cents: montant });
const cdf = (montant: number) => ({ montant, devise: "CDF" as const });
const g = (o: Partial<Delegation> = {}): Delegation => ({ id: "g1", pour: "secretaire_general", pourNom: "", prerogatives: ["depenses"], plafondCents: null, de: "2026-12-01", a: "2026-12-31", motif: "Voyage", par: "p", parNom: "", president: "p", le: 1, retireeLe: null, ...o });

describe("seuil", () => {
  test("300 dollars au départ ; le seuil exact reste au directeur", () => {
    expect(lireSeuils({})).toEqual({ usd: 30000 });
    expect(lireSeuils({ usd: 50000, cdf: 700000 })).toEqual({ usd: 50000 });
    expect(controlerSeuils({ usd: 0 })).toHaveLength(1);
    expect([30000, 30001].map((c) => auDessus(c, SEUILS_DE_DEPART))).toEqual([false, true]);
  });
  test("une somme en francs se compare au taux du jour", () => {
    expect(auDessus(totalEnCents([cdf(840000)], 2800)!, SEUILS_DE_DEPART)).toBe(false);
    expect(auDessus(totalEnCents([cdf(840100)], 2800)!, SEUILS_DE_DEPART)).toBe(true);
    expect(auDessus(totalEnCents([cdf(840000)], 2300)!, SEUILS_DE_DEPART)).toBe(true);
  });
  test("les deux devises d'une même liste comptent ensemble ; des francs sans taux n'ont pas d'équivalent", () => {
    expect(totalEnCents([usd(20000), cdf(300000)], 2800)).toBe(30714);
    expect(totalEnCents([usd(20000), cdf(0)], null)).toBe(20000);
    expect(totalEnCents([usd(20000), cdf(1)], null)).toBeNull();
  });
  test("le taux d'une demande se compare au dernier taux saisi avant elle", () => {
    const op = [{ taux: 2800, creeLe: 1 }, { taux: 5000, creeLe: 9 }];
    expect(tauxEcarte({ taux: 3500, creeLe: 5 }, op)).toBe(2800);
    expect(tauxEcarte({ taux: 2900, creeLe: 5 }, op)).toBeNull();
    expect(tauxEcarte({ taux: 3500, creeLe: 1 }, op)).toBeNull();
    expect(tauxEcarte({ taux: null, creeLe: 5 }, op)).toBeNull();
  });
});

describe("qui décide", () => {
  const base = { haut: false, avis: undefined, decision: undefined, auteurs: ["comptable"], delegations: [], cents: 10000, jour: "2026-12-15" };
  test("dans le seuil : le directeur, ou le secrétaire général en son absence ; jamais le comptable, le trésorier ni le président", () => {
    expect(actionPermise(qui("directeur"), base)).toMatchObject({ action: "decision", qualite: "directeur", peutTransmettre: true });
    expect(actionPermise(qui("secretaire_general"), base)).toMatchObject({ action: "decision", qualite: "absence" });
    for (const r of ["comptable", "tresorier", "president", "ca_lecture", "admin_technique", "superadmin"] as const) expect(actionPermise(qui(r), base)).toBeNull();
  });
  test("au-dessus : avis du directeur, puis décision du président", () => {
    const haut = { ...base, haut: true };
    expect(actionPermise(qui("directeur"), haut)).toMatchObject({ action: "avis", peutTransmettre: false });
    expect(actionPermise(qui("president"), haut)).toBeNull();
    const apres = { ...haut, avis: { par: "directeur" } };
    expect(actionPermise(qui("president"), apres)).toMatchObject({ action: "decision", qualite: "president" });
    expect(actionPermise(qui("directeur"), apres)).toBeNull();
  });
  test("le secrétaire général ne remplace le président qu'avec une délégation, et pas après son propre avis", () => {
    const apres = { ...base, haut: true, avis: { par: "directeur" } };
    const sg = qui("secretaire_general");
    expect(actionPermise(sg, apres)).toBeNull();
    expect(actionPermise(sg, { ...apres, delegations: [g()] })).toMatchObject({ qualite: "delegation", delegation: "g1" });
    expect(actionPermise(sg, { ...apres, avis: { par: "secretaire_general" }, delegations: [g()] })).toBeNull();
    expect(qualiteDePresidence(sg, "decisions", 0, [g()], "2026-12-15")).toBeNull();
  });
  test("nul ne décide de sa saisie, ni deux fois", () => {
    expect(actionPermise(qui("directeur", "comptable"), base)).toBeNull();
    expect(actionPermise(qui("directeur"), { ...base, decision: { approuve: true } })).toBeNull();
  });
  test("étapes", () => {
    expect([etapeDuCircuit(undefined, undefined), etapeDuCircuit({}, undefined), etapeDuCircuit({}, { approuve: true }), etapeDuCircuit(undefined, { approuve: false })]).toEqual(["directeur", "president", "approuvee", "rejetee"]);
  });
});

describe("délégation", () => {
  test("dates, retrait et plafond", () => {
    expect(etatDelegation(g(), "2026-11-30")).toBe("a_venir");
    expect(etatDelegation(g(), "2026-12-31")).toBe("en_cours");
    expect(etatDelegation(g(), "2027-01-01")).toBe("echue");
    expect(etatDelegation(g({ retireeLe: 5 }), "2026-12-15")).toBe("retiree");
    expect(delegationPour([g({ plafondCents: 5000 })], "secretaire_general", "depenses", 5001, "2026-12-15")).toBeUndefined();
  });
  test("la saisie demande dates, prérogative, motif et accord exprès", () => {
    const s = { pour: "sg", prerogatives: [], plafondCents: null, de: "2026-12-10", a: "2026-12-01", motif: " ", confirme: false };
    expect(controlerDelegation(s, "2026-12-01")).toHaveLength(4);
    expect(controlerDelegation({ ...s, prerogatives: ["depenses"], a: "2026-12-20", motif: "Voyage", confirme: true }, "2026-12-01")).toEqual([]);
  });
});

describe("contrôle du trésorier", () => {
  const d = (id: string, o = {}) => ({ id, rubrique: "fournitures", libelle: "Papier", beneficiaire: "Librairie", date: "2026-12-01", ...usd(20000), ...o });
  test("même bénéficiaire, sept jours, total au-dessus du seuil : signalé", () => {
    expect(fractionnements([d("a"), d("b", { date: "2026-12-07", beneficiaire: " LIBRAIRIE " })], SEUILS_DE_DEPART).map((x) => x.map((y) => y.id))).toEqual([["a", "b"]]);
  });
  test("trop espacées, sous le seuil ensemble, déjà au-dessus seules, ou de bénéficiaires différents : non signalé", () => {
    const rien = (...l: ReturnType<typeof d>[]) => expect(fractionnements(l, SEUILS_DE_DEPART)).toEqual([]);
    rien(d("a"), d("b", { date: "2026-12-09" }));
    rien(d("a", { cents: 10000 }), d("b", { cents: 20000 }));
    rien(d("a", { cents: 40000 }), d("b"));
    rien(d("a"), d("b", { beneficiaire: "Garage" }));
  });
  test("la dernière marque remplace la précédente", () => {
    const c = (id: string, le: number, verifie: boolean): Controle => ({ id, cible: "depenses", objet: "a", verifie, observation: "", par: "t", parNom: "T", le });
    expect(marqueDe([c("1", 1, false), c("2", 2, true)], "depenses", "a")?.id).toBe("2");
    expect(marqueDe([c("1", 1, false)], "ecritures", "a")).toBeUndefined();
  });
});
