import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, getDocs } from "firebase/firestore";
import { expect } from "vitest";
import { refusees } from "./application";
import { accepte, en, refuse } from "./outils";

export const TOUS = ["admin", "ca", "lecteur", "secretaire", "comptable", "directeur", "sg", "president", "tresorier", "projets", "genre", "technique"];
export const ok = async () => expect(await refusees()).toEqual([]);
export const non = async () => expect(await refusees()).toHaveLength(1);

/** Documents tels que le serveur les garde, et contrôle des lecteurs d'une collection. */
export const lectures = (env: () => RulesTestEnvironment) => ({
  async lire<T>(nom: string): Promise<T[]> {
    let r: T[] = [];
    await env().withSecurityRulesDisabled(async (c) => { r = (await getDocs(collection(c.firestore() as never, nom))).docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T); });
    return r;
  },
  async lisent(nom: string, permis: string[]) {
    for (const uid of TOUS) await (permis.includes(uid) ? accepte : refuse)(getDocs(collection(en(env(), uid), nom))).catch((e: unknown) => { throw new Error(`${uid}, ${nom}`, { cause: e }); });
  },
});
