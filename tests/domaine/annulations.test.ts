import { expect, test } from "vitest";
import { effetDeLAnnulation, filtrerRecus, lireRecus } from "../../src/domaine/annulations";
import { etatDuMembre } from "../../src/domaine/cotisant";
import type { Membre } from "../../src/domaine/membre";
import type { Versement } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
const membre = (o: Partial<Membre> = {}): Membre => ({
  ...(ficheTest() as unknown as Membre), id: "m1", nom: "Essai", ancien: true, dateAdhesion: "2025-12-15", premierMoisDu: "2026-01", categories: [{ categorieId: "physique", depuis: "2025-12" }], reprises: [], adhesionCents: 500, ...o,
});
const v = (n: number, cents: number, o: Partial<Versement> = {}): Versement => ({
  id: `r${n}`, recuId: `r${n}`, numero: `A-00000${n}`, membreId: "m1", type: "cotisation", montant: cents, devise: "USD", taux: 2800, cents, toleranceCents: 0,
  date: `2026-03-0${n}`, caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: "u1", encaisseParNom: "Démo", codePublic: "c", ...o,
});
const effet = (m: Membre, vs: Versement[], recuId: string, mois = "2026-03") =>
  effetDeLAnnulation(etatDuMembre(m, vs, new Set(), tarifs, mois), etatDuMembre(m, vs, new Set([recuId]), tarifs, mois), mois);

test("l'effet d'une annulation nomme les mois qui redeviennent dus", () => {
  expect(effet(membre(), [v(1, 500)], "r1")).toBe("Janvier 2026 redevient dû (5,00 $).");
  expect(effet(membre(), [v(1, 500), v(2, 800)], "r2")).toBe("Février 2026 et mars 2026 redeviennent dus (10,00 $).");
  expect(effet(membre(), [v(1, 300), v(2, 400)], "r2")).toBe("Février 2026 redevient dû (5,00 $). Janvier 2026 : le reste repasse à 2,00 $.");
});

test("les mois payés d'avance repassent à venir, et les paiements suivants se décalent", () => {
  expect(effet(membre(), [v(1, 2500)], "r1")).toBe("Janvier 2026, février 2026 et mars 2026 redeviennent dus (15,00 $). Avril 2026 et mai 2026 repassent à venir.");
  expect(effet(membre(), [v(1, 1500), v(2, 500)], "r2")).toBe("Avril 2026 repasse à venir.");
  expect(effet(membre(), [v(1, 500), v(2, 500)], "r1")).toBe("Février 2026 redevient dû (5,00 $).");
});

test("une annulation sur l'adhésion", () => {
  const m = membre({ ancien: false, dateAdhesion: null, premierMoisDu: null });
  const a = (n: number, cents: number) => v(n, cents, { type: "adhesion" });
  expect(effet(m, [a(1, 200)], "r1")).toBe("Le reste sur l'adhésion repasse à 5,00 $.");
  expect(effet(m, [a(1, 200), a(2, 300)], "r2")).toBe("L'adhésion n'est plus soldée : il reste 3,00 $ à payer. Une carte déjà préparée est à reprendre.");
});

const base = { versements: [v(1, 500), v(2, 300, { type: "adhesion" }), v(2, 200, { id: "r2_cotisation" }), v(3, 500), v(4, 500)], carnets: [{ recuId: "r3", numeroCarnet: "0454", par: "u1", photo: false }], verifications: [], ecarts: [], annulations: [], approbations: [], refus_annulations: [], annules: new Set<string>() };
const demande = (recuId: string, rang = 1) => ({ recuId, motif: "Mauvais membre", demandeePar: "u1", demandeeParNom: "Démo", le: 1, rang });
const decision = (recuId: string, rang = 1) => ({ recuId, par: "u2", le: 2, absenceDirecteur: false, rang });

test("un reçu par ligne, avec son mode et l'état de sa souche", () => {
  const r = lireRecus(base);
  expect(r.map((x) => [x.recuId, x.somme, x.carnet, x.souche])).toEqual([["r4", "5,00 $", null, null], ["r3", "5,00 $", "0454", "souche_manquante"], ["r2", "5,00 $", null, null], ["r1", "5,00 $", null, null]]);
});

test("demande en attente, refusée, redemandée, approuvée", () => {
  const etat = (o: object) => lireRecus({ ...base, ...o }).find((x) => x.recuId === "r1")!.etat;
  expect(etat({})).toBe("valable");
  expect(etat({ annulations: [demande("r1")] })).toBe("demande");
  expect(etat({ annulations: [demande("r1")], refus_annulations: [decision("r1")] })).toBe("refus");
  expect(etat({ annulations: [demande("r1", 2)], refus_annulations: [decision("r1")] })).toBe("demande");
  expect(etat({ annulations: [demande("r1")], approbations: [decision("r1")], annules: new Set(["r1"]) })).toBe("annule");
});

test("recherche par membre, reçu, carnet ou fiche, et filtres", () => {
  const r = lireRecus({ ...base, annulations: [demande("r1")] });
  const ids = (f: Parameters<typeof filtrerRecus>[1], q = "") => filtrerRecus(r, f, q, (id) => (id === "m1" ? membre() : undefined)).map((x) => x.recuId);
  expect(ids("carnet")).toEqual(["r3"]);
  expect(ids("elec")).toEqual(["r4", "r2", "r1"]);
  expect(ids("demande")).toEqual(["r1"]);
  expect(ids("annule")).toEqual([]);
  expect(ids("tous", "a-000004")).toEqual(["r4"]);
  expect(ids("tous", "0454")).toEqual(["r3"]);
  expect(ids("tous", "essai").length).toBe(4);
  expect(ids("tous", "A-000001/2027").length).toBe(4);
});
