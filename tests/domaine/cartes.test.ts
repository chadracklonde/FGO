import { expect, test } from "vitest";
import { titreDe, titreDuSignataire } from "../../src/domaine/association";
import { choisirSignature, etatDeCarte, signataireDeLaCarte } from "../../src/domaine/carte";
import { peutDemanderAnnulation, peutImprimerSignee, peutReglerSceau, peutSigner, peutVoirCartes, type Role, type Utilisateur } from "../../src/domaine/roles";

const ROLES: Role[] = ["superadmin", "ca_ecriture", "ca_lecture", "secretaire", "comptable", "directeur", "secretaire_general"];
const u = (role: Role, o = {}): Utilisateur => ({ uid: "u1", nom: "", email: "", role, actif: true, remplacantJusquau: null, ...o });
const ceux = (f: (x: Utilisateur) => boolean) => ROLES.filter((r) => f(u(r)));

test("une carte est à valider, puis à imprimer, puis imprimée", () => {
  const d = { validations_cartes: [{ code: "b" }, { code: "c" }], impressions_cartes: [{ code: "c" }] };
  expect(["a", "b", "c"].map((c) => etatDeCarte(c, d))).toEqual(["avalider", "aimprimer", "imprimee"]);
});

test("qui voit les cartes, et qui imprime la signature", () => {
  expect(ceux(peutVoirCartes)).toEqual(["superadmin", "directeur", "secretaire_general"]);
  // La signature sort pour la personne qui a validé, et pour le super admin.
  expect(ceux((x) => peutImprimerSignee(x, { par: "u1" }))).toEqual(["superadmin", "directeur", "secretaire_general"]);
  expect(ceux((x) => peutImprimerSignee(x, { par: "autre" }))).toEqual(["superadmin"]);
  // Carte validée par le super admin au nom de u1 : même droit que si u1 l'avait validée.
  expect(ceux((x) => peutImprimerSignee(x, { par: "admin", pour: "u1" }))).toEqual(["superadmin", "directeur", "secretaire_general"]);
  expect(ceux((x) => peutImprimerSignee(x, undefined))).toEqual([]);
  expect(ceux(peutSigner)).toEqual(["directeur", "secretaire_general"]);
  expect(ceux(peutReglerSceau)).toEqual(["superadmin", "directeur"]);
});

test("le titre vient du rôle, avec l'intérim noté dans les signataires", () => {
  const signataires = [{ nom: "Exemple  kilo", fonction: "Directeur exécutif", interim: true }, { nom: "Démo", fonction: "Secrétaire générale", interim: false }];
  expect(titreDe(u("directeur", { nom: "Kilo Exemple" }), [])).toBe("Directeur exécutif");
  expect(titreDe(u("directeur", { nom: "Kilo Exemple" }), signataires)).toBe("Directeur exécutif a.i.");
  expect(titreDe(u("secretaire_general", { nom: "Démo" }), signataires)).toBe("Secrétaire générale");
  // Un titre qui n'est pas celui du rôle n'est pas repris.
  expect(titreDe(u("secretaire_general", { nom: "Kilo Exemple" }), signataires)).toBe("Secrétaire général");
  expect(titreDuSignataire("Secrétaire général")).toBe("Le Secrétaire Général");
});

test("la carte porte la signature de la personne qui l'a validée, jamais celle d'une autre", () => {
  const image = (signataire: string, fonction = "Directeur exécutif") => ({ image: "x", signataire, fonction });
  const v = { par: "u1", le: 1, absenceDirecteur: false, nom: "Exemple Kilo", fonction: "Directeur exécutif" };
  const propre = image("Exemple Kilo");
  expect(choisirSignature(v, propre, image("Autre"))).toBe(propre);
  // L'image enregistrée avant ce réglage sert si elle est au même nom.
  const ancienne = image("Kilo Exemple Nadine");
  expect(choisirSignature(v, null, ancienne)).toBe(ancienne);
  expect(choisirSignature(v, null, image("Autre Personne"))).toBeNull();
  // Carte validée avant ce réglage, sans nom : comme aujourd'hui pour le directeur, rien pour le secrétaire général.
  expect(choisirSignature({ par: "u1", absenceDirecteur: false }, null, ancienne)).toBe(ancienne);
  expect(choisirSignature({ par: "u1", absenceDirecteur: true }, null, ancienne)).toBeNull();
  expect(choisirSignature({ par: "u1", absenceDirecteur: false }, null, image("X", "Secrétaire général"))).toBeNull();
});

test("le nom et le titre imprimés suivent la validation", () => {
  expect(signataireDeLaCarte(undefined)).toEqual({});
  expect(signataireDeLaCarte({ par: "u1", nom: "Démo", fonction: "Secrétaire général", absenceDirecteur: true })).toEqual({ nom: "Démo", fonction: "Secrétaire général" });
  expect(signataireDeLaCarte({ par: "u1", absenceDirecteur: true })).toEqual({ fonction: "Secrétaire général" });
  expect(signataireDeLaCarte({ par: "u1", absenceDirecteur: false }, { image: "x", signataire: "Exemple", fonction: "Directeur exécutif a.i." })).toEqual({ nom: "Exemple", fonction: "Directeur exécutif a.i." });
});

test("qui demande une annulation ; un remplaçant, pour ses propres reçus", () => {
  expect(ceux((x) => peutDemanderAnnulation(x, "autre"))).toEqual(["superadmin", "ca_ecriture", "comptable"]);
  const r = u("secretaire", { remplacantJusquau: "2026-01-01" });
  expect([peutDemanderAnnulation(r, "u1"), peutDemanderAnnulation(r, "autre")]).toEqual([true, false]);
});
