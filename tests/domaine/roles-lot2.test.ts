import { expect, test } from "vitest";
import * as r from "../../src/domaine/roles";

const ROLES = Object.keys(r.LIBELLES) as r.Role[];
const u = (role: r.Role, o: Partial<r.Utilisateur> = {}): r.Utilisateur => ({ uid: role, nom: role, email: "x@exemple.org", role, actif: true, remplacantJusquau: null, ...o });
const qui = (f: (x: r.Utilisateur) => boolean) => ROLES.filter((x) => f(u(x)));

test("finances : lecture, saisie, contrôle, seuil", () => {
  expect(qui(r.peutVoirFinances)).toEqual(["president", "tresorier", "secretaire_general", "directeur", "comptable", "ca_lecture", "superadmin"]);
  expect(qui(r.peutSaisirFinances)).toEqual(["comptable", "superadmin"]);
  expect(qui(r.peutControler)).toEqual(["tresorier", "superadmin"]);
  expect(qui(r.peutReglerSeuil)).toEqual(["president", "superadmin"]);
  expect(r.peutVoirControle(u("ca_lecture"))).toBe(false);
});

test("agents : le secrétaire administratif tient les fiches sans voir les sommes ; le conseil n'y a pas accès", () => {
  expect(qui(r.peutVoirPaie)).toEqual(["president", "tresorier", "secretaire_general", "directeur", "comptable", "superadmin"]);
  expect(r.peutVoirAgents(u("secretaire"))).toBe(true);
  expect(qui(r.peutGererAgents)).toEqual(["secretaire", "superadmin"]);
  expect(qui(r.peutGererPaie)).toEqual(["comptable", "superadmin"]);
});

test("chaque nouveau profil a son module ; les dossiers sensibles restent à deux profils", () => {
  expect(qui(r.peutVoirDossiersSensibles)).toEqual(["directeur", "chargee_genre"]);
  expect(qui(r.peutTenirProjets)).toEqual(["charge_projets", "superadmin"]);
  expect(qui(r.peutTenirConseil)).toEqual(["secretaire_general", "superadmin"]);
  expect(qui(r.peutTenirCourrier)).toEqual(["secretaire", "superadmin"]);
  expect(qui(r.peutVoirBeneficiaires)).toEqual(["directeur", "chargee_genre", "superadmin"]);
  expect(qui(r.peutSupprimer)).toEqual(["superadmin"]);
});

test("dons : le comptable tient, la direction et le trésorier consultent ; inventaire : le secrétaire administratif tient", () => {
  expect(qui(r.peutVoirDons)).toEqual(["president", "tresorier", "secretaire_general", "directeur", "comptable", "superadmin"]);
  expect(qui(r.peutTenirDons)).toEqual(["comptable", "superadmin"]);
  expect(qui(r.peutVoirInventaire)).toEqual(["president", "tresorier", "secretaire_general", "directeur", "comptable", "secretaire", "superadmin"]);
  expect(qui(r.peutTenirInventaire)).toEqual(["secretaire", "superadmin"]);
  expect(qui(r.peutVoirEnvois)).toEqual(["president", "tresorier", "directeur", "comptable", "secretaire", "superadmin"]);
  expect(qui(r.peutEnvoyer)).toEqual(["comptable", "secretaire", "superadmin"]);
});

test("l'administrateur technique n'attribue pas le compte de secours et ne touche pas au sien", () => {
  const t = u("admin_technique");
  expect(r.rolesAttribuables(t)).not.toContain("superadmin");
  expect(r.rolesAttribuables(u("superadmin"))).toContain("superadmin");
  expect(r.rolesAttribuables(u("president"))).toEqual([]);
  expect(r.peutModifierCompte(t, { id: t.uid, role: "admin_technique" })).toBe(false);
  expect(r.peutModifierCompte(t, { id: "x", role: "superadmin" })).toBe(false);
  expect(r.peutModifierCompte(t, { id: "x", role: "comptable" })).toBe(true);
  expect([r.peutSaisirFinances(t), r.peutVoirFinances(t), r.peutEditerFiches(t)]).toEqual([false, false, false]);
});

test("un ancien compte du conseil en modification lit seulement", () => {
  expect(r.lireRole("ca_ecriture")).toBe("ca_lecture");
});

test("tableau de bord : le secrétaire voit la partie Membres, le conseil rien", () => {
  expect(r.partieDuTableau(u("secretaire"))).toBe("membres");
  expect(r.partieDuTableau(u("ca_lecture"))).toBeNull();
});

test("le conseil lit les membres, les finances et les actes ; ni projets ni bénéficiaires", () => {
  const c = u("ca_lecture");
  expect([r.peutVoirMembres(c), r.peutVoirFinances(c), r.peutVoirConseil(c)]).toEqual([true, true, true]);
  expect([r.peutVoirProjets(c), r.peutVoirChiffresSociaux(c), r.peutVoirBeneficiaires(c)]).toEqual([false, false, false]);
});

test("un compte inactif ou un remplaçant n'obtient aucun de ces droits", () => {
  expect(r.peutVoirFinances(u("comptable", { actif: false }))).toBe(false);
  expect(r.partieDuTableau(u("directeur", { actif: false }))).toBe(null);
  expect(r.peutSaisirFinances(u("secretaire", { remplacantJusquau: "2099-12-31" }))).toBe(false);
});
