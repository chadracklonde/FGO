import { expect, test } from "vitest";
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import { carteAProposer, champsARetirer, copiePublique, estProtege, partVivante } from "../../src/domaine/carte";
import type { Membre } from "../../src/domaine/membre";
import { ficheTest } from "../regles/fiche";

const membre = (o: Partial<Membre> = {}): Membre => ({ ...(ficheTest() as unknown as Membre), id: "m1", ...o });
const donnees = (o: Partial<Parameters<typeof copiePublique>[0]> = {}) => ({
  membre: membre(), association: ASSOCIATION_DE_DEPART, categorie: "Membre physique", dateAdhesion: "2026-07-03",
  historique: [{ mois: "2027-01", etat: "partiel" as const }], resteCents: 200, photo: "data:image/webp;base64,AAAA", aujourdhui: "2027-01-01", ...o,
});

test("la copie publique d'un adulte montre tout ce qui est autorisé", () => {
  expect(copiePublique(donnees())).toEqual({
    numero: "A-000001", nom: "ESSAI Kilo Nadine", photo: "data:image/webp;base64,AAAA", dateAdhesion: "2026-07-03", categorie: "Membre physique",
    historique: [{ mois: "2027-01", etat: "partiel" }], resteCents: 200, resteAu: "2027-01-01", active: true,
  });
});

test("un mineur n'a ni photo, ni historique, ni reste à payer", () => {
  for (const dateNaissance of ["2009-01-02", null]) {
    const c = copiePublique(donnees({ membre: membre({ dateNaissance }) }));
    expect(c).toEqual({ numero: "A-000001", nom: "ESSAI Kilo Nadine", dateAdhesion: "2026-07-03", categorie: "Membre physique", active: true });
  }
});

test("une fiche corrigée en mineur, ou sans date de naissance, fait retirer photo, historique et reste de la copie publique", () => {
  const adulte = membre();
  expect(estProtege(adulte, "2027-01-01")).toBe(false);
  expect(champsARetirer(adulte, membre({ telephone: "1" }), "2027-01-01")).toEqual([]);
  for (const dateNaissance of ["2015-03-02", null])
    expect(champsARetirer(adulte, membre({ dateNaissance }), "2027-01-01")).toEqual(["photo", "historique", "resteCents", "resteAu"]);
  expect(champsARetirer(membre({ type: "groupe", dateNaissance: null }), membre({ type: "personne", dateNaissance: null }), "2027-01-01")).toHaveLength(4);
  expect(champsARetirer(membre({ dateNaissance: "2015-03-02" }), membre({ dateNaissance: "2015-03-02", telephone: "1" }), "2027-01-01")).toEqual([]);
});

test("un groupe n'a pas de date de naissance et n'est pas masqué", () => {
  expect(copiePublique(donnees({ membre: membre({ type: "groupe", dateNaissance: null }) })).resteCents).toBe(200);
});

test("la situation n'apparaît jamais", () => {
  const m = membre({ situations: ["Orphelin", "Veuf ou veuve"], etatCivil: "Veuf ou veuve" });
  expect(JSON.stringify(copiePublique(donnees({ membre: m })))).not.toMatch(/situation|veu|orphelin|adresse|telephone/i);
});

test("une information masquée dans les paramètres est absente", () => {
  const rien = { nom: false, photo: false, date: false, historique: false, categorie: false, reste: false, numero: false, valable: false };
  const c = copiePublique(donnees({ association: { ...ASSOCIATION_DE_DEPART, publique: rien } }));
  expect(c).toEqual({ mention: false, active: true });
});

test("la carte d'un membre suspendu n'est pas valable", () => {
  expect(copiePublique(donnees({ membre: membre({ statut: "suspendu" }) })).active).toBe(false);
});

test("l'historique, le reste et la catégorie du mois suivent à chaque versement", () => {
  expect(partVivante(copiePublique(donnees()))).toEqual({ categorie: "Membre physique", historique: [{ mois: "2027-01", etat: "partiel" }], resteCents: 200, resteAu: "2027-01-01" });
  expect(partVivante(copiePublique(donnees({ membre: membre({ dateNaissance: null }) })))).toEqual({ categorie: "Membre physique" });
});

test("la carte est proposée quand l'adhésion est soldée et qu'aucune n'est active", () => {
  expect(carteAProposer("m1", true, [])).toBe(true);
  expect(carteAProposer("m1", false, [])).toBe(false);
  expect(carteAProposer("m1", true, [{ membreId: "m1", active: true }])).toBe(false);
  expect(carteAProposer("m1", true, [{ membreId: "m1", active: false }, { membreId: "m2", active: true }])).toBe(true);
});
