import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { accepte, en, ficheTest, ouvrir, refuse, semer } from "./outils";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "appareils/A": { uid: "secretaire", creeLe: 1 },
  "appareils/B": { uid: "comptable", creeLe: 1 },
  "appareils/C": { uid: "admin", creeLe: 1 },
  "membres/m1": ficheTest({ numero: "A-000099", creePar: "admin" }),
}));

function creer(uid: string, serie: string, o: object = {}, sansNumero = false) {
  const db = en(env, uid);
  const numero = `${serie}-000001`;
  const b = writeBatch(db);
  b.set(doc(db, "membres/n1"), ficheTest({ numero, creePar: uid, ...o }));
  if (!sansNumero) b.set(doc(db, `numeros/membre_${numero}`), { type: "membre", numero, serie, pour: "n1" });
  return b.commit();
}

test("le secrétaire crée une fiche avec son numéro, le comptable non", async () => {
  await refuse(creer("comptable", "B"));
  await refuse(creer("secretaire", "A", {}, true));
  await refuse(creer("secretaire", "A", { creePar: "admin" }));
  await accepte(creer("secretaire", "A"));
});

test("l'argent reçu avant la mise en service est noté par le super admin ou le conseil", async () => {
  const reprise = { ancien: true, reprises: [{ type: "adhesion", cents: 500, date: "2026-07-03" }] };
  await refuse(creer("secretaire", "A", reprise));
  await accepte(creer("admin", "C", reprise));
});

test("le numéro et les montants repris ne se modifient pas par le secrétaire", async () => {
  const db = en(env, "secretaire");
  await accepte(updateDoc(doc(db, "membres/m1"), { telephone: "1", statut: "suspendu", sansCotisation: [{ de: "2027-01", a: null }] }));
  await refuse(updateDoc(doc(db, "membres/m1"), { numero: "A-000100" }));
  await refuse(updateDoc(doc(db, "membres/m1"), { reprises: [{ type: "adhesion", cents: 500, date: "2026-07-03" }] }));
  await refuse(updateDoc(doc(db, "membres/m1"), { adhesionCents: 0 }));
  await refuse(updateDoc(doc(db, "membres/m1"), { statut: "roi" }));
  await accepte(updateDoc(doc(en(env, "admin"), "membres/m1"), { adhesionCents: 100 }));
});

test("le Directeur exécutif exempte de cotisation et ne change rien d'autre", async () => {
  const db = en(env, "directeur");
  await accepte(updateDoc(doc(db, "membres/m1"), { sansCotisation: [{ de: "2027-01", a: "2027-03" }] }));
  await refuse(updateDoc(doc(db, "membres/m1"), { sansCotisation: [], telephone: "2" }));
  await refuse(updateDoc(doc(en(env, "comptable"), "membres/m1"), { sansCotisation: [] }));
});

test("les photos : image légère, écrite par qui modifie les fiches", async () => {
  const image = "data:image/webp;base64,AAAA";
  await accepte(setDoc(doc(en(env, "secretaire"), "photos/m1"), { image }));
  await refuse(setDoc(doc(en(env, "comptable"), "photos/m1"), { image }));
  await refuse(setDoc(doc(en(env, "secretaire"), "photos/m1"), { image: "https://exemple.org/x.png" }));
  await refuse(setDoc(doc(en(env, "secretaire"), "photos/m1"), { image: image + "A".repeat(80000) }));
});
