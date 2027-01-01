import { expect, test } from "vitest";
import { LIBELLES, modulesDuRole, peutApprouverAnnulation, peutEditerFiches, peutEncaisser, peutExempter, peutValiderCarte, peutVerifier, type Role, type Utilisateur } from "../../src/domaine/roles";

const u = (role: Role, o: Partial<Utilisateur> = {}): Utilisateur => ({ uid: "u-" + role, nom: "Démo", email: "demo@exemple.org", role, actif: true, remplacantJusquau: null, ...o });
const TOUS = Object.keys(LIBELLES) as Role[];
const ceuxQui = (f: (x: Utilisateur) => boolean) => TOUS.filter((r) => f(u(r))).sort();

test("qui encaisse", () => {
  expect(ceuxQui((x) => peutEncaisser(x, "2027-01-15"))).toEqual(["comptable", "superadmin"]);
});

test("un remplaçant encaisse jusqu'à sa date incluse, jugée sur la date du versement", () => {
  const r = u("secretaire", { remplacantJusquau: "2027-01-15" });
  expect(peutEncaisser(r, "2027-01-15")).toBe(true);
  expect(peutEncaisser(r, "2027-01-16")).toBe(false);
});

test("qui modifie les fiches", () => {
  expect(ceuxQui(peutEditerFiches)).toEqual(["secretaire", "superadmin"]);
});

test("la vérification revient au directeur ou au secrétaire général, jamais à la personne qui a encaissé", () => {
  expect(ceuxQui((x) => peutVerifier(x, "autre"))).toEqual(["directeur", "secretaire_general", "superadmin"]);
  expect(peutVerifier(u("directeur"), "u-directeur")).toBe(false);
  // Ni la personne au nom de qui le super admin a encaissé. Lui agit au nom d'une autre personne.
  expect(peutVerifier(u("directeur"), "u-superadmin", "u-directeur")).toBe(false);
  expect(peutVerifier(u("superadmin"), "u-superadmin")).toBe(true);
});

test("l'annulation est approuvée par une autre personne que son auteur", () => {
  expect(ceuxQui((x) => peutApprouverAnnulation(x, "autre"))).toEqual(["directeur", "secretaire_general", "superadmin"]);
  expect(peutApprouverAnnulation(u("directeur"), "u-directeur")).toBe(false);
  expect(peutApprouverAnnulation(u("superadmin"), "u-superadmin")).toBe(true);
});

test("qui exempte de cotisation", () => {
  expect(ceuxQui(peutExempter)).toEqual(["directeur", "superadmin"]);
});

test("qui valide les cartes", () => {
  expect(ceuxQui(peutValiderCarte)).toEqual(["directeur", "secretaire_general", "superadmin"]);
});

test("un compte inactif n'a aucun droit", () => {
  for (const r of TOUS) {
    const x = u(r, { actif: false, remplacantJusquau: "2099-01-01" });
    expect([peutEncaisser(x, "2027-01-01"), peutEditerFiches(x), peutVerifier(x, "a"), peutApprouverAnnulation(x, "a"), peutValiderCarte(x)]).toEqual([false, false, false, false, false]);
  }
});

test("le secrétaire n'a pas le module Finances", () => {
  expect(modulesDuRole(u("secretaire")).map((m) => m.nom)).not.toContain("Finances");
  expect(modulesDuRole(u("comptable")).map((m) => m.nom)).toContain("Finances");
});
