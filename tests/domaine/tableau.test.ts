import { expect, test } from "vitest";
import { lireComptes } from "../../src/domaine/comptes";
import { etatDuMembre, statutDeCotisation } from "../../src/domaine/cotisant";
import type { LigneDuLivre } from "../../src/domaine/livre";
import type { Membre } from "../../src/domaine/membre";
import { ligneDeCotisation } from "../../src/domaine/retards";
import { aControler, evolution, tableauDeLArgent, tableauDesCotisations, tableauDesMembres } from "../../src/domaine/tableau";
import type { Versement } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const jour = "2027-02-15";
const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
const versement = (id: string, o: Partial<Versement> = {}) => ({ id, recuId: id, numero: `A-${id}`, membreId: "m1", type: "cotisation", cents: 500, toleranceCents: 0, date: "2027-02-10", ...o }) as Versement;
const ligne = (o: Partial<Membre>, versements: Versement[] = [], annules = new Set<string>()) => {
  const m: Membre = { ...(ficheTest() as unknown as Membre), id: "m1", ancien: true, dateAdhesion: "2026-10-05", premierMoisDu: "2026-11", categories: [{ categorieId: "physique", depuis: "2026-01" }], ...o };
  const e = etatDuMembre(m, versements, annules, tarifs, "2027-02");
  return ligneDeCotisation(m, e, statutDeCotisation(m, e, "2027-02"), { id: "physique", nom: "Membre physique", active: true, tarifs: tarifs.physique }, "2027-02");
};
const suspendu = ligne({ id: "m3", statut: "suspendu", situations: ["Orphelin"], sansCotisation: [{ de: "2026-01", a: null }] });
const nouveau = ligne({ id: "m2", situations: ["Orphelin"], dateAdhesion: "2027-02-03", premierMoisDu: "2027-03" });

test("membres : un suspendu n'est pas dans le total actif", () => {
  expect(tableauDesMembres([ligne({}), nouveau, suspendu], jour)).toEqual({
    actifs: 2, parStatut: { actif: 2, suspendu: 1, sorti: 0 }, exemptes: 0, parCategorie: [{ nom: "Membre physique", n: 2 }], parSituation: [{ nom: "Orphelin", n: 1 }], adhesionsDuMois: 1, adhesionsDeLAnnee: 1,
  });
});

test("cotisations : l'arriéré de 2026 est distinct du dû de 2027, un reçu annulé ne compte pas", () => {
  const versements = [versement("v1", { date: "2027-01-10" }), versement("v2"), versement("v3"), versement("v4", { type: "adhesion" })];
  const annules = new Set(["v3"]);
  // Dû : novembre à février. Payé : novembre et décembre.
  expect(tableauDesCotisations([ligne({}, versements, annules)], versements, annules, jour)).toEqual({
    mois: { attenduCents: 500, encaisseCents: 500 }, annee: { attenduCents: 1000, encaisseCents: 1000 }, arrieresCents: 0, resteAnneeCents: 1000, aJour: 0, partiels: 0, enRetard: 1,
  });
  expect(tableauDesCotisations([ligne({})], [], new Set(), jour)).toMatchObject({ arrieresCents: 1000, resteAnneeCents: 1000 });
});

const l = (o: Partial<LigneDuLivre>): LigneDuLivre => ({ id: "x", source: "recette", rubrique: "don", compte: "caisse_usd", date: jour, annee: 2027, tardive: false, annulation: false, montant: 100, cents: 100, libelle: "", ...o });
const livre = [
  l({ date: "2026-12-30", annee: 2026, montant: 1000, cents: 1000 }), l({ date: "2027-01-05", montant: 300, cents: 300 }), l({}),
  l({ source: "depense", rubrique: "remuneration", montant: -40, cents: -40 }), l({ source: "depense", rubrique: "avance", montant: -10, cents: -10 }),
  l({ source: "change", rubrique: null, montant: -50, cents: -50 }), l({ source: "change", rubrique: null, compte: "caisse_cdf", montant: 1400, cents: 50 }),
];

test("argent : jour, mois, année et soldes ; le change n'est ni recette ni dépense", () => {
  const t = tableauDeLArgent(livre, lireComptes([]), jour);
  expect([t.jour.recettes.cents, t.mois.recettes.cents, t.annee.recettes.cents]).toEqual([100, 100, 400]);
  expect(t.annee.depenses.cents).toBe(50);
  expect(t.soldes).toMatchObject({ caisse_usd: 1300, caisse_cdf: 1400 });
  expect(t.remunerationsCents).toBe(40);
});

test("évolution : douze mois, zéros compris", () => {
  const c = evolution({ lignes: [ligne({}), nouveau], livre }, "2027-02");
  expect(c.map((x) => x.mois)).toHaveLength(12);
  expect(c[0]).toEqual({ mois: "2026-03", adhesions: 0, inscrits: 0, recettesCents: 0, depensesCents: 0 });
  expect(c.at(-3)).toEqual({ mois: "2026-12", adhesions: 0, inscrits: 1, recettesCents: 1000, depensesCents: 0 });
  expect(c.at(-1)).toEqual({ mois: "2027-02", adhesions: 1, inscrits: 2, recettesCents: 100, depensesCents: 50 });
});

test("à contrôler", () => {
  expect(aControler({
    souches: [{ etat: "a_verifier" }, { etat: "a_verifier" }, { etat: "souche_manquante" }, { etat: "ecart" }, { etat: "verifie" }],
    cartes: [{ code: "a", active: true }, { code: "b", active: true }, { code: "c", active: false }], cartesValidees: [{ code: "a" }],
    depenses: ["a_approuver", "au_president", "payee", "a_regulariser"],
  })).toEqual({ souchesAVerifier: 2, souchesManquantes: 1, ecarts: 1, cartesAValider: 1, depensesAApprouver: 2, depensesARegulariser: 1 });
});
