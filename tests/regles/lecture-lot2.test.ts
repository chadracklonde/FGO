import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { COLLECTIONS_DES_ORIENTATIONS, COLLECTIONS_DU_LOT_2 } from "../../src/domaine/administration";
import { peutVoirAgents, peutVoirDons, peutVoirFinances, peutVoirInventaire, peutVoirPaie } from "../../src/domaine/roles";
import { ecouteDe, SOURCES } from "../../src/donnees/taches";
import { mesConversations, sourceSuivie, SUIVI_AGENTS, SUIVI_DONS, SUIVI_FICHES, SUIVI_FINANCES, SUIVI_INVENTAIRE } from "../../src/donnees/suivi";
import { APPAREILS, comme, oublier } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, APPAREILS); oublier(); });
const UIDS = ["admin", "ca", "lecteur", "secretaire", "comptable", "directeur", "sg", "president", "tresorier", "projets", "genre", "technique"];

test("le super admin lit tout ce qui est à sauvegarder, réponses du forum comprises", async () => {
  for (const c of [...COLLECTIONS_DU_LOT_2, ...COLLECTIONS_DES_ORIENTATIONS, "sujets/s1/reponses"]) await accepte(getDocs(collection(en(env, "admin"), c)));
});

test("chaque écoute des finances et des agents est permise aux rôles qui voient l'écran, et à eux seuls", async () => {
  for (const [collections, voit, portee] of [[SUIVI_FINANCES, peutVoirFinances, "finances"], [SUIVI_AGENTS, peutVoirPaie, "agents"], [SUIVI_FICHES, peutVoirAgents, "agents"], [SUIVI_DONS, peutVoirDons, "finances"], [SUIVI_INVENTAIRE, peutVoirInventaire, "inventaire"]] as const)
    for (const uid of UIDS) {
      const permis = voit(comme(env, uid));
      for (const c of Object.keys(collections)) {
        // Chacun lit les délégations et ses propres écritures.
        if (!permis && (c === "ecritures" || c === "delegations")) continue;
        // Ces deux profils suivent l'état de leurs dépenses, sans les montants.
        if (!permis && (uid === "projets" || uid === "genre") && ["decisions_depenses", "decisions_finances"].includes(c)) continue;
        // Le secrétaire administratif y voit les dépenses et les dons annulés, pour l'inventaire ; le conseil a les finances.
        if (!permis && ["secretaire", "ca", "lecteur"].includes(uid) && c === "decisions_finances") continue;
        // L'administrateur technique n'a pas ces écrans, mais lit pour la sauvegarde ; le secrétaire administratif lit les fiches.
        if (!permis && (uid === "technique" || uid === "secretaire" && portee === "agents" && c in SUIVI_FICHES)) continue;
        await (permis ? accepte : refuse)(getDocs(sourceSuivie(c, portee))).catch((e: unknown) => { throw new Error(`${uid}, ${c}`, { cause: e }); });
      }
    }
});

test("chaque profil peut lire toutes les listes de son accueil", async () => {
  const qui = { directeur: "directeur", secretaire_general: "sg", president: "president", tresorier: "tresorier", comptable: "comptable", secretaire: "secretaire", charge_projets: "projets", chargee_genre: "genre", superadmin: "admin", admin_technique: "technique", ca_lecture: "ca" } as const;
  for (const [role, uid] of Object.entries(qui) as [keyof typeof qui, string][]) {
    comme(env, uid);
    for (const nom of SOURCES[role]) await accepte(getDocs(ecouteDe(role, nom))).catch((e: unknown) => { throw new Error(`${role}, ${nom}`, { cause: e }); });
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
