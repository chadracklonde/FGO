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
const creer = (uid: string, o: Partial<FicheAgent> = {}) => creerAgent(comme(env, uid), { ...fiche, ...o }, { photo: image, contrat: image });

test("le secrétaire administratif tient les fiches, le comptable les rémunérations", async () => {
  for (const uid of ["secretaire", "admin"]) { creer(uid); await ok(); }
  for (const uid of ["directeur", "sg", "ca", "comptable", "president", "tresorier", "technique"]) { creer(uid); await non(); }
  const a = creer("secretaire"); await ok();
  modifierAgent(comme(env, "secretaire"), a, { fonction: "Assistante", fin: "2027-12-31" }, { photo: image }); await ok();
  modifierAgent(comme(env, "directeur"), a, { fonction: "Autre" }); await non();
  fixerConditions(comme(env, "comptable"), a, [conditions], { ...conditions, depuis: "2027-01" }); await ok();
  fixerConditions(comme(env, "secretaire"), a, [], conditions); await non();
  modifierAgent(comme(env, "comptable"), a, { fonction: "Autre" }); await non();
  noterConge(comme(env, "secretaire"), a, { de: "2026-08-01", a: "2026-08-10", motif: "Repos" }); await ok();
  noterConge(comme(env, "secretaire"), a, { de: "2026-08-10", a: "2026-08-01", motif: "Repos" }); await non();
});

test("le matricule ne change pas, une fiche incomplète est refusée, rien ne se supprime", async () => {
  creer("secretaire", { nom: "" }); await non();
  creer("secretaire", { debut: "hier" }); await non();
  creer("secretaire", { debut: "2026-06-01", fin: "2026-05-01" }); await non();
  const a = creer("secretaire"); await ok();
  await refuse(updateDoc(doc(en(env, "secretaire"), `agents/${a.id}`), { matricule: "E-000099" }));
  await refuse(deleteDoc(doc(en(env, "admin"), `agents/${a.id}`)));
});

test("le secrétaire administratif lit les fiches sans les sommes ; le conseil et les chargés de programme ne lisent rien", async () => {
  for (const c of ["agents", "photos_agents", "contrats", "conges", "remunerations", "agents_comptes", "avances", "paies"]) {
    const sommes = ["remunerations", "agents_comptes", "avances", "paies"].includes(c);
    for (const uid of ["admin", "comptable", "directeur", "sg", "president", "tresorier"]) await accepte(getDocs(collection(en(env, uid), c)));
    await (sommes ? refuse : accepte)(getDocs(collection(en(env, "secretaire"), c)));
    for (const uid of ["ca", "lecteur", "projets", "genre"]) await refuse(getDocs(collection(en(env, uid), c)));
  }
});

test("seule l'administration technique lie un compte à un agent", async () => {
  const a = creer("secretaire"); await ok();
  await refuse(lierCompte(comme(env, "comptable").uid, "directeur", a.id));
  await accepte(lierCompte(comme(env, "technique").uid, "directeur", a.id));
  await accepte(lierCompte(comme(env, "admin").uid, "directeur", a.id));
  await refuse(lierCompte("admin", "directeur", "inconnu"));
  await accepte(lierCompte("admin", "directeur", null));
});
