import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { accepte, en, ouvrir, refuse, semer, lotTrace } from "./outils";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "appareils/A": { uid: "comptable", creeLe: 1 },
  "compteurs/series": { derniere: "A" },
  "parametres/association": { nom: "Essai" },
}));

const numero = (o = {}) => ({ type: "recu", numero: "A-000001", serie: "A", pour: "v1", ...o });

test("un numéro ne se crée qu'une fois", async () => {
  const db = en(env, "comptable");
  await accepte(setDoc(doc(db, "numeros/recu_A-000001"), numero()));
  await refuse(setDoc(doc(db, "numeros/recu_A-000001"), numero({ pour: "v2" })));
  await refuse(deleteDoc(doc(db, "numeros/recu_A-000001")));
  await accepte(setDoc(doc(db, "numeros/membre_A-000001"), numero({ type: "membre" })));
});

test("on ne numérote que dans la série de son appareil", async () => {
  await refuse(setDoc(doc(en(env, "comptable2"), "numeros/recu_A-000002"), numero({ numero: "A-000002" })));
  await refuse(setDoc(doc(en(env, "comptable"), "numeros/recu_B-000001"), numero({ numero: "B-000001", serie: "B" })));
  await refuse(setDoc(doc(en(env, "comptable"), "numeros/recu_B-000001"), numero({ numero: "B-000001" })));
  await refuse(setDoc(doc(en(env, "comptable"), "numeros/recu_A-000003"), numero()));
});

test("un nouvel appareil reçoit la série suivante", async () => {
  const db = en(env, "comptable2");
  const lot = (serie: string, uid = "comptable2") => {
    const b = writeBatch(db);
    b.set(doc(db, "appareils", serie), { uid, creeLe: serverTimestamp() });
    b.set(doc(db, "compteurs/series"), { derniere: serie });
    return b.commit();
  };
  await refuse(lot("A"));
  await refuse(lot("B", "admin"));
  await refuse(setDoc(doc(db, "appareils/B"), { uid: "comptable2", creeLe: serverTimestamp() }));
  await refuse(setDoc(doc(db, "compteurs/series"), { derniere: "B" }));
  await accepte(lot("B"));
});

test("les paramètres et les catégories s'écrivent par les administrateurs ; le super administrateur dit pourquoi", async () => {
  const categorie = { nom: "Membre simple", active: true, tarifs: [{ depuis: "2000-01", adhesionCents: 100, cotisationCents: 100 }] };
  const db = en(env, "technique"), secours = en(env, "admin");
  await accepte(setDoc(doc(db, "categories/simple"), categorie));
  await refuse(updateDoc(doc(secours, "categories/simple"), { nom: "Autre nom" }));
  await accepte(lotTrace(secours).update(doc(secours, "categories/simple"), { nom: "Autre nom" }).commit());
  await refuse(deleteDoc(doc(db, "categories/simple")));
  await refuse(setDoc(doc(db, "categories/vide"), { ...categorie, tarifs: [] }));
  await accepte(updateDoc(doc(db, "parametres/association"), { adresse: "x" }));
  for (const uid of ["ca", "comptable", "secretaire", "directeur", "president"]) {
    await refuse(updateDoc(doc(en(env, uid), "parametres/association"), { adresse: "y" }));
    await refuse(updateDoc(doc(en(env, uid), "categories/simple"), { active: false }));
    await accepte(getDoc(doc(en(env, uid), "parametres/association")));
  }
});

test("le journal s'ajoute au nom de son auteur et ne se réécrit pas", async () => {
  const db = en(env, "comptable");
  const ligne = { auteur: "comptable", action: "versement", objet: "versements/v1", date: serverTimestamp() };
  await accepte(getDoc(doc(db, "journal/j1")));
  await accepte(setDoc(doc(db, "journal/j1"), ligne));
  await accepte(setDoc(doc(db, "journal/j3"), { ...ligne, detail: "Versement A-000001" }));
  await refuse(setDoc(doc(db, "journal/j4"), { ...ligne, detail: "x".repeat(301) }));
  await refuse(setDoc(doc(db, "journal/j2"), { ...ligne, auteur: "admin" }));
  await refuse(updateDoc(doc(db, "journal/j1"), { action: "x" }));
  await refuse(deleteDoc(doc(en(env, "admin"), "journal/j1")));
  await accepte(getDoc(doc(db, "journal/j1")));
  await refuse(getDoc(doc(en(env, "secretaire"), "journal/j1")));
});
