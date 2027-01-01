import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { arrayUnion, deleteDoc, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { accepte, en, ficheTest, lotDeVersement, ouvrir, refuse, semer } from "./outils";

const code = "c".repeat(32);
const image = "data:image/webp;base64,AAAA";
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "membres/m1": ficheTest(),
  "membres/mineur": ficheTest({ numero: "A-000002", dateNaissance: "2020-02-29" }),
  "membres/sansdate": ficheTest({ numero: "A-000003", dateNaissance: null }),
  "appareils/A": { uid: "comptable", creeLe: 1 },
}));

function preparer(uid: string, membreId = "m1", copie: object = {}, c = code) {
  const db = en(env, uid);
  const numero = { m1: "A-000001", mineur: "A-000002", sansdate: "A-000003" }[membreId];
  const b = writeBatch(db);
  b.set(doc(db, "cartes_membres", c), { membreId, active: true, delivreeLe: "2027-01-01", creePar: uid, le: serverTimestamp() });
  b.set(doc(db, "cartes", c), { numero, nom: "ESSAI", active: true, ...copie });
  return b.commit();
}

test("qui prépare une carte", async () => {
  await refuse(preparer("lecteur"));
  await accepte(preparer("comptable"));
  await accepte(preparer("secretaire", "m1", {}, "d".repeat(32)));
  await accepte(getDoc(doc(en(env, null), "cartes", code)));
});

test("la copie publique n'accepte que les informations autorisées", async () => {
  await refuse(preparer("comptable", "m1", { situations: ["Orphelin"] }));
  await refuse(preparer("comptable", "m1", { adresse: "x" }));
  await refuse(preparer("comptable", "m1", { numero: "A-000009" }));
  await refuse(preparer("comptable", "m1", {}, "court"));
  await accepte(preparer("comptable", "m1", { photo: image, historique: [], resteCents: 0, resteAu: "2027-01-01", categorie: "x", dateAdhesion: "2026-07-03" }));
});

test("pour un mineur, le serveur refuse photo, historique et reste à payer", async () => {
  for (const m of ["mineur", "sansdate"]) {
    await refuse(preparer("comptable", m, { photo: image }));
    await refuse(preparer("comptable", m, { historique: [] }));
    await refuse(preparer("comptable", m, { resteCents: 0 }));
  }
  await accepte(preparer("comptable", "mineur"));
});

test("une date de naissance corrigée en celle d'un mineur retire la photo et l'historique dans la même opération", async () => {
  await accepte(preparer("secretaire", "m1", { photo: image, historique: [], resteCents: 0, resteAu: "2027-01-01" }));
  const db = en(env, "secretaire");
  const b = writeBatch(db);
  b.update(doc(db, "membres/m1"), { dateNaissance: "2015-03-02" });
  b.update(doc(db, "cartes", code), { photo: deleteField(), historique: deleteField(), resteCents: deleteField(), resteAu: deleteField() });
  await accepte(b.commit());
  const copie = (await getDoc(doc(en(env, null), "cartes", code))).data()!;
  if (Object.keys(copie).some((k) => ["photo", "historique", "resteCents", "resteAu"].includes(k))) throw new Error("La copie publique garde des informations protégées");
  await accepte(updateDoc(doc(db, "cartes", code), { active: false }));
});

test("validation : directeur, ou secrétaire général en son absence", async () => {
  await accepte(preparer("comptable"));
  const valider = (uid: string, o = {}) => setDoc(doc(en(env, uid), "validations_cartes", code), { par: uid, le: serverTimestamp(), absenceDirecteur: false, ...o });
  for (const uid of ["admin", "comptable", "secretaire", "sg"]) await refuse(valider(uid));
  await accepte(valider("directeur"));
});

test("une carte désactivée ne redevient pas valable", async () => {
  await accepte(preparer("secretaire"));
  const db = en(env, "secretaire");
  await refuse(updateDoc(doc(en(env, "comptable"), "cartes_membres", code), { active: false }));
  await refuse(updateDoc(doc(db, "cartes_membres", code), { active: false }));
  const b = writeBatch(db);
  b.update(doc(db, "cartes_membres", code), { active: false });
  b.update(doc(db, "cartes", code), { active: false });
  await accepte(b.commit());
  await refuse(updateDoc(doc(db, "cartes", code), { active: true }));
  await refuse(updateDoc(doc(db, "cartes_membres", code), { active: true }));
});

test("la signature et le sceau : super admin et directeur seulement", async () => {
  await accepte(setDoc(doc(en(env, "admin"), "signatures/signature"), { image }));
  for (const uid of ["admin", "directeur"]) await accepte(getDoc(doc(en(env, uid), "signatures/signature")));
  for (const uid of ["sg", "comptable", "secretaire", "ca", "lecteur", null]) await refuse(getDoc(doc(en(env, uid), "signatures/signature")));
  await refuse(setDoc(doc(en(env, "secretaire"), "signatures/sceau"), { image }));
  const complet = { image, signataire: "Essai", fonction: "Directeur exécutif", par: "directeur", parNom: "Démo", le: serverTimestamp() };
  await accepte(setDoc(doc(en(env, "directeur"), "signatures/sceau"), complet));
  await refuse(setDoc(doc(en(env, "directeur"), "signatures/sceau"), { ...complet, par: "admin" }));
  await refuse(setDoc(doc(en(env, "directeur"), "signatures/autre"), complet));
  for (const uid of ["sg", "ca", "secretaire"]) await refuse(deleteDoc(doc(en(env, uid), "signatures/sceau")));
  await accepte(deleteDoc(doc(en(env, "directeur"), "signatures/sceau")));
});

test("le plus gros encaissement passe en une opération : deux parts, carnet, photo, carte et journal", async () => {
  await accepte(preparer("comptable"));
  const db = en(env, "comptable");
  const b = lotDeVersement(db, "comptable", { versement: { type: "adhesion", montant: 200, cents: 200, recu: "manuel", numeroCarnet: "12" }, surplus: { montant: 600, cents: 600 } });
  b.set(doc(db, "carnets/v1"), { numeroCarnet: "12", par: "comptable", photo: true, le: serverTimestamp() });
  b.set(doc(db, "justificatifs/v1"), { image });
  b.update(doc(db, "cartes", code), { historique: [{ mois: "2026-12", etat: "paye" }], resteCents: 0, resteAu: "2026-12-10" });
  b.set(doc(db, "journal/j1"), { auteur: "comptable", action: "versement", objet: "versements/v1", date: serverTimestamp() });
  await accepte(b.commit());
});

test("l'impression d'une carte validée : avec signature pour le directeur et le super admin, sans pour le secrétaire général", async () => {
  await accepte(preparer("comptable"));
  let instant = 0;
  const noter = (uid: string, signee: boolean, o = {}) => setDoc(doc(en(env, uid), "impressions_cartes", code), { par: uid, le: serverTimestamp(), signee, tirages: arrayUnion({ le: ++instant, signee }), ...o }, { merge: true });
  await refuse(noter("directeur", true));
  await accepte(setDoc(doc(en(env, "directeur"), "validations_cartes", code), { par: "directeur", le: serverTimestamp(), absenceDirecteur: false }));
  for (const uid of ["comptable", "secretaire", "ca", "lecteur"]) await refuse(noter(uid, false));
  await refuse(noter("sg", true));
  await refuse(noter("directeur", true, { par: "admin" }));
  await accepte(noter("sg", false));
  await accepte(noter("directeur", true));
  await accepte(noter("admin", true));
  const s = await getDoc(doc(en(env, "ca"), "impressions_cartes", code));
  expect(s.data()!.tirages).toEqual([false, true, true].map((signee) => ({ le: expect.any(Number), signee })));
  await refuse(noter("admin", true, { tirages: [] }));
  await refuse(noter("admin", true, { tirages: arrayUnion({ le: 99, signee: false }) }));
});

test("une carte perdue est remplacée en une opération", async () => {
  await accepte(preparer("comptable"));
  const nouveau = "e".repeat(32);
  const db = en(env, "directeur");
  const b = writeBatch(db);
  b.update(doc(db, "cartes_membres", code), { active: false });
  b.update(doc(db, "cartes", code), { active: false });
  b.set(doc(db, "cartes_membres", nouveau), { membreId: "m1", active: true, delivreeLe: "2027-01-01", creePar: "directeur", le: serverTimestamp() });
  b.set(doc(db, "cartes", nouveau), { numero: "A-000001", nom: "ESSAI", active: true });
  await accepte(b.commit());
});

test("le super admin réécrit les copies publiques quand une information est masquée, par groupes de cinq", async () => {
  const codes = ["1", "2", "3", "4", "5"].map((x) => x.repeat(32));
  await accepte(preparer("comptable", "m1", { photo: image, historique: [], resteCents: 0, resteAu: "2027-01-01" }));
  for (const [i, c] of codes.slice(0, 4).entries()) await accepte(preparer("comptable", i % 2 ? "mineur" : "m1", {}, c));
  const db = en(env, "admin");
  const b = writeBatch(db);
  for (const c of [code, ...codes.slice(0, 4)]) b.set(doc(db, "cartes", c), { mention: false, active: true });
  await accepte(b.commit());
  const copie = (await getDoc(doc(en(env, null), "cartes", code))).data()!;
  if (Object.keys(copie).sort().join() !== "active,mention") throw new Error("La copie publique garde des informations masquées");
  await refuse(updateDoc(doc(db, "cartes", code), { mention: true }));
});

test("la copie d'une carte désactivée ne garde aucune information", async () => {
  await accepte(preparer("comptable", "m1", { photo: image }));
  const db = en(env, "directeur");
  const b = writeBatch(db);
  b.update(doc(db, "cartes_membres", code), { active: false });
  b.set(doc(db, "cartes", code), { active: false });
  await accepte(b.commit());
});
