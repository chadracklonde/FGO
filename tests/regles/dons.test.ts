import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { Donateur, SaisieDon } from "../../src/domaine/dons";
import { enregistrerDon, modifierDonateur } from "../../src/donnees/dons";
import { deciderAnnulationFinance, demanderAnnulationFinance, enregistrerRecette } from "../../src/donnees/operations";
import { aider, APPAREILS, comme, oublier } from "./application";
import { lectures, non, ok } from "./commun";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, { ...APPAREILS, "projets/p0": { nom: "Projet d'essai" }, "rubriques/don": { nom: "Dons", sens: "recette", active: true } }); oublier(); });
const { lire, lisent } = lectures(() => env);
const image = "data:image/webp;base64,AAAA";
const date = "2026-12-10";
const base: SaisieDon & { montant: number } = {
  donateur: "nouveau", donateurId: "", nom: "Association d'essai", telephone: "", email: "", adresse: "", nature: "argent", date, projetId: "", montant: 280000, devise: "CDF", taux: 2800, tauxConfirme: true,
  compte: "caisse_cdf", description: "", durable: false, emplacement: "", detenteur: "", etat: "Bon",
};
const nature = { nature: "nature" as const, devise: "USD" as const, montant: 25000, description: "Ordinateur portable" };
const durable = { ...nature, durable: true, emplacement: "Bureau", detenteur: "Secrétariat" };
const donner = (uid: string, o: Partial<SaisieDon> = {}, donateur: Donateur | null = null, piece: string | null = null) => enregistrerDon(comme(env, uid), { ...base, ...o } as typeof base, donateur, piece);

test("le comptable enregistre un don en argent : donateur, reçu public et recette partent ensemble", async () => {
  for (const uid of ["secretaire", "directeur", "president", "tresorier", "sg", "ca", "technique"]) { donner(uid); await non(); }
  const { don } = donner("comptable", { projetId: "p0" }, null, image); await ok();
  expect(don.numero).toBe("E-000001");
  expect(await lire("ecritures")).toMatchObject([{ id: don.id, donId: don.id, rubrique: "don", cents: 10000, compte: "caisse_cdf", libelle: "Don DON-E-000001/2026" }]);
  const [donateur] = await lire<Donateur>("donateurs");
  donner("comptable", { donateur: "enregistre", donateurId: donateur!.id }, donateur); await ok();
  donner("comptable", { donateur: "anonyme" }); await ok();
  expect(await lire("donateurs")).toHaveLength(1);
  // Sans publication, la copie reste courte et ne nomme personne.
  expect((await accepte(getDoc(doc(en(env, null), `recus_publics/${don.codePublic}`)))).data()).toEqual({ numero: "E-000001", date, montant: 280000, devise: "CDF", annule: false, don: "argent" });
  const voient = ["admin", "technique", "comptable", "directeur", "sg", "president", "tresorier"];
  for (const nom of ["dons", "donateurs", "pieces_dons"]) await lisent(nom, voient);
});

test("un don futur, sans projet ou donateur connu, sur un autre compte ou sans description est refusé", async () => {
  const absent = { id: "absent", nom: "X" } as Donateur;
  for (const o of [{ date: "2099-01-01" }, { projetId: "absent" }, { donateur: "enregistre" as const, donateurId: "absent" }, { compte: "caisse_usd" as const }, { ...nature, description: "" }]) { donner("comptable", o, absent); await non(); }
  const { don } = donner("comptable"); await ok();
  const db = en(env, "comptable");
  await refuse(setDoc(doc(db, "ecritures/autre"), { type: "recette", rubrique: "don", donId: "autre", date, annee: 2026, montant: 100, devise: "USD", taux: 2800, cents: 100, compte: "caisse_usd", libelle: "Don", saisiPar: "comptable", creeLe: serverTimestamp() }));
  await refuse(setDoc(doc(db, "recus_publics", "b".repeat(32)), { numero: don.numero, date, montant: 280000, devise: "CDF", annule: false, don: "argent" }));
  // La rubrique Dons ne se saisit plus à la main.
  enregistrerRecette(comme(env, "comptable"), { rubrique: "don", libelle: "Don", compte: "caisse_usd", montant: 100, devise: "USD", taux: 2800, tauxConfirme: true, date }); await non();
});

test("un bien durable entre à l'inventaire sans recette ; le reste n'y entre pas", async () => {
  const { don, bien } = donner("comptable", durable); await ok();
  expect(bien).toMatchObject({ id: don.id, numero: "E-000001", designation: "Ordinateur portable", mode: "don", origine: "E-000001", cents: 25000 });
  expect(await lire("biens")).toHaveLength(1);
  donner("comptable", nature); await ok();
  expect(await lire("biens")).toHaveLength(1);
  expect(await lire("ecritures")).toHaveLength(0);
});

test("un don ne se modifie ni ne s'efface ; les contacts d'un donateur se corrigent", async () => {
  const { don } = donner("comptable"); await ok();
  for (const uid of ["comptable", "directeur"]) {
    await refuse(updateDoc(doc(en(env, uid), "dons", don.id), { cents: 1 }));
    await refuse(deleteDoc(doc(en(env, uid), "dons", don.id)));
  }
  const [d] = await lire<Donateur>("donateurs");
  const contacts = { contact: "Secrétariat", telephone: "0800", email: "", adresse: "" };
  modifierDonateur(comme(env, "comptable"), d!, contacts); await ok();
  modifierDonateur(comme(env, "secretaire"), d!, { ...contacts, contact: "x" }); await non();
  await refuse(updateDoc(doc(en(env, "comptable"), "donateurs", d!.id), { nom: "Autre" }));
});

test("l'annulation d'un don attend le Directeur exécutif et marque le reçu public", async () => {
  const { don } = donner("comptable", durable); await ok();
  const decider = (uid: string, oui: boolean, rang: number) => deciderAnnulationFinance(comme(env, uid), { id: don.id, cible: "dons", rang, demandeePar: "comptable" }, oui, don.codePublic);
  demanderAnnulationFinance(comme(env, "secretaire"), "dons", don.id, "don", "Erreur", 1); await non();
  demanderAnnulationFinance(comme(env, "comptable"), "dons", don.id, "don", "Erreur", 1); await ok();
  for (const uid of ["comptable", "president", "tresorier", "admin"]) { decider(uid, true, 1); await non(); }
  decider("directeur", false, 1); await ok();
  demanderAnnulationFinance(comme(env, "comptable"), "dons", don.id, "don", "Erreur", 2); await ok();
  // Sans la mise à jour du reçu public, l'approbation est refusée.
  const db = en(env, "directeur");
  await refuse(setDoc(doc(db, "decisions_finances", don.id), { approuve: true, rang: 2, par: "directeur", le: serverTimestamp(), absenceDirecteur: false }));
  await refuse(updateDoc(doc(db, "recus_publics", don.codePublic), { annule: true }));
  decider("sg", true, 2); await ok();
  expect((await getDoc(doc(en(env, null), `recus_publics/${don.codePublic}`))).data()!.annule).toBe(true);
});

test("la recette d'un don s'annule par le don", async () => {
  const { don } = donner("comptable"); await ok();
  demanderAnnulationFinance(comme(env, "comptable"), "ecritures", don.id, "don", "Erreur", 1); await non();
});

test("le super administrateur enregistre au nom du comptable, avec son motif", async () => {
  donner("admin"); await non();
  enregistrerDon(aider(env, "comptable"), { ...base, projetId: "p0" }, null, image); await ok();
  const { don } = enregistrerDon(aider(env, "comptable"), { ...base, ...durable, projetId: "p0" }, null, image); await ok();
  enregistrerDon(aider(env, "directeur"), base, null, null); await non();
  expect(await lire("dons")).toMatchObject([{ parNom: "comptable", pour: "comptable" }, { parNom: "comptable" }]);
  demanderAnnulationFinance(aider(env, "comptable"), "dons", don.id, "don", "Erreur", 1); await ok();
  deciderAnnulationFinance(aider(env, "directeur"), { id: don.id, cible: "dons", rang: 1, demandeePar: "admin" }, true, don.codePublic); await ok();
});
