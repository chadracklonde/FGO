import { expect, test } from "vitest";
import { champsACorriger, diagnostiquer, lireVersementRefuse } from "../../src/domaine/refus";
import type { Saisie } from "../../src/donnees/rejets";
import { ficheTest } from "../regles/fiche";

const versement = { membreId: "m1", nature: "cotisation", montant: 500, devise: "USD", taux: 2800, tauxConfirme: true, date: "2027-01-02", caisse: "caisse", recu: "manuel", numeroCarnet: "12", recuId: "r1", numero: "A-000001", codePublic: "c" };
const saisie = (o: Partial<Saisie> = {}): Saisie => ({ id: "j1", uid: "u1", resume: "Versement A-000001", action: "versement", objet: "versements/r1", donnees: versement, creeLe: "2027-01-01T10:00:00Z", etat: "refusee", motif: "Refusée par les règles d'accès.", ...o });
const contexte = { jour: "2027-01-03", miseEnService: "2026-12-01", membres: [{ id: "m1" }], carnets: [] as { recuId: string; numeroCarnet: string }[], dernierTaux: 2800 };

test("le motif est précisé quand l'application le retrouve", () => {
  expect(diagnostiquer(saisie(), contexte)).toEqual({ motif: "Refusée par les règles d'accès.", champ: null });
  expect(diagnostiquer(saisie(), { ...contexte, jour: "2027-01-01" }).champ).toBe("date");
  expect(diagnostiquer(saisie(), { ...contexte, carnets: [{ recuId: "r2", numeroCarnet: "0012" }] })).toEqual({ motif: "Le numéro de carnet 12 est déjà enregistré.", champ: "numeroCarnet" });
  expect(diagnostiquer(saisie(), { ...contexte, membres: [] }).motif).toContain("fiche de ce membre");
  expect(diagnostiquer(saisie(), { ...contexte, dernierTaux: 280 }).champ).toBe("taux");
});

test("une fiche d'ancien membre postérieure à la mise en service se corrige par sa date", () => {
  const s = saisie({ action: "fiche créée", donnees: { ...ficheTest({ ancien: true, dateAdhesion: "2026-12-05" }), id: "m2" } });
  expect(diagnostiquer(s, contexte).champ).toBe("dateAdhesion");
  expect(champsACorriger(s)).toEqual(["dateAdhesion", "adhesionCents"]);
});

test("les champs à corriger suivent la saisie", () => {
  expect(champsACorriger(saisie())).toEqual(["date", "montant", "taux", "numeroCarnet"]);
  expect(champsACorriger(saisie({ donnees: { ...versement, recu: "electronique", numeroCarnet: null } }))).toEqual(["date", "montant", "taux"]);
  expect(champsACorriger(saisie({ action: "annulation demandée", donnees: null }))).toEqual([]);
});

test("une ancienne saisie sans numéro de reçu ne se renvoie pas", () => {
  expect(lireVersementRefuse(saisie({ donnees: { membreId: "m1" } }))).toBeNull();
  expect(lireVersementRefuse(saisie())?.numero).toBe("A-000001");
});
