import { expect, test } from "vitest";
import type { Membre } from "../../src/domaine/membre";
import { etatDuMembre } from "../../src/domaine/cotisant";
import { apercu, motifDuRecu, resumeDesMois } from "../../src/domaine/recu";
import { preparerVersements, type SaisieVersement } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const saisie = (o: Partial<SaisieVersement> = {}) => ({ nature: "adhesion", montant: 800, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-10", caisse: "caisse", recu: "electronique", numeroCarnet: null, ...o }) as SaisieVersement & { montant: number };
const identite = { recuId: "r1", numero: "A-000009", encaissePar: "u", encaisseParNom: "Démo", codePublic: "c" };
const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
const membre: Membre = { ...(ficheTest() as unknown as Membre), id: "m1", adhesionCents: 500, categories: [{ categorieId: "physique", depuis: "2026-12" }], premierMoisDu: null, ancien: false, reprises: [] };
const etat = (v: ReturnType<typeof preparerVersements>) => etatDuMembre(membre, v, new Set(), tarifs, "2026-12");

test("un surplus d'adhésion donne deux versements sur le même reçu", () => {
  const v = preparerVersements(saisie(), "m1", 500, 500, identite);
  expect(v.map((x) => [x.id, x.recuId, x.type, x.montant, x.cents])).toEqual([
    ["r1", "r1", "adhesion", 500, 500],
    ["r1_cotisation", "r1", "cotisation", 300, 300],
  ]);
});

test("la tolérance ne vaut que pour les francs et le numéro du carnet pour un reçu manuel", () => {
  expect(preparerVersements(saisie(), "m1", 500, 500, identite)[0]).toMatchObject({ toleranceCents: 0, numeroCarnet: null });
  expect(preparerVersements(saisie({ devise: "CDF", montant: 14000, recu: "manuel", numeroCarnet: " 12 " }), "m1", 500, 500, identite)[0]).toMatchObject({ toleranceCents: 17, numeroCarnet: "12" });
});

test("l'aperçu détaille l'adhésion, le surplus et le reste", () => {
  const a = apercu(etat([]), etat(preparerVersements(saisie(), "m1", 500, 500, identite)), 800);
  expect(a).toMatchObject({ partAdhesionCents: 500, surplusCents: 300, resteAdhesionCents: 0, vientDeSolder: true, nonAffecteCents: 0 });
  expect(a.parts).toEqual([{ mois: "2027-01", verseCents: 300, resteCents: 200, tolere: false }]);
});

test("l'aperçu d'un acompte ne solde pas l'adhésion", () => {
  const a = apercu(etat([]), etat(preparerVersements(saisie({ montant: 200 }), "m1", 500, 500, identite)), 200);
  expect(a).toMatchObject({ partAdhesionCents: 200, surplusCents: 0, resteAdhesionCents: 300, vientDeSolder: false, parts: [] });
});

test("le motif nomme les mois payés", () => {
  const p = (mois: string, resteCents = 0) => ({ mois, verseCents: 100, resteCents, tolere: false });
  expect(resumeDesMois([p("2026-09"), p("2026-10", 200)])).toBe("septembre 2026, octobre 2026 (partiel)");
  expect(resumeDesMois([p("2026-09"), p("2026-10"), p("2026-11"), p("2026-12")])).toBe("septembre 2026 à décembre 2026");
});

test("un reçu annulé garde dans son motif les mois qu'il payait", () => {
  const m = { ...membre, ancien: true, premierMoisDu: "2026-12" };
  const v = (id: string, cents: number, date: string) => preparerVersements(saisie({ nature: "cotisation", montant: cents, date }), "m1", 0, 500, { ...identite, recuId: id, numero: `A-${id}` });
  const versements = [...v("r1", 500, "2026-12-01"), ...v("r2", 500, "2026-12-02")];
  const motif = (annules: string[], id: string) => motifDuRecu(m, versements, new Set(annules), tarifs, "2026-12", id, "");
  expect(motif([], "r2")).toBe("Cotisation : janvier 2027");
  expect(motif(["r2"], "r2")).toBe("Cotisation : janvier 2027");
  expect(motif(["r1"], "r1")).toBe("Cotisation : décembre 2026");
});
