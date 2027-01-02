import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, documentId } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { COLLECTIONS_SAUVEGARDEES } from "../../src/domaine/administration";
import { accepte, en, lotTrace, ouvrir, refuse, semer } from "./outils";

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
  await accepte(setDoc(doc(en(env, "technique"), "utilisateurs/n"), compte));
  await refuse(setDoc(doc(en(env, "technique"), "utilisateurs/n2"), { ...compte, remplacantJusquau: "2099-01-01" }));
  for (const c of ["membres", "versements", "appareils", "categories"]) await refuse(getDocs(collection(en(env, "sansrole"), c)));
});

test("l'appareil signale sa présence, l'administration technique le retire, et sa série ne sert plus", async () => {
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
  await refuse(updateDoc(doc(en(env, "admin"), "appareils/A"), { retire: true }));
  const db2 = en(env, "admin");
  await accepte(lotTrace(db2).update(doc(db2, "appareils/A"), { retire: true }).commit());
  await refuse(setDoc(doc(db, "numeros/recu_A-000002"), { ...numero("A"), numero: "A-000002" }));
  await refuse(updateDoc(doc(db, "appareils/A"), { vu: serverTimestamp() }));
  await refuse(deleteDoc(doc(en(env, "admin"), "appareils/A")));
});

test("l'adresse du relais d'e-mails ne se règle pas dans la base, même par le super administrateur", async () => {
  const relais = { adresse: "https://script.google.com/macros/s/pirate/exec" };
  await refuse(setDoc(doc(en(env, "technique"), "parametres/relais"), relais));
  const db = en(env, "admin");
  await refuse(lotTrace(db).set(doc(db, "parametres/relais"), relais).commit());
});

test("les deux administrateurs lisent tout ce que contient la sauvegarde, et elle laisse une trace", async () => {
  for (const uid of ["admin", "technique"]) {
  const db = en(env, uid);
  for (const c of COLLECTIONS_SAUVEGARDEES) await accepte(getDocs(query(collection(db, c), orderBy(documentId()), limit(200))));
  await accepte(getDocs(collection(db, "sauvegardes")));
  await refuse(getDocs(collection(db, "dossiers_sensibles")));
  }
  const db = en(env, "technique");
  await accepte(setDoc(doc(db, "sauvegardes/s1"), { par: "technique", parNom: "Démo", le: serverTimestamp(), documents: 12 }));
  for (const uid of ["ca", "directeur", "comptable", "president", "tresorier"]) {
    await refuse(getDocs(collection(en(env, uid), "sauvegardes")));
    await refuse(setDoc(doc(en(env, uid), "sauvegardes/s2"), { par: uid, parNom: "Démo", le: serverTimestamp(), documents: 1 }));
  }
});
