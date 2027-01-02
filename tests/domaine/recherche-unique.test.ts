import { expect, test } from "vitest";
import type { Recu } from "../../src/domaine/annulations";
import { chercher, genresPour, listesPour, type DejaSuivi, type Listes } from "../../src/domaine/recherche-unique";
import { telephoneContient } from "../../src/domaine/recherche";
import { LIBELLES, type Role, type Utilisateur } from "../../src/domaine/roles";
import { membre } from "../ecrans/outils";

const u = (role: Role): Utilisateur => ({ uid: "u", nom: "", email: "", role, actif: true, remplacantJusquau: null });
const recu = (numero: string, membreId: string, o: object = {}) => ({ recuId: numero, v: { numero, membreId, date: "2026-12-15" }, somme: "22 000 CDF", carnet: null, etat: "valable", ...o }) as unknown as Recu;
const suivi: DejaSuivi = {
  membres: [
    membre({ id: "m1", nom: "Exemple", postnom: "", prenom: "Élise", numero: "A-000042", annee: 2026, telephone: "+243 900 000 111" }),
    membre({ id: "m2", nom: "Modèle", postnom: "", prenom: "Sarah", numero: "A-000043", annee: 2026, telephone: "0900 000 222", statut: "suspendu" }),
  ],
  recus: [recu("A-000119", "m1"), recu("A-000087", "m1", { etat: "annule" }), recu("A-000120", "m2", { carnet: "77-3" })],
  categorieDe: () => ({ nom: "Membre effectif" }),
  carteDe: (m) => ({ code: `c${m.id}`, etat: "aimprimer" }),
};
const listes = {
  dons: [{ id: "d1", numero: "A-000004", date: "2026-12-15", donateurId: "o1", donateurNom: "Paul Exemple", nature: "argent", montant: 10000, devise: "USD", cents: 10000, description: "", creeLe: 2 }, { id: "d2", numero: "A-000005", date: "2026-12-16", donateurId: "o1", donateurNom: "Paul Exemple", nature: "nature", montant: 5000, devise: "USD", cents: 5000, description: "Cahiers", creeLe: 1 }],
  donateurs: [{ id: "o1", nom: "Paul Exemple", contact: "" }],
  agents: [{ id: "a1", nom: "Exemple", postnom: "", prenom: "Marie", matricule: "AG-001", fonction: "Comptable", service: "Comptabilité" }],
  biens: [{ id: "b1", numero: "0017", designation: "Machine exemple", emplacement: "Atelier" }, { id: "b2", numero: "0003", designation: "Ordinateur exemple", emplacement: "Bureau" }],
  sorties: [{ id: "s1", bienId: "b2", rang: 1 }],
  decisions_sorties: [{ id: "s1", approuve: true }],
  decisions_finances: [{ id: "d2", approuve: true }],
  projets: [{ id: "p1", nom: "Projet exemple", etat: "en_cours" }],
  beneficiaires: [{ id: "x1", nom: "Bénéficiaire Exemple", numero: "A-000009", situation: "Autre" }],
} as unknown as Listes;
const genres = (role: Role, texte = "exemple") => chercher(u(role), texte, suivi, listes).map((g) => g.genre);
const trouve = (role: Role, texte: string) => chercher(u(role), texte, suivi, listes).flatMap((g) => g.resultats);

test("chaque profil ne voit que ses groupes, même si une autre liste est là", () => {
  const attendu: Record<Role, string[]> = {
    directeur: ["membres", "cartes", "recus", "dons", "donateurs", "agents", "biens", "projets", "beneficiaires"],
    secretaire_general: ["membres", "cartes", "recus", "dons", "donateurs", "agents", "biens", "projets"],
    superadmin: ["membres", "cartes", "recus", "dons", "donateurs", "agents", "biens", "projets"],
    president: ["membres", "recus", "dons", "donateurs", "agents", "biens", "projets"],
    tresorier: ["membres", "recus", "dons", "donateurs", "agents", "biens", "projets"],
    comptable: ["membres", "recus", "dons", "donateurs", "agents", "biens", "projets"],
    secretaire: ["membres", "recus", "agents", "biens"],
    charge_projets: ["projets"],
    chargee_genre: ["projets", "beneficiaires"],
    ca_lecture: ["membres", "recus", "projets"],
    admin_technique: [],
  };
  for (const r of Object.keys(LIBELLES) as Role[]) {
    expect([r, genres(r)]).toEqual([r, attendu[r]]);
    expect([r, genresPour(u(r))]).toEqual([r, attendu[r]]);
  }
  expect(genresPour({ ...u("directeur"), actif: false })).toEqual([]);
});

test("nom sans accents ni ordre, numéros, carnet et téléphone", () => {
  expect(trouve("directeur", "elise exemple").map((x) => x.a)).toEqual(["/fiche?membre=m1", "/cartes?membre=m1", "/versements?q=A-000119", "/versements?q=A-000087"]);
  expect(trouve("directeur", "000042").map((x) => x.titre)).toEqual(["EXEMPLE Élise", "Carte de membre A-000042/2026"]);
  expect(trouve("comptable", "a-000120")[0]).toMatchObject({ titre: "Reçu A-000120", detail: "MODÈLE Sarah · 22 000 CDF · 15/12/2026 · carnet 77-3" });
  expect(trouve("comptable", "77-3").map((x) => x.titre)).toEqual(["Reçu A-000120"]);
  expect(trouve("comptable", "0900 000 111")).toEqual([{ id: "m1", titre: "EXEMPLE Élise", detail: "N° A-000042/2026 · Membre effectif · actif · tél. +243 900 000 111", a: "/fiche?membre=m1" }]);
  expect(trouve("comptable", "+243900000222").map((x) => x.id)).toEqual(["m2"]);
  expect(trouve("comptable", "000087")[0]!.detail).toMatch(/annulé$/);
});

test("la carte d'un membre suspendu n'est pas proposée : son écran ne la montre pas", () => {
  expect(chercher(u("directeur"), "modele", suivi, listes).map((g) => g.genre)).toEqual(["membres", "recus"]);
});

test("dons, donateurs et biens portent leur état", () => {
  expect(trouve("comptable", "don-a-00000").map((x) => x.detail.replaceAll("\u00a0", " "))).toEqual([expect.stringContaining("15/12/2026"), expect.stringMatching(/Cahiers.*· annulé$/)]);
  expect(chercher(u("comptable"), "paul", suivi, listes).find((g) => g.genre === "donateurs")!.resultats[0]!.detail).toBe("1 don");
  expect(trouve("secretaire", "inv-0017")).toMatchObject([{ titre: "INV-0017 · Machine exemple", detail: "En service · Atelier", a: "/inventaire/bien?bien=b1" }]);
  expect(trouve("secretaire", "inv-0003")[0]!.detail).toBe("Sorti de l'inventaire");
});

test("moins de deux caractères : ni résultat ni lecture", () => {
  for (const t of ["", " ", "e", " e "]) { expect(trouve("directeur", t)).toEqual([]); expect(listesPour(u("directeur"), t)).toEqual([]); }
});

test("seules les listes utiles au profil et au numéro sont lues, jamais les dossiers sensibles", () => {
  expect(listesPour(u("secretaire"), "exemple")).toEqual(["agents", "biens", "sorties", "decisions_sorties", "decisions_finances"]);
  expect(listesPour(u("charge_projets"), "exemple")).toEqual(["projets"]);
  expect(listesPour(u("ca_lecture"), "exemple")).toEqual(["projets"]);
  expect(listesPour(u("directeur"), "DON-A-000004")).toEqual(["dons", "decisions_finances"]);
  expect(listesPour(u("directeur"), "+243 900 000 111")).toEqual([]);
  expect(listesPour(u("directeur"), "000042")).toContain("dons");
  expect(listesPour(u("superadmin"), "BEN-A-000009")).toEqual([]);
  for (const r of Object.keys(LIBELLES) as Role[]) {
    expect(listesPour(u(r), "exemple")).not.toContain("dossiers_sensibles");
    expect([r, listesPour(u(r), "exemple").includes("beneficiaires")]).toEqual([r, r === "directeur" || r === "chargee_genre"]);
  }
});

test("téléphone avec ou sans indicatif ni zéro de départ", () => {
  for (const t of ["0900 000 111", "+243 900 000 111", "00243900000111", "900-000-111", "111"]) expect([t, telephoneContient("+243 900 000 111", t)]).toEqual([t, true]);
  expect(telephoneContient("0900 000 111", "+243900000111")).toBe(true);
  expect(telephoneContient("+243 900 000 111", "11")).toBe(false);
  expect(telephoneContient("+243 900 000 111", "a111")).toBe(false);
});
