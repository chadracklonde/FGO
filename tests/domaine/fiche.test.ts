import { expect, test } from "vitest";
import { etatDuMembre } from "../../src/domaine/cotisant";
import { champsModifiables, controlerModification, detailDuReste, lignesDeVersements, moisDeLAnnee, modificationsDeLaFiche } from "../../src/domaine/fiche";
import type { Membre } from "../../src/domaine/membre";
import type { Versement } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
const membre = (o: Partial<Membre> = {}): Membre => ({
  ...(ficheTest() as unknown as Membre), id: "m1", ancien: true, dateAdhesion: "2025-12-15", premierMoisDu: "2026-02", categories: [{ categorieId: "physique", depuis: "2025-12" }], ...o,
});
const v = (recuId: string, cents: number, o: Partial<Versement> = {}): Versement => ({
  id: recuId, recuId, numero: `A-00000${recuId.slice(1)}`, membreId: "m1", type: "cotisation", montant: cents, devise: "USD", taux: 2800, cents, toleranceCents: 0,
  date: `2026-03-0${recuId.slice(1)}`, caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: "u1", encaisseParNom: "Démo", codePublic: "c", ...o,
});
const etat = (vs: Versement[], mois: string, m = membre()) => etatDuMembre(m, vs, new Set(), tarifs, mois);

test("les douze mois de l'année : rien de dû, payé, partiel, dû, à venir", () => {
  const mois = moisDeLAnnee(etat([v("r1", 800)], "2026-05"), "2026", "2026-05");
  expect(mois.map((x) => x.cle)).toEqual(["rien", "paye", "reste", "du", "du", ...Array(7).fill("avenir")]);
  expect(mois[2]).toEqual({ mois: "2026-03", cle: "reste", resteCents: 200 });
  expect(mois[3]!.resteCents).toBe(500);
});

test("un mois payé d'avance est payé, un mois suspendu n'est pas dû", () => {
  const suspendu = membre({ sansCotisation: [{ de: "2026-04", a: "2026-04" }] });
  expect(moisDeLAnnee(etat([v("r1", 1500)], "2026-03", suspendu), "2026", "2026-03").slice(0, 6).map((x) => x.cle)).toEqual(["rien", "paye", "paye", "avenir", "paye", "avenir"]);
  expect(moisDeLAnnee(etat([], "2026-05", suspendu), "2026", "2026-05")[3]!.cle).toBe("rien");
});

test("le reste à payer nomme les mois et regroupe les montants égaux", () => {
  expect(detailDuReste(etat([v("r1", 800)], "2026-06").mois, "2026-06")).toBe("Mars : 2,00 $. Avril, mai, juin : 5,00 $ chacun.");
  expect(detailDuReste(etat([], "2026-06").mois, "2026-06")).toBe("Février à juin : 5,00 $ chacun.");
  expect(detailDuReste(etat([], "2027-01").mois, "2027-01")).toBe("Février 2026 à janvier 2027 : 5,00 $ chacun.");
  expect(detailDuReste(etat([v("r1", 6000)], "2026-06").mois, "2026-06")).toBe("");
});

test("les versements : du plus récent au plus ancien, annulé signalé, souche manquante, somme d'avant la mise en service", () => {
  const m = membre({ reprises: [{ type: "adhesion", cents: 500, date: "2025-12-15" }] });
  const l = lignesDeVersements(m, [v("r1", 500), v("r2", 1600), v("r3", 500, { recu: "manuel" }), v("r4", 300, { type: "adhesion" }), v("r4", 200, { id: "r4_cotisation" }), v("r5", 1, { membreId: "autre" })],
    new Set(["r2"]), [{ recuId: "r3", numeroCarnet: "0454", photo: false }], (id) => `motif ${id}`);
  expect(l).toEqual([
    { cle: "r4", motif: "motif r4", somme: "5,00 $", annule: false, reference: "04/03/2026 · reçu A-000004" },
    { cle: "r3", motif: "motif r3", somme: "5,00 $", annule: false, reference: "03/03/2026 · reçu A-000003 · carnet 0454 · souche manquante" },
    { cle: "r2", motif: "Cotisation (annulé)", somme: "16,00 $", annule: true, reference: "02/03/2026 · reçu A-000002" },
    { cle: "r1", motif: "motif r1", somme: "5,00 $", annule: false, reference: "01/03/2026 · reçu A-000001" },
    { cle: "reprise-0", motif: "Adhésion, avant la mise en service", somme: "5,00 $", annule: false, reference: "15/12/2025 · sans reçu" },
  ]);
});

test("une modification ne porte que sur les champs changés depuis l'ouverture", () => {
  const depart = champsModifiables(membre({ telephone: "1", dateNaissance: null }));
  expect(modificationsDeLaFiche(depart, { ...depart })).toEqual({});
  expect(modificationsDeLaFiche(depart, { ...depart, telephone: " 2 ", dateNaissance: "1990-01-02" })).toEqual({ telephone: "2", dateNaissance: "1990-01-02" });
  expect(modificationsDeLaFiche({ ...depart, dateNaissance: "1990-01-02" }, { ...depart, dateNaissance: "" })).toEqual({ dateNaissance: null });
});

test("une modification garde le nom, et des dates passées", () => {
  const f = champsModifiables(membre());
  expect(controlerModification(f, "personne", "2027-06-01")).toEqual([]);
  expect(controlerModification({ ...f, nom: " ", dateNaissance: "2030-01-01", declarationLe: "2030-01-01" }, "personne", "2027-06-01")).toEqual(["le nom", "une date de naissance passée", "une date de déclaration passée"]);
  expect(controlerModification({ ...f, prenom: "", declarationLe: "" }, "groupe", "2027-06-01")).toEqual([]);
});
