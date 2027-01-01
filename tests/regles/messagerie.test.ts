import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { Conversation } from "../../src/domaine/messagerie";
import { marquerAvisLus } from "../../src/donnees/taches";
import { definirMotif } from "../../src/donnees/assistance";
import { actualiserAnnuaire, creerGroupe, creerSujet, envoyerMessage, marquerLu, modifierGroupe, ouvrirDuo, repondre } from "../../src/donnees/messagerie";
import { APPAREILS, comme, oublier, refusees } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, APPAREILS); oublier(); });
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

const duo = (uid: string, autre: string) => ouvrirDuo(comme(env, uid), autre);
const ecrire = (uid: string, c: Conversation, texte = "Bonjour") => envoyerMessage(comme(env, uid), c, texte);
const messages = (uid: string | null, c: Conversation) => getDocs(collection(en(env, uid), `conversations/${c.id}/messages`));

test("les deux personnes ouvrent la même conversation sans se gêner", async () => {
  ecrire("sg", duo("sg", "directeur")); await ok();
  ecrire("directeur", duo("directeur", "sg")); await ok();
  const c = duo("sg", "directeur");
  expect((await messages("sg", c)).size).toBe(2);
  const miennes = (uid: string, de = uid) => getDocs(query(collection(en(env, uid), "conversations"), where("membres", "array-contains", de)));
  expect((await miennes("directeur")).size).toBe(1);
  expect((await miennes("comptable")).size).toBe(0);
  await refuse(miennes("comptable", "sg"));
});

test("une personne extérieure ne lit ni n'écrit, même super admin", async () => {
  const c = duo("sg", "directeur");
  ecrire("sg", c); await ok();
  for (const uid of ["admin", "comptable", "inactif", null]) {
    await refuse(messages(uid, c));
    await refuse(getDoc(doc(en(env, uid), `conversations/${c.id}`)));
  }
  ecrire("admin", c); await non();
  await refuse(getDocs(collection(en(env, "admin"), "conversations")));
  await refuse(updateDoc(doc(en(env, "admin"), `conversations/${c.id}`), { membres: ["admin", "sg"] }));
});

test("un message ne se modifie pas et porte son véritable auteur", async () => {
  const c = duo("sg", "directeur");
  const id = ecrire("sg", c); await ok();
  const m = doc(en(env, "sg"), `conversations/${c.id}/messages/${id}`);
  await refuse(updateDoc(m, { texte: "Autre" }));
  await refuse(deleteDoc(m));
  await refuse(setDoc(doc(en(env, "sg"), `conversations/${c.id}/messages/faux`), { texte: "x", par: "directeur", le: serverTimestamp() }));
  ecrire("sg", c, " "); await non();
  ecrire("sg", c, "x".repeat(4001)); await non();
});

test("un groupe se modifie par la personne qui l'a créé", async () => {
  const id = creerGroupe(comme(env, "sg"), "Bureau", ["directeur", "comptable"]); await ok();
  const c: Conversation = { id, type: "groupe", titre: "Bureau", membres: ["sg", "directeur", "comptable"], dernierLe: 0, dernierPar: "" };
  ecrire("comptable", c); await ok();
  modifierGroupe(comme(env, "comptable"), c, "Autre", ["sg"]); await non();
  modifierGroupe(comme(env, "sg"), c, "Bureau", ["directeur"]); await ok();
  ecrire("comptable", c); await non();
  await refuse(messages("comptable", c));
  creerGroupe(comme(env, "sg"), "Seul", []); await non();
});

test("le forum est ouvert à toute personne active ; rien ne s'y modifie", async () => {
  const id = creerSujet(comme(env, "secretaire"), "Réunion", "Date à fixer"); await ok();
  const r = repondre(comme(env, "lecteur"), { id, titre: "Réunion" }, "Mardi"); await ok();
  await accepte(getDocs(collection(en(env, "ca"), `sujets/${id}/reponses`)));
  await refuse(getDocs(collection(en(env, "inactif"), "sujets")));
  await refuse(getDocs(collection(en(env, null), "sujets")));
  await refuse(updateDoc(doc(en(env, "secretaire"), `sujets/${id}`), { texte: "Autre" }));
  await refuse(deleteDoc(doc(en(env, "lecteur"), `sujets/${id}/reponses/${r}`)));
  repondre(comme(env, "lecteur"), { id: "absent", titre: "x" }, "Mardi"); await non();
});

test("les lectures sont privées", async () => {
  comme(env, "sg");
  await marquerLu("sg", "sg_directeur");
  expect(Object.keys((await getDoc(doc(en(env, "sg"), "lectures/sg"))).data()!.vus)).toEqual(["sg_directeur"]);
  await refuse(getDoc(doc(en(env, "admin"), "lectures/sg")));
  await refuse(setDoc(doc(en(env, "admin"), "lectures/sg"), { vus: {} }));
  // Les avis lus se rangent au même endroit, sans effacer les messages lus ; les plus vieux s'en vont.
  await marquerAvisLus("sg", ["a1"], {});
  await marquerAvisLus("sg", ["a2"], { a1: 1 });
  const d = (await getDoc(doc(en(env, "sg"), "lectures/sg"))).data()!;
  expect([Object.keys(d.vus), Object.keys(d.avis)]).toEqual([["sg_directeur"], ["a2"]]);
  await refuse(setDoc(doc(en(env, "sg"), "lectures/sg"), { autre: 1 }));
});

test("l'annuaire se met à jour sans que le super administrateur écrive un motif, même avec beaucoup de comptes", async () => {
  const noms = Array.from({ length: 24 }, (_, i) => `n${i}`);
  await env.withSecurityRulesDisabled(async (c) => {
    for (const nom of noms) await setDoc(doc(c.firestore(), `utilisateurs/${nom}`), { nom, email: `${nom}@exemple.org`, role: "secretaire", actif: true, remplacantJusquau: null });
  });
  comme(env, "admin");
  definirMotif("admin", "");
  await accepte(actualiserAnnuaire("admin", noms.map((nom) => ({ uid: nom, nom, email: `${nom}@exemple.org`, role: "secretaire" as const, actif: true }))));
  expect((await getDocs(collection(en(env, "sg"), "annuaire"))).size).toBe(24);
  const lignes = (await getDocs(query(collection(en(env, "admin"), "journal"), where("objet", "==", "annuaire")))).docs.map((d) => d.data());
  expect(new Set(lignes.map((l) => l.motif))).toEqual(new Set(["Mise à jour automatique"]));
});

test("l'annuaire suit les comptes et se lit par toute personne active", async () => {
  const p = { uid: "sg", nom: "sg", email: "sg@exemple.org", role: "secretaire_general" as const, actif: true };
  comme(env, "admin");
  await accepte(actualiserAnnuaire("admin", [p]));
  await refuse(actualiserAnnuaire("admin", [{ ...p, email: "autre@exemple.org" }]));
  await refuse(actualiserAnnuaire("admin", [{ ...p, uid: "inactif", nom: "inactif", email: "inactif@exemple.org", role: "superadmin" }]));
  comme(env, "sg");
  await refuse(actualiserAnnuaire("sg", [p]));
  await accepte(getDocs(collection(en(env, "lecteur"), "annuaire")));
  await refuse(getDocs(collection(en(env, "inactif"), "annuaire")));
});
