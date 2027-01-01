import { expect, test } from "vitest";
import { ficheTest } from "../regles/fiche";
import { etatDuMembre, statutDeCotisation } from "../../src/domaine/cotisant";
import type { Membre } from "../../src/domaine/membre";
import { adhesionSoldee, controler, controlerAnnulation, partager, recusAnnules, type SaisieVersement, type Versement } from "../../src/domaine/versement";

const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
const membre = (o: Partial<Membre> = {}): Membre => ({ ...(ficheTest() as unknown as Membre), id: "m1", ...o });
const saisie = (o: Partial<SaisieVersement> = {}): SaisieVersement => ({
  nature: "cotisation", montant: 800, devise: "USD", taux: 2800, tauxConfirme: true, date: "2027-01-10", caisse: "caisse", recu: "electronique", numeroCarnet: null, ...o,
});
let n = 0;
const v = (type: Versement["type"], cents: number, date: string, o: Partial<Versement> = {}): Versement => {
  const id = "v" + ++n;
  return { id, recuId: id, numero: `A-${String(n).padStart(6, "0")}`, membreId: "m1", type, montant: cents, devise: "USD", taux: 2800, cents, toleranceCents: 0, date, caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: "u1", encaisseParNom: "Démo", codePublic: "c", ...o };
};
const etat = (m: Membre, vs: Versement[], mois = "2027-02", annules: string[] = []) => etatDuMembre(m, vs, new Set(annules), tarifs, mois);

test("refuse une date future, accepte un versement ancien", () => {
  expect(controler(saisie({ date: "2027-01-11" }), "2027-01-10", true)).toEqual(["La date du versement est dans le futur."]);
  expect(controler(saisie({ date: "2026-07-03" }), "2027-01-10", true)).toEqual([]);
  expect(controler(saisie({ date: "" }), "2027-01-10", true)).toEqual(["La date du versement manque."]);
});

test("refuse une somme, un taux ou un carnet absents", () => {
  expect(controler(saisie({ montant: null }), "2027-01-10", true)).toEqual(["Saisissez la somme reçue et le taux."]);
  expect(controler(saisie({ montant: 0 }), "2027-01-10", true)).toEqual(["Saisissez la somme reçue et le taux."]);
  expect(controler(saisie({ taux: 0 }), "2027-01-10", true)).toEqual(["Saisissez la somme reçue et le taux."]);
  expect(controler(saisie({ montant: 1, devise: "CDF" }), "2027-01-10", true)).toEqual(["La somme est trop petite."]);
  expect(controler(saisie({ tauxConfirme: false }), "2027-01-10", true)).toEqual(["Cochez « Je confirme ce taux »."]);
  expect(controler(saisie({ recu: "manuel", numeroCarnet: " " }), "2027-01-10", true)).toEqual(["Saisissez le numéro du reçu du carnet."]);
});

test("la cotisation attend le solde de l'adhésion, et l'adhésion ne se paie pas deux fois", () => {
  expect(controler(saisie(), "2027-01-10", false)).toEqual(["L'adhésion de ce membre n'est pas encore payée."]);
  expect(controler(saisie({ nature: "adhesion" }), "2027-01-10", false)).toEqual([]);
  expect(controler(saisie({ nature: "adhesion" }), "2027-01-10", true)).toEqual(["L'adhésion de ce membre est déjà payée."]);
});

test("deux versements de 300 et 200 cents soldent une adhésion de 500", () => {
  const a = (cents: number, date: string) => ({ id: date, date, numero: "A-1", cents, annule: false });
  expect(adhesionSoldee([a(300, "2026-05-10")], 500)).toBe(false);
  expect(adhesionSoldee([a(300, "2026-05-10"), a(200, "2026-07-10")], 500)).toBe(true);
  expect(adhesionSoldee([a(300, "2026-05-10"), { ...a(200, "2026-07-10"), annule: true }], 500)).toBe(false);
  expect(adhesionSoldee([{ ...a(490, "2026-05-10"), toleranceCents: 17 }], 500)).toBe(true);
});

test("le surplus de l'adhésion va aux cotisations : 800 cents pour 200 restants", () => {
  expect(partager("adhesion", 800, "USD", 2800, 200)).toEqual([
    { type: "adhesion", montant: 200, cents: 200 },
    { type: "cotisation", montant: 600, cents: 600 },
  ]);
  expect(partager("adhesion", 200, "USD", 2800, 200)).toEqual([{ type: "adhesion", montant: 200, cents: 200 }]);
  expect(partager("cotisation", 800, "USD", 2800, 0)).toEqual([{ type: "cotisation", montant: 800, cents: 800 }]);
});

test("en francs, les deux parts redonnent exactement la somme reçue", () => {
  for (const [montant, taux, reste] of [[22400, 2800, 200], [10000, 2777, 133], [50001, 2853.5, 499]] as const) {
    const parts = partager("adhesion", montant, "CDF", taux, reste);
    expect(parts.reduce((t, p) => t + p.montant, 0)).toBe(montant);
    expect(parts.reduce((t, p) => t + p.cents, 0)).toBe(Math.round((montant * 100) / taux));
    for (const p of parts) expect(Math.abs(p.cents - (p.montant * 100) / taux)).toBeLessThanOrEqual(1);
  }
});

test("partie en mai, solde en juillet : première cotisation en août", () => {
  const e = etat(membre(), [v("adhesion", 300, "2026-05-10"), v("adhesion", 200, "2026-07-02")], "2026-09");
  expect(e.adhesion).toMatchObject({ soldee: true, dateSolde: "2026-07-02", resteCents: 0 });
  expect(e.premierMois).toBe("2026-08");
  expect(e.mois.map((m) => m.mois)).toEqual(["2026-08", "2026-09"]);
  expect(e.resteCents).toBe(1000);
});

test("adhésion partielle : aucun mois dû", () => {
  const e = etat(membre(), [v("adhesion", 300, "2027-01-10")]);
  expect(e.adhesion).toMatchObject({ soldee: false, verseCents: 300, resteCents: 200 });
  expect(e.mois).toEqual([]);
  expect(statutDeCotisation(membre(), e, "2027-02")).toEqual({ cle: "partiel", texte: "Adhésion · reste 2,00 $" });
  expect(statutDeCotisation(membre(), etat(membre(), []), "2027-02")).toEqual({ cle: "adhesion", texte: "Adhésion à payer" });
});

test("surplus : 300 déjà versés puis 800, soit 600 pour les cotisations du mois suivant", () => {
  const e = etat(membre(), [v("adhesion", 300, "2027-01-05"), v("adhesion", 200, "2027-01-10"), v("cotisation", 600, "2027-01-10")], "2027-02");
  expect(e.mois.map((m) => [m.mois, m.payeCents])).toEqual([["2027-02", 500], ["2027-03", 100]]);
});

test("deux appareils hors ligne soldent la même adhésion : l'excédent va aux cotisations", () => {
  const e = etat(membre(), [v("adhesion", 500, "2027-01-10"), v("adhesion", 500, "2027-01-11", { numero: "B-000001" })], "2027-02");
  expect(e.adhesion.verseCents).toBe(500);
  expect(e.mois).toEqual([{ mois: "2027-02", duCents: 500, payeCents: 500, etat: "paye" }]);
});

test("un membre repris de l'ancienne liste cotise sans bloquer", () => {
  const m = membre({ ancien: true, dateAdhesion: "2026-07-03", premierMoisDu: "2026-08", reprises: [{ type: "adhesion", cents: 500, date: "2026-07-03" }, { type: "cotisation", cents: 500, date: "2026-08-10" }] });
  const e = etat(m, [v("cotisation", 500, "2026-10-01")], "2026-10");
  expect(e.adhesion.soldee).toBe(true);
  expect(e.mois.map((x) => x.etat)).toEqual(["paye", "paye", "du"]);
});

test("le premier mois dû saisi sur la fiche l'emporte", () => {
  const e = etat(membre({ premierMoisDu: "2026-11" }), [v("adhesion", 500, "2027-01-10")], "2027-01");
  expect(e.mois.map((m) => m.mois)).toEqual(["2026-11", "2026-12", "2027-01"]);
});

test("une demande d'annulation non approuvée laisse le versement compté", () => {
  const a = v("adhesion", 500, "2027-01-10");
  const demandes = [{ recuId: a.recuId, motif: "Erreur", demandeePar: "u1" }];
  expect(etat(membre(), [a], "2027-02", [...recusAnnules(demandes, [])]).adhesion.soldee).toBe(true);
  expect(etat(membre(), [a], "2027-02", [...recusAnnules(demandes, [{ recuId: a.recuId, par: "u2" }])]).adhesion.soldee).toBe(false);
  expect([...recusAnnules([], [{ recuId: a.recuId, par: "u2" }])]).toEqual([]);
});

test("une annulation demande un motif", () => {
  expect(controlerAnnulation("  ")).toEqual(["Indiquez le motif de l'annulation."]);
  expect(controlerAnnulation("Erreur de taux")).toEqual([]);
});

test("état affiché dans la liste", () => {
  const s = (vs: Versement[], mois: string, m = membre()) => statutDeCotisation(m, etat(m, vs, mois), mois);
  const adh = v("adhesion", 500, "2026-12-10"); // premier mois dû : janvier 2027
  expect(s([adh], "2026-12")).toEqual({ cle: "jour", texte: "À jour" });
  expect(s([adh], "2027-01")).toEqual({ cle: "jour", texte: "À jour · janvier à payer" });
  expect(s([adh], "2027-02")).toEqual({ cle: "retard", texte: "En retard · 1 mois" });
  expect(s([adh, v("cotisation", 300, "2027-01-20")], "2027-02")).toEqual({ cle: "partiel", texte: "Partiel · 2,00 $ en janv." });
  expect(s([adh, v("cotisation", 800, "2027-01-20")], "2027-02")).toEqual({ cle: "partiel", texte: "Partiel · 2,00 $ en févr." });
  expect(s([adh, v("cotisation", 800, "2027-01-20")], "2027-04")).toEqual({ cle: "retard", texte: "En retard · 2 mois" });
  expect(s([adh, v("cotisation", 1500, "2027-01-20")], "2027-02")).toEqual({ cle: "jour", texte: "Payé jusqu'en mars 2027" });
  const suspendu = membre({ statut: "suspendu", sansCotisation: [{ de: "2027-01", a: null }] });
  expect(s([adh], "2027-03", suspendu)).toEqual({ cle: "aucun", texte: "Rien de dû (suspendu)" });
});
