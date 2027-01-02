import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { disableNetwork, doc, enableNetwork, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import { accepte, en, ficheTest, ouvrir, refuse, semer, lotTrace } from "./outils";

const mois = moisDe(aujourdhui());
/** Le serveur laisse 15 jours à un changement saisi hors ligne en fin de mois. */
const plancher = moisDe(aujourdhui(new Date(Date.now() - 15 * 86400_000)));

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "parametres/association": { nom: "Essai", miseEnService: "2026-12-01" },
  "appareils/A": { uid: "secretaire", creeLe: 1 },
  "appareils/B": { uid: "comptable", creeLe: 1 },
  "appareils/C": { uid: "admin", creeLe: 1 },
  "membres/m1": ficheTest({ numero: "A-000099", creePar: "admin", categories: [{ categorieId: "physique", depuis: "2026-01" }] }),
  "categories/physique": { nom: "Physique", active: true, tarifs: [] },
  "categories/simple": { nom: "Simple", active: true, tarifs: [] },
}));

function creer(uid: string, serie: string, o: object = {}, sansNumero = false) {
  const db = en(env, uid);
  const numero = `${serie}-000001`;
  const b = uid === "admin" ? lotTrace(db) : writeBatch(db);
  b.set(doc(db, "membres/n1"), ficheTest({ numero, creePar: uid, ...o }));
  if (!sansNumero) b.set(doc(db, `numeros/membre_${numero}`), { type: "membre", numero, serie, pour: "n1" });
  return b.commit();
}

/** Modification par le super administrateur, avec son motif au journal. */
const enSecours = (chemin: string, champs: object) => {
  const db = en(env, "admin");
  return lotTrace(db).update(doc(db, chemin), champs).commit();
};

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

test("le super administrateur note aussi les cotisations reçues avant la mise en service", async () => {
  const reprise = { ancien: true, dateAdhesion: "2026-07-03", reprises: [{ type: "adhesion", cents: 500, date: "2026-07-03" }, { type: "cotisation", cents: 1000, date: "2026-09-01" }] };
  await accepte(creer("admin", "C", reprise));
});

test("le numéro et les montants repris ne se modifient pas par le secrétaire", async () => {
  const db = en(env, "secretaire");
  await accepte(updateDoc(doc(db, "membres/m1"), { telephone: "1", statut: "suspendu", sansCotisation: [{ de: mois, a: null }] }));
  await refuse(updateDoc(doc(db, "membres/m1"), { numero: "A-000100" }));
  await refuse(updateDoc(doc(db, "membres/m1"), { reprises: [{ type: "adhesion", cents: 500, date: "2026-07-03" }] }));
  await refuse(updateDoc(doc(db, "membres/m1"), { adhesionCents: 0 }));
  await refuse(updateDoc(doc(db, "membres/m1"), { statut: "roi" }));
  await accepte(enSecours("membres/m1", { adhesionCents: 100 }));
});

test("le Directeur exécutif seul accorde ou retire une exemption, et ne change rien d'autre", async () => {
  const fiche = (uid: string) => doc(en(env, uid), "membres/m1");
  const exemptions = [{ de: mois, a: ajouterMois(mois, 2) }];
  for (const uid of ["admin", "ca", "secretaire", "comptable", "sg"]) {
    await refuse(updateDoc(fiche(uid), { exemptions }));
    await refuse(updateDoc(fiche(uid), { sansCotisation: exemptions }));
  }
  await refuse(updateDoc(fiche("directeur"), { sansCotisation: exemptions }));
  await refuse(updateDoc(fiche("directeur"), { exemptions, telephone: "2" }));
  await refuse(updateDoc(fiche("directeur"), { exemptions: "toujours" }));
  await refuse(updateDoc(fiche("directeur"), { exemptions: [{ de: ajouterMois(plancher, -1), a: null }] }));
  await refuse(updateDoc(fiche("directeur"), { exemptions: [{ de: ajouterMois(mois, 2), a: mois }] }));
  await refuse(updateDoc(fiche("directeur"), { exemptions: [...exemptions, ...exemptions] }));
  await accepte(updateDoc(fiche("directeur"), { exemptions }));
  for (const uid of ["admin", "secretaire"]) await refuse(updateDoc(fiche(uid), { exemptions: [] }));
  await accepte(updateDoc(fiche("directeur"), { exemptions: [] }));
});

test("une exemption retirée garde les mois déjà exemptés", async () => {
  const ancienne = ajouterMois(mois, -4);
  await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore() as never, "membres/m1"), { exemptions: [{ de: ancienne, a: null }] }));
  const fiche = doc(en(env, "directeur"), "membres/m1");
  await refuse(updateDoc(fiche, { exemptions: [] }));
  await refuse(updateDoc(fiche, { exemptions: [{ de: ancienne, a: ajouterMois(plancher, -2) }] }));
  await refuse(updateDoc(fiche, { exemptions: [{ de: ajouterMois(ancienne, -1), a: ajouterMois(mois, -1) }] }));
  await accepte(updateDoc(fiche, { exemptions: [{ de: ancienne, a: ajouterMois(mois, -1) }] }));
});

test("une nouvelle fiche ne porte pas d'exemption", async () => {
  await refuse(creer("secretaire", "A", { exemptions: [{ de: mois, a: null }] }));
  await accepte(creer("secretaire", "A", { exemptions: [] }));
});

test("les mois sans cotisation suivent le statut, au plus tôt le mois en cours", async () => {
  const fiche = doc(en(env, "secretaire"), "membres/m1");
  const suspendre = (de: string) => updateDoc(fiche, { statut: "suspendu", sansCotisation: [{ de, a: null }] });
  await refuse(updateDoc(fiche, { statut: "suspendu" }));
  await refuse(updateDoc(fiche, { statut: "suspendu", sansCotisation: [{ de: mois, a: mois }] }));
  await refuse(suspendre(ajouterMois(plancher, -1)));
  await accepte(suspendre(plancher));
  await accepte(updateDoc(fiche, { statut: "sorti" }));
  await refuse(updateDoc(fiche, { sansCotisation: [] }));
  await refuse(updateDoc(fiche, { statut: "actif" }));
  await refuse(updateDoc(fiche, { statut: "actif", sansCotisation: [{ de: plancher, a: ajouterMois(plancher, -2) }] }));
  await accepte(updateDoc(fiche, { statut: "actif", sansCotisation: [{ de: plancher, a: mois }] }));
  await refuse(updateDoc(fiche, { statut: "suspendu", sansCotisation: [{ de: ajouterMois(mois, 1), a: null }] }));
  await accepte(updateDoc(fiche, { statut: "suspendu", sansCotisation: [{ de: plancher, a: mois }, { de: ajouterMois(mois, 2), a: null }] }));
  await accepte(updateDoc(fiche, { statut: "actif", sansCotisation: [{ de: plancher, a: mois }] }));
});

test("un changement de catégorie garde les mois passés", async () => {
  const fiche = doc(en(env, "secretaire"), "membres/m1");
  const depart = { categorieId: "physique", depuis: "2026-01" };
  const simple = (depuis: string) => ({ categorieId: "simple", depuis });
  await refuse(updateDoc(fiche, { categories: [simple("2026-01")] }));
  await refuse(updateDoc(fiche, { categories: [simple(mois)] }));
  await refuse(updateDoc(fiche, { categories: [depart, simple(ajouterMois(plancher, -1))] }));
  await refuse(updateDoc(fiche, { categories: [depart, { categorieId: "inconnue", depuis: mois }] }));
  await refuse(updateDoc(fiche, { categories: [depart, { ...simple(mois), cadeau: 1 }] }));
  await refuse(updateDoc(fiche, { categories: [depart, simple(mois), simple(ajouterMois(mois, 1))] }));
  await accepte(updateDoc(fiche, { categories: [depart, simple(mois)] }));
  await accepte(updateDoc(fiche, { categories: [depart, simple(mois), { categorieId: "physique", depuis: ajouterMois(mois, 1) }] }));
  await accepte(updateDoc(fiche, { categories: [depart, simple(ajouterMois(mois, 1))] }));
  await accepte(updateDoc(fiche, { categories: [depart] }));
  await refuse(updateDoc(doc(en(env, "directeur"), "membres/m1"), { categories: [depart, simple(mois)] }));
});

test("date, montant et premier mois dû d'une fiche existante : Directeur exécutif et super administrateur seulement", async () => {
  for (const change of [{ dateAdhesion: "2026-11-02" }, { adhesionCents: 100 }, { premierMoisDu: "2026-12" }]) {
    for (const uid of ["secretaire", "comptable", "ca", "sg", "lecteur"]) await refuse(updateDoc(doc(en(env, uid), "membres/m1"), change));
    await refuse(updateDoc(doc(en(env, "admin"), "membres/m1"), change));
    await accepte(enSecours("membres/m1", change));
    await accepte(updateDoc(doc(en(env, "directeur"), "membres/m1"), change));
  }
  await refuse(enSecours("membres/m1", { dateAdhesion: "2099-01-01" }));
  await refuse(enSecours("membres/m1", { dateAdhesion: null }));
});

test("une mise à jour ordinaire du secrétaire passe, saisie en ligne ou hors ligne", async () => {
  await accepte(creer("secretaire", "A", { ancien: true, adhesionCents: 300, dateAdhesion: "2024-05-02", reprises: [{ type: "adhesion", cents: 300, date: "2024-05-02" }] }));
  const db = en(env, "secretaire");
  const modifier = (id: string, telephone: string) => {
    const b = writeBatch(db);
    b.update(doc(db, "membres", id), { telephone, adresse: "Avenue de l'Exemple 3", situations: ["Commerçant"], dateNaissance: "1990-01-02", statut: "suspendu", sansCotisation: [{ de: mois, a: null }], categories: [{ categorieId: "physique", depuis: id === "m1" ? "2026-01" : "2027-01" }, { categorieId: "simple", depuis: ajouterMois(mois, 1) }] });
    b.set(doc(db, "photos", id), { image: "data:image/webp;base64,AAAA" });
    b.set(doc(db, "journal", `j-${id}`), { auteur: "secretaire", action: "fiche modifiée", objet: `membres/${id}`, date: serverTimestamp(), avant: { telephone: "" } });
    return b.commit();
  };
  await accepte(modifier("m1", "1"));
  await disableNetwork(db);
  const envoi = modifier("n1", "2");
  await enableNetwork(db);
  await accepte(envoi);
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
  await refuse(updateDoc(fiche, { dateAdhesion: "2026-10-01" }));
  await refuse(enSecours("membres/n1", { dateAdhesion: "2026-12-01" }));
  await accepte(updateDoc(doc(en(env, "directeur"), "membres/n1"), { dateAdhesion: "2026-10-01" }));
  await accepte(updateDoc(fiche, { telephone: "000" }));
  await refuse(enSecours("membres/m1", { ancien: true, dateAdhesion: "2026-12-01" }));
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

test("seule l'administration technique règle la mise en service, au bon format", async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as never, "parametres/association"), { nom: "Essai" }));
  const regler = (uid: string, miseEnService: unknown) => updateDoc(doc(en(env, uid), "parametres/association"), { miseEnService });
  for (const uid of ["ca", "secretaire", "directeur", "comptable"]) await refuse(regler(uid, "2027-01-01"));
  await refuse(regler("technique", "01/01/2027"));
  await accepte(regler("technique", "2099-01-01"));
  await accepte(regler("technique", ""));
  // Une date atteinte ne change plus.
  await accepte(regler("technique", "2027-01-01"));
  await refuse(regler("technique", ""));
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
  await refuse(enSecours("membres/m1", { type: "groupe" }));
  await accepte(updateDoc(doc(db, "membres/m1"), { nom: "CORRIGÉ", categories: [{ categorieId: "physique", depuis: "2026-01" }, { categorieId: "simple", depuis: ajouterMois(mois, 5) }] }));
});
