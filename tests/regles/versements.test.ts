import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { accepte, en, ficheTest, lotDeVersement, ouvrir, refuse, semer } from "./outils";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "membres/m1": ficheTest(),
  ...Object.fromEntries(["comptable", "secretaire", "remplacant", "expire", "admin", "ca", "directeur"].map((uid, i) => [`appareils/${"ABCDEFG"[i]}`, { uid, creeLe: 1 }])),
}));
const lot = (uid: string, serie: string, o = {}) => lotDeVersement(en(env, uid), uid, { serie, ...o }).commit();

test("le comptable enregistre ensemble le versement, la recette, le numéro et le reçu public", async () => {
  for (const sans of ["ecritures", "numeros", "recus_publics", "versements"]) await refuse(lot("comptable", "A", { sans: [sans] }));
  await accepte(lot("comptable", "A"));
});

test("qui encaisse en son nom : comptable, conseil en écriture, remplaçant en cours ; pas le secrétaire, le directeur ni le super admin", async () => {
  await refuse(lot("secretaire", "B", { id: "v2", code: "b".repeat(32) }));
  await refuse(lot("directeur", "G", { id: "v3", code: "c".repeat(32) }));
  await accepte(lot("remplacant", "C", { id: "v4", code: "d".repeat(32) }));
  await refuse(lot("admin", "E", { id: "v5", code: "e".repeat(32) }));
  await accepte(lot("ca", "F", { id: "v6", code: "f".repeat(32) }));
});

test("un remplaçant expiré est refusé, jugé sur la date du versement", async () => {
  await refuse(lot("expire", "D", { versement: { date: "2026-08-01" } }));
  await accepte(lot("expire", "D", { versement: { date: "2026-07-31" } }));
});

test("une date future ou impossible est refusée", async () => {
  await refuse(lot("comptable", "A", { versement: { date: "2099-01-01" } }));
  await refuse(lot("comptable", "A", { versement: { date: "hier" } }));
});

test("montants incohérents refusés", async () => {
  await refuse(lot("comptable", "A", { versement: { cents: 900 } }));
  await refuse(lot("comptable", "A", { versement: { montant: -800, cents: -800 } }));
  await refuse(lot("comptable", "A", { versement: { taux: 0 } }));
  await refuse(lot("comptable", "A", { versement: { toleranceCents: 50 } }));
  await refuse(lot("comptable", "A", { versement: { encaissePar: "admin" } }));
  await refuse(lot("comptable", "A", { ecriture: { montant: 100 } }));
  await refuse(lot("comptable", "A", { recuPublic: { montant: 100 } }));
  await refuse(lot("comptable", "A", { versement: { membreId: "inconnu" } }));
  await accepte(lot("comptable", "A", { versement: { devise: "CDF", montant: 22400, cents: 800, toleranceCents: 17 } }));
});

test("la recette suit le versement : compte, année, reçu, et aucun champ en plus", async () => {
  await refuse(lot("comptable", "A", { ecriture: { compte: "banque_usd" } }));
  await refuse(lot("comptable", "A", { ecriture: { annee: 2020 } }));
  await refuse(lot("comptable", "A", { ecriture: { recuId: "autre" } }));
  await refuse(lot("comptable", "A", { ecriture: { annulee: true } }));
  await accepte(lot("comptable", "A", { versement: { caisse: "mobile", devise: "CDF", montant: 22400, cents: 800, toleranceCents: 17 } }));
});

test("le surplus d'une adhésion part dans le même reçu", async () => {
  const adh = { versement: { type: "adhesion", montant: 200, cents: 200 }, surplus: { montant: 600, cents: 600 } };
  await refuse(lot("comptable", "A", { ...adh, surplus: { montant: 600, cents: 600, type: "adhesion" } }));
  await accepte(lot("comptable", "A", adh));
});

test("rien ne s'ajoute après coup à un reçu émis", async () => {
  await accepte(lot("comptable", "A"));
  const db = en(env, "comptable");
  const v = (await getDoc(doc(db, "versements/v1"))).data()!;
  const b = writeBatch(db);
  b.set(doc(db, "versements/v1_cotisation"), { ...v, creeLe: serverTimestamp() });
  b.set(doc(db, "ecritures/v1_cotisation"), { ...(await getDoc(doc(db, "ecritures/v1"))).data(), versementId: "v1_cotisation" });
  await refuse(b.commit());
});

test("lecture des recettes : les finances pour qui y a droit, les siennes pour un remplaçant", async () => {
  await accepte(lot("remplacant", "C"));
  for (const uid of ["admin", "ca", "lecteur", "comptable", "directeur", "sg"]) await accepte(getDocs(collection(en(env, uid), "ecritures")));
  await refuse(getDocs(collection(en(env, "secretaire"), "ecritures")));
  await refuse(getDocs(collection(en(env, "remplacant"), "ecritures")));
  await accepte(getDocs(query(collection(en(env, "remplacant"), "ecritures"), where("saisiPar", "==", "remplacant"))));
});

test("le reçu public se lit par son code et ne se liste pas", async () => {
  await accepte(lot("comptable", "A"));
  await accepte(getDoc(doc(en(env, null), "recus_publics", "a".repeat(32))));
  await refuse(getDocs(collection(en(env, null), "recus_publics")));
});

const demander = (uid: string, o = {}) =>
  setDoc(doc(en(env, uid), "annulations/v1"), { motif: "Erreur de taux", demandeePar: uid, demandeeParNom: "Démo", le: serverTimestamp(), rang: 1, ...o });
function approuver(uid: string, o = {}, annule = true) {
  const db = en(env, uid);
  const b = writeBatch(db);
  b.set(doc(db, "approbations/v1"), { par: uid, le: serverTimestamp(), absenceDirecteur: false, rang: 1, ...o });
  if (annule) b.update(doc(db, "recus_publics", "a".repeat(32)), { annule: true });
  return b.commit();
}

test("annulation : demandée avec un motif, approuvée par le directeur", async () => {
  await accepte(lot("comptable", "A"));
  await refuse(approuver("directeur"));
  await refuse(demander("comptable", { motif: "" }));
  await refuse(demander("secretaire"));
  await refuse(demander("remplacant"));
  await accepte(demander("comptable"));
  await refuse(updateDoc(doc(en(env, "comptable"), "recus_publics", "a".repeat(32)), { annule: true }));
  for (const uid of ["comptable", "comptable2", "admin", "ca", "secretaire"]) await refuse(approuver(uid));
  await refuse(approuver("directeur", {}, false));
  await accepte(approuver("directeur"));
});

test("le secrétaire général approuve en déclarant l'absence du directeur", async () => {
  await accepte(lot("comptable", "A"));
  await accepte(demander("comptable"));
  await refuse(approuver("sg"));
  await accepte(approuver("sg", { absenceDirecteur: true }));
});

test("l'auteur d'une demande ne l'approuve jamais", async () => {
  await accepte(lot("comptable", "A"));
  await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore() as never, "annulations/v1"), { motif: "Erreur", demandeePar: "directeur", rang: 1 }); });
  await refuse(approuver("directeur"));
});

const refuser = (uid: string, o = {}) =>
  setDoc(doc(en(env, uid), "refus_annulations/v1"), { par: uid, le: serverTimestamp(), absenceDirecteur: false, rang: 1, ...o });

test("une demande refusée laisse le reçu valable, et peut être refaite", async () => {
  await accepte(lot("comptable", "A"));
  await refuse(refuser("directeur"));
  await accepte(demander("comptable"));
  await refuse(demander("comptable", { rang: 2 }));
  for (const uid of ["comptable", "admin", "ca", "secretaire", "sg"]) await refuse(refuser(uid));
  await refuse(refuser("directeur", { rang: 2 }));
  await accepte(refuser("directeur"));
  await refuse(approuver("directeur"));
  await refuse(demander("comptable"));
  await accepte(demander("comptable", { rang: 2, motif: "Mauvais membre" }));
  await refuse(approuver("directeur"));
  await accepte(refuser("sg", { rang: 2, absenceDirecteur: true }));
  await accepte(demander("comptable", { rang: 3 }));
  await accepte(approuver("directeur", { rang: 3 }));
  await refuse(refuser("directeur", { rang: 3 }));
  await refuse(demander("comptable", { rang: 4 }));
});

test("l'auteur d'une demande ne la refuse pas", async () => {
  await accepte(lot("comptable", "A"));
  await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore() as never, "annulations/v1"), { motif: "Erreur", demandeePar: "directeur", rang: 1 }); });
  await refuse(refuser("directeur"));
});
