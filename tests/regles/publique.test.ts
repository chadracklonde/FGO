import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ficheTest, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { enregistrerPublique } from "../../src/donnees/parametres";
import { comme } from "./application";

const codes = Array.from({ length: 12 }, (_, i) => i.toString(16).repeat(32).slice(0, 32));
const numero = (i: number) => `A-${String(i + 1).padStart(6, "0")}`;
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(() => semer(env, {
  "parametres/association": { nom: "Essai" },
  ...Object.fromEntries(codes.flatMap((c, i) => [
    [`membres/m${i}`, ficheTest({ numero: numero(i) })], [`cartes_membres/${c}`, { membreId: `m${i}`, active: true }], [`cartes/${c}`, { numero: numero(i), active: true }],
  ])),
}));

test("les copies publiques se refont par lots ; celles du super administrateur sont toutes au journal", async () => {
  const copies = codes.map((code, i) => ({ code, copie: { numero: numero(i), nom: "ESSAI", active: true } }));
  for (const [uid, motif] of [["technique", undefined], ["admin", "Essai des règles"]] as const) {
    comme(env, uid);
    await accepte(enregistrerPublique(uid, { nom: true } as never, copies, { publique: {} } as never));
    const lignes = (await getDocs(query(collection(en(env, "admin"), "journal"), where("auteur", "==", uid)))).docs.map((d) => d.data());
    expect(lignes).toHaveLength(5);
    for (const l of lignes) expect(l.motif).toBe(motif);
  }
  expect((await getDoc(doc(en(env, null), `cartes/${codes[11]}`))).data()!.nom).toBe("ESSAI");
  await refuse(updateDoc(doc(en(env, "admin"), `cartes/${codes[0]}`), { nom: "AUTRE" }));
});
