import { expect, test } from "vitest";
import { etatDeCarte } from "../../src/domaine/carte";
import { peutDemanderAnnulation, peutImprimerSignee, peutVoirCartes, type Role, type Utilisateur } from "../../src/domaine/roles";

const ROLES: Role[] = ["superadmin", "ca_ecriture", "ca_lecture", "secretaire", "comptable", "directeur", "secretaire_general"];
const u = (role: Role, o = {}): Utilisateur => ({ uid: "u1", nom: "", email: "", role, actif: true, remplacantJusquau: null, ...o });
const ceux = (f: (x: Utilisateur) => boolean) => ROLES.filter((r) => f(u(r)));

test("une carte est à valider, puis à imprimer, puis imprimée", () => {
  const d = { validations_cartes: [{ code: "b" }, { code: "c" }], impressions_cartes: [{ code: "c" }] };
  expect(["a", "b", "c"].map((c) => etatDeCarte(c, d))).toEqual(["avalider", "aimprimer", "imprimee"]);
});

test("qui voit les cartes, et qui imprime la signature", () => {
  expect(ceux(peutVoirCartes)).toEqual(["superadmin", "directeur", "secretaire_general"]);
  expect(ceux(peutImprimerSignee)).toEqual(["superadmin", "directeur"]);
});

test("qui demande une annulation ; un remplaçant, pour ses propres reçus", () => {
  expect(ceux((x) => peutDemanderAnnulation(x, "autre"))).toEqual(["superadmin", "ca_ecriture", "comptable"]);
  const r = u("secretaire", { remplacantJusquau: "2026-01-01" });
  expect([peutDemanderAnnulation(r, "u1"), peutDemanderAnnulation(r, "autre")]).toEqual([true, false]);
});
