import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDocs, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { AGENT_VIDE, type FicheAgent } from "../../src/domaine/agents";
import { creerAgent, fixerConditions, lierCompte, modifierAgent, noterConge } from "../../src/donnees/agents";
import { APPAREILS, comme, oublier, refusees } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, APPAREILS); oublier(); });
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

const image = "data:image/webp;base64,AAAA";
const fiche: FicheAgent = { ...AGENT_VIDE, nom: "ESSAI", prenom: "Nadine", fonction: "Secrétaire", debut: "2026-06-01" };
const conditions = { depuis: "2026-06", salaire: { montant: 10000, devise: "USD" as const }, primes: [] };
const creer = (uid: string, o: Partial<FicheAgent> = {}) => creerAgent(comme(env, uid), { ...fiche, ...o }, { photo: image, contrat: image, conditions });

test("le super admin et le comptable créent et modifient les fiches", async () => {
  for (const uid of ["comptable", "admin"]) { creer(uid); await ok(); }
  for (const uid of ["directeur", "sg", "ca", "secretaire"]) { creer(uid); await non(); }
  const a = creer("comptable"); await ok();
  modifierAgent(comme(env, "comptable"), a, { fonction: "Assistante", fin: "2027-12-31" }, { photo: image }); await ok();
  modifierAgent(comme(env, "directeur"), a, { fonction: "Autre" }); await non();
  fixerConditions(comme(env, "comptable"), a, [conditions], { ...conditions, depuis: "2027-01" }); await ok();
  noterConge(comme(env, "comptable"), a, { de: "2026-08-01", a: "2026-08-10", motif: "Repos" }); await ok();
  noterConge(comme(env, "comptable"), a, { de: "2026-08-10", a: "2026-08-01", motif: "Repos" }); await non();
});

test("le matricule ne change pas, une fiche incomplète est refusée, rien ne se supprime", async () => {
  creer("comptable", { nom: "" }); await non();
  creer("comptable", { debut: "hier" }); await non();
  creer("comptable", { debut: "2026-06-01", fin: "2026-05-01" }); await non();
  const a = creer("comptable"); await ok();
  await refuse(updateDoc(doc(en(env, "comptable"), `agents/${a.id}`), { matricule: "E-000099" }));
  await refuse(deleteDoc(doc(en(env, "admin"), `agents/${a.id}`)));
});

test("seuls le super admin, le comptable, le directeur et le secrétaire général lisent ces fiches", async () => {
  for (const c of ["agents", "remunerations", "photos_agents", "contrats", "conges", "agents_comptes"]) {
    for (const uid of ["admin", "comptable", "directeur", "sg"]) await accepte(getDocs(collection(en(env, uid), c)));
    for (const uid of ["ca", "lecteur", "secretaire"]) await refuse(getDocs(collection(en(env, uid), c)));
  }
});

test("seul le super admin lie un compte à un agent", async () => {
  const a = creer("comptable"); await ok();
  await refuse(lierCompte(comme(env, "comptable").uid, "directeur", a.id));
  await accepte(lierCompte(comme(env, "admin").uid, "directeur", a.id));
  await refuse(lierCompte("admin", "directeur", "inconnu"));
  await accepte(lierCompte("admin", "directeur", null));
});
