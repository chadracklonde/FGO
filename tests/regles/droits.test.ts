import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { accepte, en, ficheTest, lotTrace, ouvrir, refuse, semer } from "./outils";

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

test("les administrateurs créent les comptes et attribue les rôles", async () => {
  const compte = { nom: "Nouveau", email: "nouveau@exemple.org", role: "comptable", actif: true, remplacantJusquau: null };
  const db = en(env, "admin");
  await refuse(setDoc(doc(db, "utilisateurs/n1"), compte));
  await accepte(lotTrace(db).set(doc(db, "utilisateurs/n1"), compte).commit());
  await accepte(setDoc(doc(en(env, "technique"), "utilisateurs/n4"), compte));
  for (const role of ["roi", "ca_ecriture"]) await refuse(setDoc(doc(en(env, "technique"), "utilisateurs/n2"), { ...compte, role }));
  for (const uid of ["ca", "president", "directeur", "comptable", "secretaire"]) {
    await refuse(setDoc(doc(en(env, uid), "utilisateurs/n3"), compte));
    await refuse(updateDoc(doc(en(env, uid), "utilisateurs", uid), { role: "superadmin" }));
  }
});

test("le super admin ne se retire pas son propre accès", async () => {
  const db = en(env, "admin");
  const changer = (champs: object) => lotTrace(db).update(doc(db, "utilisateurs/admin"), champs).commit();
  await refuse(changer({ actif: false }));
  await refuse(changer({ role: "secretaire" }));
  await accepte(changer({ nom: "Autre nom" }));
});

test("l'administrateur technique ne touche ni à son compte, ni à un compte de secours, et n'en crée pas", async () => {
  const db = en(env, "technique");
  for (const champs of [{ role: "superadmin" }, { role: "comptable" }, { nom: "Autre" }]) await refuse(updateDoc(doc(db, "utilisateurs/technique"), champs));
  await refuse(updateDoc(doc(db, "utilisateurs/admin"), { actif: false }));
  await refuse(updateDoc(doc(db, "utilisateurs/comptable"), { role: "superadmin" }));
  await refuse(setDoc(doc(db, "utilisateurs/n5"), { nom: "N", email: "n@exemple.org", role: "superadmin", actif: true, remplacantJusquau: null }));
  await accepte(updateDoc(doc(db, "utilisateurs/comptable"), { role: "tresorier" }));
});

test("un compte à l'ancien rôle « modification » garde la lecture, et se modifie sans casser", async () => {
  await accepte(getDocs(collection(en(env, "ca"), "ecritures")));
  const db = en(env, "technique");
  await accepte(updateDoc(doc(db, "utilisateurs/ca"), { nom: "Autre nom" }));
  await accepte(updateDoc(doc(db, "utilisateurs/ca"), { role: "ca_lecture" }));
  await refuse(updateDoc(doc(db, "utilisateurs/ca"), { role: "ca_ecriture" }));
});

test("le Président voit la liste des comptes, compte de secours compris", async () => {
  const r = await getDocs(collection(en(env, "president"), "utilisateurs"));
  expect(r.docs.map((d) => d.id)).toEqual(expect.arrayContaining(["admin", "technique"]));
  for (const uid of ["directeur", "tresorier", "lecteur"]) await refuse(getDocs(collection(en(env, uid), "utilisateurs")));
});

test("chacun lit son compte, pas celui des autres", async () => {
  await accepte(getDoc(doc(en(env, "comptable"), "utilisateurs/comptable")));
  await refuse(getDoc(doc(en(env, "comptable"), "utilisateurs/directeur")));
  await accepte(getDocs(collection(en(env, "admin"), "utilisateurs")));
});

test("les rôles de gestion lisent les membres et les versements", async () => {
  for (const uid of ["admin", "ca", "lecteur", "secretaire", "comptable", "directeur", "sg", "remplacant"]) {
    await accepte(getDocs(collection(en(env, uid), "membres")));
    await accepte(getDocs(collection(en(env, uid), "versements")));
  }
  for (const uid of ["projets", "genre"]) for (const c of ["membres", "photos", "versements", "annulations", "carnets", "cartes_membres"]) await refuse(getDocs(collection(en(env, uid), c)));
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
  for (const uid of ["president", "technique", "secretaire"]) await refuse(getDocs(collection(en(env, uid), "cartes")));
  await refuse(setDoc(doc(en(env, null), "cartes/code2"), { numero: "A-000002", active: true }));
});

test("une collection inconnue est fermée, même au super admin", async () => {
  await refuse(getDoc(doc(en(env, "admin"), "autre/x")));
  expect(true).toBe(true);
});

test("les fiches : le secrétaire écrit, le comptable et la direction lisent", async () => {
  for (const uid of ["comptable", "lecteur", "directeur", "sg", "ca", "president", "technique", "admin"]) await refuse(updateDoc(doc(en(env, uid), "membres/m1"), { telephone: "0" }));
  await accepte(updateDoc(doc(en(env, "secretaire"), "membres/m1"), { telephone: "0" }));
  // Le super administrateur laisse un motif au journal.
  const db = en(env, "admin");
  await accepte(lotTrace(db).update(doc(db, "membres/m1"), { telephone: "1" }).commit());
  await refuse(deleteDoc(doc(en(env, "admin"), "membres/m1")));
});
