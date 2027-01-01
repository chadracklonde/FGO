import { expect, test } from "vitest";
import * as r from "../../src/domaine/roles";

const ROLES = Object.keys(r.LIBELLES) as r.Role[];
const u = (role: r.Role, o: Partial<r.Utilisateur> = {}): r.Utilisateur => ({ uid: role, nom: role, email: "x@exemple.org", role, actif: true, remplacantJusquau: null, ...o });
const qui = (f: (x: r.Utilisateur) => boolean) => ROLES.filter((x) => f(u(x)));

test("finances : lecture, saisie, approbation, clôture", () => {
  expect(qui(r.peutVoirFinances)).toEqual(["superadmin", "ca_ecriture", "ca_lecture", "comptable", "directeur", "secretaire_general"]);
  expect(qui(r.peutSaisirFinances)).toEqual(["superadmin", "ca_ecriture", "comptable"]);
  expect(qui((x) => r.peutApprouverDepense(x, "autre"))).toEqual(["superadmin", "comptable", "directeur", "secretaire_general"]);
  expect(r.peutApprouverDepense(u("comptable"), "comptable")).toBe(false);
  expect(r.peutApprouverDepense(u("comptable"), "superadmin", "comptable")).toBe(false);
  expect(r.peutApprouverPaie(u("superadmin"), "superadmin")).toBe(true);
  expect(qui(r.peutCloturer)).toEqual(["superadmin"]);
});

test("agents : le conseil et le secrétaire n'y ont pas accès", () => {
  expect(qui(r.peutVoirAgents)).toEqual(["superadmin", "comptable", "directeur", "secretaire_general"]);
  expect(qui(r.peutGererAgents)).toEqual(["superadmin", "comptable"]);
  expect(qui((x) => r.peutApprouverPaie(x, "comptable"))).toEqual(["superadmin", "directeur", "secretaire_general"]);
});

test("tableau de bord : le secrétaire voit la partie Membres", () => {
  expect(r.partieDuTableau(u("secretaire"))).toBe("membres");
  expect(r.partieDuTableau(u("ca_lecture"))).toBe("tout");
});

test("un compte inactif ou un remplaçant n'obtient aucun de ces droits", () => {
  expect(r.peutVoirFinances(u("comptable", { actif: false }))).toBe(false);
  expect(r.partieDuTableau(u("directeur", { actif: false }))).toBe(null);
  expect(r.peutSaisirFinances(u("secretaire", { remplacantJusquau: "2099-12-31" }))).toBe(false);
});
