import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { accepte, en, ficheTest, ouvrir, refuse, semer } from "./outils";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "parametres/association": { nom: "Essai", miseEnService: "2026-12-01" },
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

test("le secrétaire enregistre un ancien membre : son adhésion déjà payée, et rien d'autre", async () => {
  const ancien = { ancien: true, adhesionCents: 300, dateAdhesion: "2024-05-02", reprises: [{ type: "adhesion", cents: 300, date: "2024-05-02" }] };
  await refuse(creer("comptable", "B", ancien));
  await refuse(creer("secretaire", "A", { ...ancien, ancien: false }));
  await refuse(creer("secretaire", "A", { ...ancien, adhesionCents: 500 }));
  await refuse(creer("secretaire", "A", { ...ancien, reprises: [{ type: "adhesion", cents: 300, date: "2024-06-01" }] }));
  await refuse(creer("secretaire", "A", { ...ancien, reprises: [{ type: "cotisation", cents: 300, date: "2024-05-02" }] }));
  await refuse(creer("secretaire", "A", { ...ancien, reprises: [...ancien.reprises, { type: "cotisation", cents: 6000, date: "2024-06-01" }] }));
  await refuse(creer("secretaire", "A", { ...ancien, reprises: [] }));
  await refuse(creer("secretaire", "A", { ...ancien, dateAdhesion: "2099-01-01", reprises: [{ type: "adhesion", cents: 300, date: "2099-01-01" }] }));
  await accepte(creer("secretaire", "A", ancien));
});

test("le secrétaire ne touche plus à l'adhésion ni aux reprises une fois la fiche créée", async () => {
  await accepte(creer("secretaire", "A", { ancien: true, adhesionCents: 0, dateAdhesion: "2024-05-02", reprises: [] }));
  const db = en(env, "secretaire");
  await refuse(updateDoc(doc(db, "membres/n1"), { reprises: [{ type: "cotisation", cents: 6000, date: "2024-06-01" }] }));
  await refuse(updateDoc(doc(db, "membres/n1"), { adhesionCents: 1 }));
  await refuse(updateDoc(doc(db, "membres/n1"), { ancien: false }));
  await refuse(updateDoc(doc(db, "membres/m1"), { ancien: true }));
});

test("le super admin et le conseil notent aussi les cotisations reçues avant la mise en service", async () => {
  const reprise = { ancien: true, dateAdhesion: "2026-07-03", reprises: [{ type: "adhesion", cents: 500, date: "2026-07-03" }, { type: "cotisation", cents: 1000, date: "2026-09-01" }] };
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

test("un ancien membre a adhéré avant la mise en service, quel que soit le rôle", async () => {
  const ancien = (dateAdhesion: string | null) => ({ ancien: true, adhesionCents: 0, dateAdhesion, reprises: [] });
  for (const [uid, serie] of [["secretaire", "A"], ["admin", "C"]] as const) {
    await refuse(creer(uid, serie, ancien("2026-12-01")));
    await refuse(creer(uid, serie, ancien(null)));
  }
  await refuse(creer("admin", "C", { ancien: false, dateAdhesion: "2026-07-03", reprises: [{ type: "cotisation", cents: 1000, date: "2026-09-01" }] }));
  await accepte(creer("secretaire", "A", ancien("2026-11-30")));
  const fiche = doc(en(env, "secretaire"), "membres/n1");
  await refuse(updateDoc(fiche, { dateAdhesion: "2026-12-01" }));
  await accepte(updateDoc(fiche, { dateAdhesion: "2026-10-01" }));
  await accepte(updateDoc(fiche, { telephone: "000" }));
  await refuse(updateDoc(doc(en(env, "admin"), "membres/m1"), { ancien: true, dateAdhesion: "2026-12-01" }));
});

test("sans date de mise en service valable, aucun ancien membre ; un nouveau membre passe", async () => {
  const ancien = { ancien: true, adhesionCents: 0, dateAdhesion: "2024-05-02", reprises: [] };
  for (const miseEnService of [undefined, "", "31/12/2026"]) {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as never, "parametres/association"), miseEnService === undefined ? { nom: "Essai" } : { nom: "Essai", miseEnService }));
    await refuse(creer("secretaire", "A", ancien));
    await refuse(creer("admin", "C", ancien));
  }
  await accepte(creer("secretaire", "A"));
});

test("seul le super admin règle la mise en service, au bon format", async () => {
  const regler = (uid: string, miseEnService: unknown) => updateDoc(doc(en(env, uid), "parametres/association"), { miseEnService });
  for (const uid of ["ca", "secretaire", "directeur", "comptable"]) await refuse(regler(uid, "2027-01-01"));
  await refuse(regler("admin", "01/01/2027"));
  await accepte(regler("admin", "2027-01-01"));
  await accepte(regler("admin", ""));
});

test("une fiche modifiée reste complète, et son type ne change pas", async () => {
  const db = en(env, "secretaire");
  // Une fiche sans catégorie arrêterait le calcul des cotisations pour tout le monde.
  await refuse(updateDoc(doc(db, "membres/m1"), { categories: [] }));
  await refuse(updateDoc(doc(db, "membres/m1"), { nom: "" }));
  await refuse(updateDoc(doc(db, "membres/m1"), { situations: null }));
  await refuse(updateDoc(doc(en(env, "directeur"), "membres/m1"), { sansCotisation: "jamais" }));
  // Le type décide de la protection d'un mineur sur la page publique.
  await refuse(updateDoc(doc(db, "membres/m1"), { type: "groupe" }));
  await refuse(updateDoc(doc(en(env, "admin"), "membres/m1"), { type: "groupe" }));
  await accepte(updateDoc(doc(db, "membres/m1"), { nom: "CORRIGÉ", categories: [{ categorieId: "physique", depuis: "2027-01" }, { categorieId: "honneur", depuis: "2027-06" }] }));
});
