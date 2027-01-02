import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ficheTest, lotTrace, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { definirMotif } from "../../src/donnees/assistance";
import { enregistrerAssociation } from "../../src/donnees/parametres";
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import { rassembler, remettreAZero, supprimer } from "../../src/donnees/suppression";
import { APPAREILS, comme, oublier } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
const recu = { recuId: "v1", membreId: "m1", codePublic: "a".repeat(32), numero: "E-000001" };
beforeEach(async () => {
  await semer(env, {
    ...APPAREILS, "membres/m1": ficheTest(), "photos/m1": { image: "x" }, "versements/v1": recu, "versements/v1_cotisation": recu, "ecritures/v1": { recuId: "v1" }, [`recus_publics/${recu.codePublic}`]: { numero: "E-000001" },
    "depenses/d1": { numero: "E-000001" }, "pieces/d1_facture": { depenseId: "d1" }, "ecritures/d1": { depenseId: "d1" }, "controles/k1": { cible: "depenses", objet: "d1" },
    "journal/ancien": { auteur: "comptable", action: "essai", objet: "x", date: 1 }, "assistances/ancienne": { par: "admin", portee: "membres" }, "parametres/association": { nom: "Essai" }, "categories/simple": { nom: "Simple" },
    "dossiers_sensibles/s1": { numero: "J-000001", nom: "Réservé" }, "registre_dossiers/s1": { numero: "J-000001", type: "enfant" }, "numeros/dossier_J-000001": { type: "dossier", numero: "J-000001", serie: "J", pour: "s1" },
  });
  oublier();
});
const existe = async (chemin: string) => {
  let r = false;
  await env.withSecurityRulesDisabled(async (c) => { r = (await getDoc(doc(c.firestore() as never, chemin))).exists(); });
  return r;
};

test("supprimer demande un motif et nomme chaque document au journal", async () => {
  const db = en(env, "admin");
  await refuse(deleteDoc(doc(db, "membres/m1")));
  await refuse(lotTrace(db).delete(doc(db, "membres/m1")).commit());
  await refuse(lotTrace(db, "admin", { supprime: ["membres/autre"] }).delete(doc(db, "membres/m1")).commit());
  await refuse(lotTrace(db, "admin", { supprime: ["membres/m1"], motif: "" }).delete(doc(db, "membres/m1")).commit());
  await accepte(lotTrace(db, "admin", { supprime: ["membres/m1"] }).delete(doc(db, "membres/m1")).commit());
  // La ligne d'avant ne sert pas à une deuxième suppression.
  await refuse(deleteDoc(doc(db, "depenses/d1")));
});

test("personne d'autre ne supprime, l'administrateur technique non plus", async () => {
  for (const uid of ["technique", "president", "directeur", "comptable", "secretaire", "tresorier"]) {
    const db = en(env, uid);
    for (const c of ["membres/m1", "versements/v1", "depenses/d1"]) await refuse(deleteDoc(doc(db, c)));
    await refuse(lotTrace(db, uid, { supprime: ["membres/m1"] }).delete(doc(db, "membres/m1")).commit());
  }
});

test("le journal ne se modifie ni ne s'efface, par personne", async () => {
  const db = en(env, "admin");
  for (const c of ["journal/ancien", "assistances/ancienne", "utilisateurs/comptable", "parametres/association", "appareils/E"]) await refuse(lotTrace(db, "admin", { supprime: [c] }).delete(doc(db, c)).commit());
  for (const uid of ["admin", "technique", "president", "comptable"]) {
    await refuse(updateDoc(doc(en(env, uid), "journal/ancien"), { action: "autre" }));
    await refuse(deleteDoc(doc(en(env, uid), "journal/ancien")));
  }
});

test("une dépense part avec sa pièce, son paiement et ses marques ; un reçu avec sa copie publique", async () => {
  const u = comme(env, "admin");
  const chemins = await rassembler("depenses", "d1");
  expect(chemins.sort()).toEqual(["controles/k1", "depenses/d1", "ecritures/d1", "pieces/d1_facture"]);
  await supprimer(u, "depenses/d1", "Dépense E-000001", chemins);
  expect(await existe("ecritures/d1")).toBe(false);
  expect((await rassembler("recus", "v1")).sort()).toEqual(["ecritures/v1", `recus_publics/${recu.codePublic}`, "versements/v1", "versements/v1_cotisation"]);
  const lignes = (await getDocs(collection(en(env, "technique"), "journal"))).docs.map((d) => d.data());
  expect(lignes).toContainEqual(expect.objectContaining({ auteur: "admin", action: "suppression définitive", motif: "Essai des règles", supprime: chemins }));
});

test("la remise à zéro efface les données, dossiers fermés compris, et garde le journal, les comptes et les paramètres", async () => {
  const u = comme(env, "admin");
  await env.withSecurityRulesDisabled(async (c) => {
    const { writeBatch } = await import("firebase/firestore");
    const db = c.firestore() as never;
    const b = writeBatch(db);
    for (let i = 0; i < 205; i++) b.set(doc(db, `suivis/s${i}`), { note: "x" });
    await b.commit();
  });
  await refuse(getDoc(doc(en(env, "admin"), "dossiers_sensibles/s1")));
  definirMotif("admin", "Fin des essais");
  await remettreAZero(u, () => {});
  for (const c of ["membres/m1", "versements/v1", "depenses/d1", "controles/k1", "dossiers_sensibles/s1", "registre_dossiers/s1", "numeros/dossier_J-000001", "suivis/s204", `recus_publics/${recu.codePublic}`]) expect(await existe(c), c).toBe(false);
  for (const c of ["journal/ancien", "assistances/ancienne", "parametres/association", "parametres/remise", "categories/simple", "utilisateurs/comptable"]) expect(await existe(c), c).toBe(true);
  const lignes = (await getDocs(collection(en(env, "admin"), "journal"))).docs.map((d) => d.data()).filter((d) => d.auteur === "admin");
  expect(lignes.length).toBeGreaterThan(3);
  expect(lignes.every((d) => d.motif === "Fin des essais")).toBe(true);
}, 60_000);

const jourA = (jours: number) => new Date(Date.now() + jours * 86_400_000).toISOString().slice(0, 10);

test("dès la date de mise en service : plus de remise à zéro, plus de suppression de masse, et la date ne change plus", async () => {
  const db = en(env, "admin");
  const remettre = () => lotTrace(db).set(doc(db, "parametres/remise"), { le: serverTimestamp(), par: "admin" }).commit();
  const chemins = (n: number) => ["membres/m1", ...Array.from({ length: n - 1 }, (_, i) => `suivis/x${i}`)];
  const effacer = (n: number) => {
    const lot = lotTrace(db, "admin", { supprime: chemins(n) });
    for (const c of chemins(n)) lot.delete(doc(db, c));
    return lot.commit();
  };
  const dater = (miseEnService: string, avant: string) => enregistrerAssociation(comme(env, "admin").uid, { ...ASSOCIATION_DE_DEPART, miseEnService: avant }, { miseEnService });
  await accepte(dater(jourA(3), ""));
  await accepte(remettre());
  await accepte(dater(jourA(-1), jourA(3)));
  await refuse(remettre());
  await refuse(effacer(51));
  expect(await existe("membres/m1")).toBe(true);
  await refuse(dater(jourA(3), jourA(-1)));
  await refuse(dater("", jourA(-1)));
  // Les autres réglages restent modifiables, et une petite suppression reste possible.
  await accepte(enregistrerAssociation(comme(env, "admin").uid, ASSOCIATION_DE_DEPART, { adresse: "Avenue fictive 2" }));
  await accepte(effacer(50));
  expect(await existe("membres/m1")).toBe(false);
});
