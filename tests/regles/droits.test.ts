import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { accepte, en, ficheTest, ouvrir, refuse, semer } from "./outils";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "membres/m1": ficheTest(),
  "versements/v1": { cents: 500, encaissePar: "comptable" },
  "cartes/code1": { numero: "A-000001", active: true },
}));

test("sans compte, compte inactif ou compte sans rôle : tout est refusé", async () => {
  for (const uid of [null, "inactif", "inconnu"]) {
    const db = en(env, uid);
    await refuse(getDoc(doc(db, "membres/m1")));
    await refuse(getDocs(collection(db, "versements")));
    await refuse(setDoc(doc(db, "membres/m9"), { nom: "X" }));
    await refuse(setDoc(doc(db, "utilisateurs/inconnu"), { role: "superadmin", actif: true }));
  }
});

test("seul le super admin crée les comptes et attribue les rôles", async () => {
  const compte = { nom: "Nouveau", email: "nouveau@exemple.org", role: "comptable", actif: true, remplacantJusquau: null };
  await accepte(setDoc(doc(en(env, "admin"), "utilisateurs/n1"), compte));
  await refuse(setDoc(doc(en(env, "admin"), "utilisateurs/n2"), { ...compte, role: "roi" }));
  for (const uid of ["ca", "directeur", "comptable", "secretaire"]) {
    await refuse(setDoc(doc(en(env, uid), "utilisateurs/n3"), compte));
    await refuse(updateDoc(doc(en(env, uid), "utilisateurs", uid), { role: "superadmin" }));
  }
});

test("le super admin ne se retire pas son propre accès", async () => {
  await refuse(updateDoc(doc(en(env, "admin"), "utilisateurs/admin"), { actif: false }));
  await refuse(updateDoc(doc(en(env, "admin"), "utilisateurs/admin"), { role: "secretaire" }));
  await accepte(updateDoc(doc(en(env, "admin"), "utilisateurs/admin"), { nom: "Autre nom" }));
});

test("chacun lit son compte, pas celui des autres", async () => {
  await accepte(getDoc(doc(en(env, "comptable"), "utilisateurs/comptable")));
  await refuse(getDoc(doc(en(env, "comptable"), "utilisateurs/directeur")));
  await accepte(getDocs(collection(en(env, "admin"), "utilisateurs")));
});

test("tous les rôles actifs lisent les membres et les versements", async () => {
  for (const uid of ["admin", "ca", "lecteur", "secretaire", "comptable", "directeur", "sg", "remplacant"]) {
    await accepte(getDocs(collection(en(env, uid), "membres")));
    await accepte(getDocs(collection(en(env, uid), "versements")));
  }
});

test("un versement ne se modifie ni ne se supprime", async () => {
  for (const uid of ["admin", "ca", "comptable", "directeur"]) {
    await refuse(updateDoc(doc(en(env, uid), "versements/v1"), { cents: 1 }));
    await refuse(deleteDoc(doc(en(env, uid), "versements/v1")));
  }
});

test("la copie publique d'une carte se lit par son code et ne se liste pas", async () => {
  await accepte(getDoc(doc(en(env, null), "cartes/code1")));
  await refuse(getDocs(collection(en(env, null), "cartes")));
  await refuse(getDocs(collection(en(env, "admin"), "cartes")));
  await refuse(setDoc(doc(en(env, null), "cartes/code2"), { numero: "A-000002", active: true }));
});

test("une collection inconnue est fermée, même au super admin", async () => {
  await refuse(getDoc(doc(en(env, "admin"), "autre/x")));
  expect(true).toBe(true);
});

test("les fiches : le secrétaire écrit, le comptable et la direction lisent", async () => {
  for (const uid of ["comptable", "lecteur", "directeur", "sg"]) await refuse(updateDoc(doc(en(env, uid), "membres/m1"), { telephone: "0" }));
  for (const uid of ["secretaire", "ca", "admin"]) await accepte(updateDoc(doc(en(env, uid), "membres/m1"), { telephone: "0" }));
  await refuse(deleteDoc(doc(en(env, "admin"), "membres/m1")));
});
