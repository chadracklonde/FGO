import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test } from "vitest";
import { accepte, en, ficheTest, lotDeVersement, ouvrir, refuse, semer } from "./outils";

const image = "data:image/webp;base64,AAAA";
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, { "membres/m1": ficheTest(), "appareils/A": { uid: "comptable", creeLe: 1 } }));

async function encaisserAuCarnet(photo = true) {
  const db = en(env, "comptable");
  const b = lotDeVersement(db, "comptable", { versement: { recu: "manuel", numeroCarnet: "12" } });
  b.set(doc(db, "carnets/v1"), { numeroCarnet: "12", par: "comptable", photo, le: serverTimestamp() });
  if (photo) b.set(doc(db, "justificatifs/v1"), { image });
  await accepte(b.commit());
}
const signaler = (uid: string, o = {}) => setDoc(doc(en(env, uid), "ecarts/v1"), { par: uid, le: serverTimestamp(), absenceDirecteur: false, montantLu: 700, ...o });
const verifier = (uid: string) => setDoc(doc(en(env, uid), "verifications/v1"), { par: uid, le: serverTimestamp(), absenceDirecteur: false });

test("le directeur signale un écart, une seule fois ; le reçu n'est plus vérifiable ni la photo remplaçable", async () => {
  await encaisserAuCarnet();
  for (const uid of ["comptable", "comptable2", "admin", "ca", "secretaire", "sg"]) await refuse(signaler(uid));
  await refuse(signaler("directeur", { montantLu: "700" }));
  await refuse(signaler("directeur", { montantLu: -1 }));
  await refuse(signaler("directeur", { commentaire: "x" }));
  await accepte(signaler("directeur"));
  await refuse(signaler("directeur", { montantLu: 1 }));
  await refuse(verifier("directeur"));
  await refuse(setDoc(doc(en(env, "comptable"), "justificatifs/v1"), { image }));
});

test("le secrétaire général signale en l'absence du directeur, sans montant s'il est illisible", async () => {
  await encaisserAuCarnet();
  await accepte(signaler("sg", { absenceDirecteur: true, montantLu: null }));
});

test("pas d'écart sans photo, ni sur un reçu déjà vérifié", async () => {
  await encaisserAuCarnet(false);
  await refuse(signaler("directeur"));
  await semer(env, { "membres/m1": ficheTest(), "appareils/A": { uid: "comptable", creeLe: 1 } });
  await encaisserAuCarnet();
  await accepte(verifier("directeur"));
  await refuse(signaler("directeur"));
});
