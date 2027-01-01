import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, documentId } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { COLLECTIONS_SAUVEGARDEES } from "../../src/domaine/administration";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "appareils/A": { uid: "comptable", creeLe: 1 },
  "appareils/B": { uid: "comptable", creeLe: 1, retire: true },
  "utilisateurs/sansrole": { nom: "x", email: "x@exemple.org", role: null, actif: true, remplacantJusquau: null },
  "membres/m1": { nom: "ESSAI" },
  "justificatifs/v1": { image: "x" },
  "ecritures/v1": { cents: 1, saisiPar: "comptable" },
}));
const numero = (serie: string) => ({ type: "recu", numero: `${serie}-000001`, serie, pour: "v1" });

test("un compte sans rôle n'a accès à rien", async () => {
  const compte = { nom: "N", email: "n@exemple.org", role: null, actif: true, remplacantJusquau: null };
  await accepte(setDoc(doc(en(env, "admin"), "utilisateurs/n"), compte));
  await refuse(setDoc(doc(en(env, "admin"), "utilisateurs/n2"), { ...compte, remplacantJusquau: "2099-01-01" }));
  for (const c of ["membres", "versements", "appareils", "categories"]) await refuse(getDocs(collection(en(env, "sansrole"), c)));
});

test("l'appareil signale sa présence, le super admin le retire, et sa série ne sert plus", async () => {
  const db = en(env, "comptable");
  await accepte(updateDoc(doc(db, "appareils/A"), { nom: "Téléphone Android", vu: serverTimestamp() }));
  await refuse(updateDoc(doc(db, "appareils/A"), { vu: 5 }));
  await refuse(updateDoc(doc(db, "appareils/A"), { uid: "admin" }));
  await refuse(updateDoc(doc(en(env, "secretaire"), "appareils/A"), { vu: serverTimestamp() }));
  await refuse(updateDoc(doc(db, "appareils/B"), { retire: false }));
  await refuse(updateDoc(doc(en(env, "admin"), "appareils/B"), { retire: false }));
  await accepte(setDoc(doc(db, "numeros/recu_A-000001"), numero("A")));
  await refuse(setDoc(doc(db, "numeros/recu_B-000001"), numero("B")));
  await refuse(updateDoc(doc(en(env, "ca"), "appareils/A"), { retire: true }));
  await accepte(updateDoc(doc(en(env, "admin"), "appareils/A"), { retire: true }));
  await refuse(setDoc(doc(db, "numeros/recu_A-000002"), { ...numero("A"), numero: "A-000002" }));
  await refuse(updateDoc(doc(db, "appareils/A"), { vu: serverTimestamp() }));
  await refuse(deleteDoc(doc(en(env, "admin"), "appareils/A")));
});

test("le super admin lit tout ce que contient la sauvegarde, et elle seule laisse une trace", async () => {
  const db = en(env, "admin");
  for (const c of COLLECTIONS_SAUVEGARDEES) await accepte(getDocs(query(collection(db, c), orderBy(documentId()), limit(200))));
  await accepte(setDoc(doc(db, "sauvegardes/s1"), { par: "admin", parNom: "Démo", le: serverTimestamp(), documents: 12 }));
  await accepte(getDocs(collection(db, "sauvegardes")));
  for (const uid of ["ca", "directeur", "comptable"]) {
    await refuse(getDocs(collection(en(env, uid), "sauvegardes")));
    await refuse(setDoc(doc(en(env, uid), "sauvegardes/s2"), { par: uid, parNom: "Démo", le: serverTimestamp(), documents: 1 }));
  }
});
