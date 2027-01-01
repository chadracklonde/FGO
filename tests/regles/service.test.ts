import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { AGENT_VIDE, type Agent } from "../../src/domaine/agents";
import type { CarteDeService } from "../../src/domaine/service";
import { changerEtatService, noterImpressionService, preparerCarteService, remplacerCarteService, terminerEngagement, validerCarteService } from "../../src/donnees/service";
import { enregistrerSignature, lireImages, retirerSignature } from "../../src/donnees/cartes";
import { APPAREILS, comme, oublier, refusees } from "./application";

const { id: _, ...fiche } = { ...AGENT_VIDE, id: "a1", matricule: "A-000001", nom: "ESSAI", prenom: "Nadine", fonction: "Secrétaire", service: "Administration", adresse: "Avenue fictive", debut: "2026-01-01", creePar: "admin" } satisfies Agent;
const a: Agent = { id: "a1", ...fiche };
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, { ...APPAREILS, "agents/a1": fiche }); oublier(); });
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

const photo = "data:image/webp;base64,AAAA";
const preparer = (uid: string) => preparerCarteService(comme(env, uid), a, photo, "2026-12-01", "2027-12-01");
const valider = (uid: string, c: CarteDeService) => validerCarteService(comme(env, uid), c, uid === "sg" ? "Secrétaire général" : "Directeur exécutif");
const passer = (uid: string, c: CarteDeService, etat: CarteDeService["etat"], validee = true) => changerEtatService(comme(env, uid), c, etat, validee);
const publique = async (c: CarteDeService) => (await getDoc(doc(en(env, null), `services_publics/${c.code}`))).data();

test("préparée, validée par le directeur, lisible par son code et jamais en liste", async () => {
  const c = preparer("secretaire"); await ok();
  expect((await publique(c))!.etat).toBe("a_valider");
  for (const uid of ["secretaire", "admin", "ca", "president"]) { valider(uid, c); await non(); }
  valider("directeur", c); await ok();
  expect(await publique(c)).toEqual({ ...c.copie, etat: "valable" });
  await refuse(getDocs(collection(en(env, null), "services_publics")));
  for (const uid of ["ca", "projets", "genre"]) await refuse(getDocs(collection(en(env, uid), "cartes_service")));
  await accepte(getDocs(collection(en(env, "sg"), "cartes_service")));
});

test("le conseil et le comptable ne préparent pas de carte", async () => {
  for (const uid of ["ca", "comptable", "lecteur", "president", "tresorier", "technique"]) { preparer(uid); await non(); }
});

test("sans validation la copie ne devient pas valable, et son contenu ne change pas", async () => {
  const c = preparer("secretaire"); await ok();
  const db = en(env, "secretaire");
  const copie = doc(db, `services_publics/${c.code}`);
  await refuse(updateDoc(copie, { etat: "valable" }));
  valider("directeur", c); await ok();
  await refuse(updateDoc(copie, { fonction: "Directrice" }));
  await refuse(setDoc(copie, { ...c.copie, etat: "valable", adresse: "Avenue fictive" }));
  await refuse(updateDoc(doc(db, `cartes_service/${c.code}`), { copie: { ...c.copie, fonction: "Directrice" } }));
  await refuse(updateDoc(doc(db, `cartes_service/${c.code}`), { expireLe: "2099-01-01" }));
});

test("suspendue puis rétablie ; perdue ou annulée sans retour, avec son seul numéro", async () => {
  const c = preparer("secretaire"); await ok();
  valider("directeur", c); await ok();
  passer("directeur", c, "suspendue"); await ok();
  expect(await publique(c)).toEqual({ numero: c.numero, nom: c.copie.nom, photo, etat: "suspendue" });
  await refuse(updateDoc(doc(en(env, "directeur"), `services_publics/${c.code}`), { nom: "AUTRE" }));
  await refuse(updateDoc(doc(en(env, "directeur"), `services_publics/${c.code}`), { fonction: "Secrétaire" }));
  passer("directeur", c, "active"); await ok();
  expect((await publique(c))!.etat).toBe("valable");
  passer("secretaire", c, "perdue"); await ok();
  expect(await publique(c)).toEqual({ numero: c.numero, etat: "perdue" });
  await refuse(updateDoc(doc(en(env, "directeur"), `services_publics/${c.code}`), { nom: c.copie.nom, photo }));
  passer("directeur", c, "active"); await non();
  passer("directeur", c, "suspendue"); await non();
});

test("une carte jamais validée ne revient pas valable après une suspension", async () => {
  const c = preparer("secretaire"); await ok();
  passer("secretaire", c, "suspendue"); await ok();
  passer("secretaire", c, "active", true); await non();
  passer("secretaire", c, "active", false); await ok();
});

test("remplacement d'une carte perdue et fin de l'engagement", async () => {
  const c = preparer("secretaire"); await ok();
  const n = remplacerCarteService(comme(env, "secretaire"), c, a, photo, "2026-12-02", "2027-12-02"); await ok();
  expect(n.numero).not.toBe(c.numero);
  expect((await publique(c))!.etat).toBe("perdue");
  terminerEngagement(comme(env, "secretaire"), a, "2026-12-31", [n]); await ok();
  expect(await publique(n)).toEqual({ numero: n.numero, etat: "annulee" });
});

test("l'impression demande une carte validée ; la signature est réservée à la personne qui a validé et au super admin", async () => {
  const c = preparer("secretaire"); await ok();
  const imprimer = (uid: string, signee: boolean, support: "pvc" | "epson" | "a4" = "pvc") => noterImpressionService(comme(env, uid), c, signee, support);
  imprimer("directeur", true); await non();
  valider("directeur", c); await ok();
  imprimer("directeur", true); await ok();
  imprimer("sg", true); await non();
  imprimer("sg", false, "a4"); await ok();
  imprimer("sg", false, "epson"); await ok();
  imprimer("sg", false, "autre" as never); await non();
  imprimer("directeur", true, "carton" as never); await non();
  imprimer("comptable", false); await non();
});

test("le secrétaire général valide en l'absence du Directeur exécutif, et le déclare", async () => {
  const c = preparer("secretaire"); await ok();
  const lot = (absenceDirecteur: boolean) => {
    const db = en(env, "sg");
    const b = writeBatch(db);
    b.set(doc(db, `validations_service/${c.code}`), { par: "sg", le: serverTimestamp(), absenceDirecteur });
    b.set(doc(db, `services_publics/${c.code}`), { ...c.copie, etat: "valable" });
    return b.commit();
  };
  await refuse(lot(false));
  valider("sg", c); await ok();
  expect((await publique(c))!.etat).toBe("valable");
  expect((await getDoc(doc(en(env, "admin"), `validations_service/${c.code}`))).data()).toMatchObject({ par: "sg", nom: comme(env, "sg").nom, fonction: "Secrétaire général" });
  noterImpressionService(comme(env, "directeur"), c, true, "pvc"); await non();
  noterImpressionService(comme(env, "sg"), c, true, "pvc"); await ok();
  noterImpressionService(comme(env, "admin"), c, true, "pvc"); await ok();
});

test("images à imprimer : celles de la personne qui a validé, avec la signature du directeur déjà enregistrée", async () => {
  const image = (x: string) => `data:image/png;base64,${x}`;
  await semer(env, { "signatures/signature": { image: image("DIR"), signataire: "directeur", fonction: "Directeur exécutif" }, "signatures/sceau": { image: image("SCEAU") } });
  const duDirecteur = { par: "directeur", absenceDirecteur: false }, duSG = { par: "sg", absenceDirecteur: true, nom: "sg", fonction: "Secrétaire général" };
  for (const uid of ["directeur", "admin"]) { comme(env, uid); expect(await lireImages(duDirecteur)).toEqual({ signature: image("DIR"), sceau: image("SCEAU"), nom: "directeur", fonction: "Directeur exécutif" }); }
  // Sans signature à lui, le secrétaire général n'a pas celle du directeur.
  const sg = comme(env, "sg");
  expect(await lireImages(duSG)).toMatchObject({ signature: null, sceau: image("SCEAU"), nom: "sg" });
  await enregistrerSignature(sg, image("SG"), "Secrétaire général");
  for (const uid of ["sg", "admin"]) { comme(env, uid); expect(await lireImages(duSG)).toMatchObject({ signature: image("SG"), sceau: image("SCEAU"), nom: "sg", fonction: "Secrétaire général" }); }
  comme(env, "directeur");
  expect((await lireImages(duSG)).signature).toBeNull();
  // La nouvelle signature du directeur passe avant l'ancienne ; le retrait enlève les deux.
  await enregistrerSignature(comme(env, "directeur"), image("NEUVE"), "Directeur exécutif");
  expect((await lireImages(duDirecteur)).signature).toBe(image("NEUVE"));
  await retirerSignature("directeur", "signature", ["directeur", "signature"]);
  expect((await lireImages(duDirecteur)).signature).toBeNull();
});
