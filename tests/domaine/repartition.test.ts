import { expect, test } from "vitest";
import { moisDus, partDuVersement, repartir, repartirEnDetail, resteDu, type Apport, type SituationCotisant } from "../../src/domaine/repartition";
import type { Tarif } from "../../src/domaine/types";

const tarif = (cents: number): Tarif[] => [{ depuis: "2000-01", adhesionCents: cents, cotisationCents: cents }];
const tarifs = { cinq: tarif(500), dix: tarif(1000) };
const s: SituationCotisant = { premierMoisDu: "2027-01", categories: [{ categorieId: "cinq", depuis: "2027-01" }], sansCotisation: [] };
let n = 0;
const apport = (cents: number, o: Partial<Apport> = {}): Apport => {
  n++;
  return { id: "v" + n, numero: `A-${String(n).padStart(6, "0")}`, date: "2027-02-10", cents, annule: false, ...o };
};
const vue = (r: { mois: string; etat: string }[]) => r.map((m) => `${m.mois} ${m.etat}`);

test("solde le premier mois et laisse le suivant partiel", () => {
  const r = repartir(s, tarifs, [apport(800)], "2027-02", 0);
  expect(vue(r)).toEqual(["2027-01 paye", "2027-02 partiel"]);
  expect(r[1]!.payeCents).toBe(300);
});

test("deux séries hors ligne : aucune somme perdue, quel que soit l'ordre d'arrivée", () => {
  const a = apport(500, { numero: "A-000009" });
  const b = apport(500, { numero: "B-000001" });
  expect(vue(repartir(s, tarifs, [a, b], "2027-02", 0))).toEqual(["2027-01 paye", "2027-02 paye"]);
  expect(repartir(s, tarifs, [b, a], "2027-02", 0)).toEqual(repartir(s, tarifs, [a, b], "2027-02", 0));
});

test("l'annulation d'un versement suivi d'autres décale la répartition", () => {
  const r = repartir(s, tarifs, [apport(500, { annule: true }), apport(500), apport(500)], "2027-03", 0);
  expect(vue(r)).toEqual(["2027-01 paye", "2027-02 paye", "2027-03 du"]);
});

test("une avance fait apparaître les mois futurs", () => {
  expect(vue(repartir(s, tarifs, [apport(1500)], "2027-02", 0))).toEqual(["2027-01 paye", "2027-02 paye", "2027-03 paye"]);
});

test("l'arriéré de l'année passée est soldé en premier", () => {
  const r = repartir({ ...s, premierMoisDu: "2026-11" }, tarifs, [apport(500)], "2027-02", 0);
  expect(vue(r)).toEqual(["2026-11 paye", "2026-12 du", "2027-01 du", "2027-02 du"]);
});

test("un mois exempté n'est pas dû", () => {
  const r = repartir({ ...s, sansCotisation: [{ de: "2027-01", a: "2027-01" }] }, tarifs, [], "2027-02", 0);
  expect(vue(r)).toEqual(["2027-02 du"]);
});

test("un mois en retard reste dû à la catégorie de ce mois", () => {
  const c = { ...s, categories: [{ categorieId: "dix", depuis: "2027-02" }, { categorieId: "cinq", depuis: "2027-01" }] };
  expect(moisDus(c, tarifs, "2027-02")).toEqual([{ mois: "2027-01", duCents: 500 }, { mois: "2027-02", duCents: 1000 }]);
});

test("un changement de tarif ne touche pas les mois précédents", () => {
  const t = { cinq: [...tarif(500), { depuis: "2027-02", adhesionCents: 700, cotisationCents: 700 }] };
  expect(moisDus(s, t, "2027-02").map((m) => m.duCents)).toEqual([500, 700]);
});

test("un petit reste toléré compte comme payé", () => {
  const r = repartir(s, tarifs, [apport(490)], "2027-01", 18);
  expect(r[0]).toEqual({ mois: "2027-01", duCents: 500, payeCents: 490, etat: "paye" });
});

test("la tolérance propre au versement l'emporte", () => {
  expect(repartir(s, tarifs, [apport(490, { toleranceCents: 0 })], "2027-01", 18)[0]!.etat).toBe("partiel");
  const r = repartir(s, tarifs, [apport(490, { toleranceCents: 18 }), apport(500)], "2027-02", 0);
  expect(vue(r)).toEqual(["2027-01 paye", "2027-02 paye"]);
});

test("membre suspendu sans fin : l'argent en trop reste visible, sans boucle infinie", () => {
  const r = repartirEnDetail({ ...s, sansCotisation: [{ de: "2027-02", a: null }] }, tarifs, [apport(800)], "2027-03", 0);
  expect(vue(r.mois)).toEqual(["2027-01 paye"]);
  expect(r.nonAffecteCents).toBe(300);
});

test("catégorie gratuite : rien n'est dû", () => {
  const r = repartirEnDetail(s, { cinq: tarif(0) }, [apport(100)], "2027-03", 0);
  expect(r.mois).toEqual([]);
  expect(r.nonAffecteCents).toBe(100);
});

test("le total réparti égale le total reçu", () => {
  const apports = [apport(333), apport(1250), apport(17)];
  const r = repartirEnDetail(s, tarifs, apports, "2027-02", 0);
  expect(r.mois.reduce((t, m) => t + m.payeCents, 0) + r.nonAffecteCents).toBe(1600);
});

test("part d'un versement dans chaque mois et reste dû (exemple de 8 $)", () => {
  const avant = repartir(s, tarifs, [], "2027-02", 0);
  const apres = repartir(s, tarifs, [apport(800)], "2027-02", 0);
  expect(partDuVersement(avant, apres)).toEqual([
    { mois: "2027-01", verseCents: 500, resteCents: 0, tolere: false },
    { mois: "2027-02", verseCents: 300, resteCents: 200, tolere: false },
  ]);
  expect(resteDu(apres, "2027-02")).toBe(200);
  expect(resteDu(avant, "2027-02")).toBe(1000);
});
