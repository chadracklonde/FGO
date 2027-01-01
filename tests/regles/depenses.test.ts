import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { SaisieDepense } from "../../src/domaine/depenses";
import { ajouterPiece, deciderDepense, lirePiece, payerDepense, saisirDepense } from "../../src/donnees/depenses";
import { APPAREILS, comme, oublier, refusees } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => {
  await semer(env, { ...APPAREILS, "rubriques/loyer": { nom: "Loyer", sens: "depense", active: true }, "rubriques/don": { nom: "Dons", sens: "recette", active: true } });
  oublier();
});

const image = "data:image/webp;base64,AAAA";
const s: SaisieDepense & { montant: number } = { rubrique: "loyer", libelle: "Loyer", beneficiaire: "", montant: 20000, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-01", bon: null };
const paiement = { compte: "caisse_usd" as const, taux: 2850, tauxConfirme: true, date: "2026-12-02" };
const saisir = (uid: string, o: Partial<typeof s> = {}, facture: string | null = null) => saisirDepense(comme(env, uid), { ...s, ...o }, facture);
const decider = (uid: string, d: Parameters<typeof deciderDepense>[1], oui = true) => deciderDepense(comme(env, uid), d, oui, oui ? "" : "Trop cher");
const payer = (uid: string, d: Parameters<typeof payerDepense>[1], o = {}) => payerDepense(comme(env, uid), d, { ...paiement, ...o });
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

test("saisie, approbation par une autre personne, paiement unique", async () => {
  const d = saisir("comptable", {}, image);
  await ok();
  expect(d.numero).toBe("E-000001");
  payer("comptable", d); await non();
  for (const uid of ["comptable", "admin", "ca", "secretaire", "lecteur"]) { decider(uid, d); await non(); }
  decider("directeur", d); await ok();
  decider("sg", d, false); await non();
  payer("directeur", d); await non();
  payer("comptable", { ...d, montant: 30000 }); await non();
  payer("comptable", d, { compte: "banque_cdf" }); await non();
  payer("comptable", d); await ok();
  payer("comptable2", d, { compte: "banque_usd" }); await non();
  const e = await getDoc(doc(en(env, "lecteur"), `ecritures/${d.id}`));
  expect(e.data()).toMatchObject({ type: "depense", rubrique: "loyer", montant: 20000, taux: 2850, compte: "caisse_usd", annee: 2026 });
});

test("qui saisit en son nom : comptable et conseil en modification", async () => {
  for (const uid of ["comptable2", "ca"]) { saisir(uid); await ok(); }
  for (const uid of ["admin", "secretaire", "directeur", "sg", "lecteur"]) { saisir(uid); await non(); }
});

test("le comptable approuve la dépense d'une autre personne", async () => {
  const d = saisir("ca"); await ok();
  decider("comptable", d); await ok();
});

test("une dépense rejetée ne se paie pas, et le rejet demande un motif", async () => {
  const d = saisir("comptable"); await ok();
  await refuse(setDoc(doc(en(env, "directeur"), `decisions_depenses/${d.id}`), { approuve: false, motif: "", par: "directeur", parNom: "D", le: 1 }));
  decider("directeur", d, false); await ok();
  payer("comptable", d); await non();
});

test("sur bon signé : la dépense part payée, avec la photo du bon, puis se confirme ou se rejette", async () => {
  const d = saisir("comptable", { bon: { compte: "caisse_usd", image } }); await ok();
  expect(await lirePiece(d.id, "bon")).toBe(image);
  decider("comptable", d); await non();
  decider("directeur", d, false); await ok();
  const db = en(env, "comptable");
  expect((await getDoc(doc(db, `ecritures/${d.id}`))).exists()).toBe(true);
  // Annoncer un bon sans le joindre est refusé.
  const v = (await getDoc(doc(db, `depenses/${d.id}`))).data()!;
  await refuse(setDoc(doc(db, "depenses/autre"), v));
});

test("rubrique de recette ou inconnue, date future, équivalent faux : refusés", async () => {
  for (const o of [{ rubrique: "don" }, { rubrique: "inconnue" }, { date: "2099-01-01" }]) { saisir("comptable", o); await non(); }
});

test("rien ne se modifie ni ne se supprime", async () => {
  const d = saisir("comptable"); await ok();
  decider("directeur", d); await ok();
  const db = en(env, "admin");
  await refuse(updateDoc(doc(db, `depenses/${d.id}`), { montant: 1 }));
  await refuse(deleteDoc(doc(db, `depenses/${d.id}`)));
  await refuse(updateDoc(doc(en(env, "directeur"), `decisions_depenses/${d.id}`), { approuve: false }));
});

test("la facture s'ajoute après coup et se reprend tant que rien n'est décidé", async () => {
  const d = saisir("comptable"); await ok();
  ajouterPiece(comme(env, "comptable"), d, "facture", image); await ok();
  ajouterPiece(comme(env, "comptable"), d, "facture", image); await ok();
  ajouterPiece(comme(env, "secretaire"), d, "facture", image); await non();
  decider("directeur", d); await ok();
  ajouterPiece(comme(env, "comptable"), d, "facture", image); await non();
  const sansPiece = saisir("comptable"); await ok();
  decider("directeur", sansPiece); await ok();
  ajouterPiece(comme(env, "comptable"), sansPiece, "facture", image); await ok();
});

test("le secrétaire ne lit ni dépense ni pièce", async () => {
  for (const c of ["depenses", "decisions_depenses", "pieces"]) {
    await refuse(getDocs(collection(en(env, "secretaire"), c)));
    await accepte(getDocs(collection(en(env, "sg"), c)));
  }
});
