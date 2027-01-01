import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { COLLECTIONS_DU_LOT_2 } from "../../src/domaine/administration";
import { peutVoirAgents, peutVoirFinances } from "../../src/domaine/roles";
import { mesConversations, sourceSuivie, SUIVI_AGENTS, SUIVI_FINANCES } from "../../src/donnees/suivi";
import { APPAREILS, comme, oublier } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, APPAREILS); oublier(); });
const UIDS = ["admin", "ca", "lecteur", "secretaire", "comptable", "directeur", "sg"];

test("le super admin lit tout ce qui est à sauvegarder, réponses du forum comprises", async () => {
  for (const c of [...COLLECTIONS_DU_LOT_2, "sujets/s1/reponses"]) await accepte(getDocs(collection(en(env, "admin"), c)));
});

test("chaque écoute des finances et des agents est permise aux rôles qui voient l'écran, et à eux seuls", async () => {
  for (const [collections, voit, portee] of [[SUIVI_FINANCES, peutVoirFinances, "finances"], [SUIVI_AGENTS, peutVoirAgents, "agents"]] as const)
    for (const uid of UIDS) {
      const permis = voit(comme(env, uid));
      for (const c of Object.keys(collections)) {
        // Les écritures, déjà en ligne, gardent leur règle de lecture.
        if (!permis && c === "ecritures") continue;
        await (permis ? accepte : refuse)(getDocs(sourceSuivie(c, portee)));
      }
    }
});

test("la messagerie s'ouvre à toute personne active, même sans aucune donnée", async () => {
  for (const uid of UIDS) {
    comme(env, uid);
    await accepte(getDocs(mesConversations(uid)));
    await accepte(getDoc(doc(en(env, uid), `lectures/${uid}`)));
    for (const c of ["annuaire", "sujets"]) await accepte(getDocs(collection(en(env, uid), c)));
  }
});
