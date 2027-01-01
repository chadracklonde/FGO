import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { accepte, en, ficheTest, lotDeVersement, ouvrir, refuse, semer } from "./outils";

const image = "data:image/webp;base64,AAAA";
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, { "membres/m1": ficheTest(), "appareils/A": { uid: "comptable", creeLe: 1 } }));

async function encaisserAuCarnet(photo: boolean) {
  const db = en(env, "comptable");
  const b = lotDeVersement(db, "comptable", { versement: { recu: "manuel", numeroCarnet: "12" } });
  b.set(doc(db, "carnets/v1"), { numeroCarnet: "12", par: "comptable", photo, le: serverTimestamp() });
  if (photo) b.set(doc(db, "justificatifs/v1"), { image });
  await accepte(b.commit());
}
const verifier = (uid: string, o = {}) => setDoc(doc(en(env, uid), "verifications/v1"), { par: uid, le: serverTimestamp(), absenceDirecteur: false, ...o });
function ajouterPhoto(uid: string, o = {}) {
  const db = en(env, uid);
  const b = writeBatch(db);
  b.set(doc(db, "justificatifs/v1"), { image, ...o });
  b.update(doc(db, "carnets/v1"), { photo: true });
  return b.commit();
}

test("un reçu manuel s'enregistre avec son carnet, au même numéro : il ne peut pas échapper à la vérification", async () => {
  const db = en(env, "comptable");
  const manuel = { versement: { recu: "manuel", numeroCarnet: "12" } };
  await refuse(lotDeVersement(db, "comptable", manuel).commit());
  const b = lotDeVersement(db, "comptable", manuel);
  b.set(doc(db, "carnets/v1"), { numeroCarnet: "13", par: "comptable", photo: false, le: serverTimestamp() });
  await refuse(b.commit());
  await encaisserAuCarnet(false);
});

test("la personne qui a encaissé ne vérifie pas, le directeur oui", async () => {
  await encaisserAuCarnet(true);
  for (const uid of ["comptable", "comptable2", "admin", "ca", "secretaire", "sg"]) await refuse(verifier(uid));
  await accepte(verifier("directeur"));
  await refuse(verifier("directeur"));
});

test("le secrétaire général vérifie en l'absence du directeur", async () => {
  await encaisserAuCarnet(true);
  await accepte(verifier("sg", { absenceDirecteur: true }));
});

test("pas de vérification sans photo de la souche", async () => {
  await encaisserAuCarnet(false);
  await refuse(verifier("directeur"));
  await refuse(ajouterPhoto("comptable2"));
  await refuse(ajouterPhoto("comptable", { image: "https://exemple.org/a.png" }));
  await accepte(ajouterPhoto("comptable"));
  await accepte(verifier("directeur"));
  await refuse(ajouterPhoto("comptable"));
});

test("un reçu électronique peut passer au carnet si l'impression échoue", async () => {
  const db = en(env, "comptable");
  await accepte(lotDeVersement(db, "comptable").commit());
  const carnet = { numeroCarnet: "13", par: "comptable", photo: false, le: serverTimestamp() };
  await refuse(setDoc(doc(en(env, "comptable2"), "carnets/v1"), { ...carnet, par: "comptable2" }));
  await refuse(setDoc(doc(db, "carnets/v1"), { ...carnet, photo: true }));
  await refuse(setDoc(doc(db, "carnets/v1"), { ...carnet, numeroCarnet: "" }));
  await accepte(setDoc(doc(db, "carnets/v1"), carnet));
  await refuse(setDoc(doc(db, "carnets/v1"), { ...carnet, numeroCarnet: "14" }));
});

test("la souche se lit par les finances et par qui a encaissé", async () => {
  await encaisserAuCarnet(true);
  for (const uid of ["comptable", "directeur", "sg", "admin", "lecteur"]) await accepte(getDoc(doc(en(env, uid), "justificatifs/v1")));
  await refuse(getDoc(doc(en(env, "secretaire"), "justificatifs/v1")));
});
