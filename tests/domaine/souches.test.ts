import { expect, test } from "vitest";
import type { Membre } from "../../src/domaine/membre";
import { motifDuRecu } from "../../src/domaine/recu";
import type { Utilisateur } from "../../src/domaine/roles";
import { peutVoirSouches, voitToutesLesSouches } from "../../src/domaine/roles";
import { lireSouches, montantCorrespond, sommeDuRecu } from "../../src/domaine/souches";
import type { Versement } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const v = (recuId: string, o: Partial<Versement> = {}): Versement => ({
  id: recuId, recuId, numero: `A-00000${recuId.slice(1)}`, membreId: "m1", type: "cotisation", montant: 500, devise: "USD", taux: 2800, cents: 500, toleranceCents: 0,
  date: `2026-12-0${recuId.slice(1)}`, caisse: "caisse", recu: "manuel", numeroCarnet: recuId.slice(1), encaissePar: "u1", encaisseParNom: "Démo", codePublic: "c", ...o,
});
const c = (recuId: string, photo = true, numeroCarnet = recuId.slice(1)) => ({ recuId, numeroCarnet, par: "u1", photo });
const u = (role: Utilisateur["role"], remplacantJusquau: string | null = null): Utilisateur => ({ uid: "x", nom: "", email: "", role, actif: true, remplacantJusquau });

test("range chaque souche dans un seul état, la plus récente d'abord", () => {
  const r = lireSouches({ versements: [v("r1"), v("r2"), v("r3"), v("r4"), v("r5")], carnets: [c("r1"), c("r2", false), c("r3"), c("r4")], verifications: [{ recuId: "r3" }], ecarts: [{ recuId: "r4" }], annules: new Set() });
  expect(r.map((x) => [x.recuId, x.etat])).toEqual([["r4", "ecart"], ["r3", "verifie"], ["r2", "souche_manquante"], ["r1", "a_verifier"]]);
});

test("compte le reçu entier quand l'adhésion laisse un surplus, et suit un reçu électronique passé au carnet", () => {
  const [r] = lireSouches({ versements: [v("r1", { type: "adhesion", recu: "electronique", numeroCarnet: null }), v("r1", { id: "r1_cotisation", montant: 300, cents: 300 })], carnets: [c("r1", true, "77")], verifications: [], ecarts: [], annules: new Set() });
  expect(r).toMatchObject({ montant: 800, cents: 800, numeroCarnet: "77", type: "adhesion" });
});

test("un reçu annulé sort de la liste, un numéro de carnet en double est signalé", () => {
  const r = lireSouches({ versements: [v("r1"), v("r2"), v("r3")], carnets: [c("r1", true, "012"), c("r2", true, "12"), c("r3")], verifications: [], ecarts: [], annules: new Set(["r3"]) });
  expect(r.map((x) => [x.recuId, x.doublon])).toEqual([["r2", true], ["r1", true]]);
});

test("le montant lu se compare dans la devise reçue", () => {
  expect(montantCorrespond("5", { montant: 500, devise: "USD" })).toBe(true);
  expect(montantCorrespond("5,01", { montant: 500, devise: "USD" })).toBe(false);
  expect(montantCorrespond("2 800", { montant: 2800, devise: "CDF" })).toBe(true);
  expect(montantCorrespond("", { montant: 500, devise: "USD" })).toBeNull();
  expect(montantCorrespond("abc", { montant: 500, devise: "USD" })).toBeNull();
  expect(sommeDuRecu({ montant: 2800, devise: "CDF", cents: 100 })).toBe("2 800 CDF = 1,00 $");
  expect(sommeDuRecu({ montant: 400, devise: "USD", cents: 400 })).toBe("4,00 $");
});

test("qui voit les souches", () => {
  for (const r of ["superadmin", "president", "tresorier", "ca_lecture", "comptable", "directeur", "secretaire_general"] as const) expect(voitToutesLesSouches(u(r))).toBe(true);
  expect(peutVoirSouches(u("secretaire"))).toBe(false);
  // Après son remplacement, la personne peut encore ajouter ses photos.
  expect(peutVoirSouches(u("secretaire", "2026-01-01"))).toBe(true);
  expect(voitToutesLesSouches(u("secretaire", "2026-01-01"))).toBe(false);
});

test("le motif nomme les mois payés par ce reçu, sans compter les suivants", () => {
  const m = { ...(ficheTest() as unknown as Membre), id: "m1", ancien: true, premierMoisDu: "2026-09", categories: [{ categorieId: "physique", depuis: "2026-01" }], reprises: [] } as Membre;
  const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
  const motif = (id: string, annules = new Set<string>()) => motifDuRecu(m, [v("r3"), v("r1"), v("r2", { montant: 800, cents: 800 })], annules, tarifs, "2026-12", id, "Membre physique");
  expect(motif("r1")).toBe("Cotisation : septembre 2026");
  expect(motif("r2")).toBe("Cotisation : octobre 2026, novembre 2026 (partiel)");
  expect(motif("r2", new Set(["r1"]))).toBe("Cotisation : septembre 2026, octobre 2026 (partiel)");
});
