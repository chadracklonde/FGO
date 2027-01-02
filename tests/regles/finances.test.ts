import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { lireComptes } from "../../src/domaine/comptes";
import { RUBRIQUES_DE_DEPART } from "../../src/domaine/rubriques";
import { prochainNumero } from "../../src/donnees/appareil";
import { ecrireEnLigne } from "../../src/donnees/envoi";
import { cloturer, enregistrerBudget, enregistrerComptage, enregistrerRubrique, initialiserRubriques, marquerEtats, preparerRubriques, reglerCompte } from "../../src/donnees/finances";
import { aider, APPAREILS, comme, oublier, refusees } from "./application";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, APPAREILS); oublier(); });

const [caisse] = lireComptes([]);
const soldes = { caisse_usd: 1, caisse_cdf: 0, banque_usd: 0, banque_cdf: 0, mobile_usd: 0, mobile_cdf: -5 };
const anneePassee = new Date().getFullYear() - 1;

test("le comptable règle les comptes de trésorerie et les rubriques", async () => {
  await accepte(reglerCompte(comme(env, "comptable").uid, caisse!, { ...caisse!, ouverture: 5000, ouvertLe: "2026-12-01" }));
  await accepte(initialiserRubriques("comptable"));
  await accepte(initialiserRubriques("comptable"));
  await accepte(enregistrerRubrique("comptable", RUBRIQUES_DE_DEPART[2]!, { ...RUBRIQUES_DE_DEPART[2]!, nom: "Dons reçus" }));
  for (const uid of ["ca", "president", "tresorier", "technique", "directeur", "secretaire"]) {
    await refuse(reglerCompte(comme(env, uid).uid, caisse!, caisse!));
    await refuse(enregistrerRubrique(uid, null, { id: "x", nom: "X", sens: "depense", active: true }));
  }
});

test("compte inconnu, ouverture sans date ou future, rubrique qui change de sens : refusés", async () => {
  const db = en(env, "comptable");
  const c = { actif: true, ouverture: 0, ouvertLe: null, taux: null };
  await refuse(setDoc(doc(db, "comptes/coffre_usd"), c));
  await refuse(setDoc(doc(db, "comptes/caisse_usd"), { ...c, ouverture: 10 }));
  await refuse(setDoc(doc(db, "comptes/caisse_usd"), { ...c, ouverture: 10, ouvertLe: "2099-01-01" }));
  await accepte(setDoc(doc(db, "rubriques/loyer"), { nom: "Loyer", sens: "depense", active: true }));
  await refuse(setDoc(doc(db, "rubriques/loyer"), { nom: "Loyer", sens: "recette", active: true }));
  await refuse(deleteDoc(doc(db, "rubriques/loyer")));
});

test("le secrétaire ne lit pas les finances, le conseil en lecture oui", async () => {
  for (const c of ["comptes", "rubriques", "exercices"]) {
    await refuse(getDocs(collection(en(env, "secretaire"), c)));
    await accepte(getDocs(collection(en(env, "lecteur"), c)));
  }
});

test("une année terminée se clôture une fois, par le comptable, et ne se rouvre pas", async () => {
  for (const uid of ["tresorier", "president", "directeur", "ca"]) await refuse(cloturer(comme(env, uid), anneePassee, soldes, 2800, []));
  const admin = comme(env, "comptable");
  await refuse(cloturer(admin, anneePassee + 1, soldes, 2800, []));
  await refuse(cloturer(admin, anneePassee, soldes, 0, []));
  await refuse(cloturer(admin, anneePassee, { ...soldes, banque_usd: 1.5 }, 2800, []));
  await accepte(cloturer(admin, anneePassee, soldes, 2800, []));
  await refuse(cloturer(admin, anneePassee, { ...soldes, caisse_usd: 2 }, 2800, []));
  await refuse(updateDoc(doc(en(env, "admin"), `exercices/${anneePassee}`), { taux: 1 }));
  await refuse(deleteDoc(doc(en(env, "admin"), `exercices/${anneePassee}`)));
});

test("le solde d'ouverture d'une année close ne change plus, le compte peut être désactivé", async () => {
  const admin = comme(env, "admin");
  const ouvert = { ...caisse!, ouverture: 5000, ouvertLe: `${anneePassee}-06-01` };
  await accepte(reglerCompte("admin", caisse!, ouvert));
  await accepte(cloturer(admin, anneePassee, soldes, 2800, []));
  await refuse(reglerCompte("admin", ouvert, { ...ouvert, ouverture: 6000 }));
  await refuse(reglerCompte("admin", ouvert, { ...ouvert, ouverture: 0, ouvertLe: null }));
  await accepte(reglerCompte("admin", ouvert, { ...ouvert, actif: false }));
});

test("les nouveaux numéros suivent la série de l'appareil sans toucher aux reçus", async () => {
  const numeros: string[] = [];
  comme(env, "comptable");
  for (const type of ["depense", "agent", "service", "depense"] as const)
    await accepte(ecrireEnLigne({ uid: "comptable", action: "essai", objet: "x" }, (lot) => { numeros.push(prochainNumero(lot, "comptable", type, "x")); }));
  expect(numeros).toEqual(["E-000001", "E-000001", "E-000001", "E-000002"]);
  expect(JSON.parse(localStorage.getItem("fgo:appareil:demo-fgo:comptable")!)).toEqual({ serie: "E", recu: 0, membre: 0, depense: 2, agent: 1, service: 1 });
  await refuse(setDoc(doc(en(env, "comptable"), "numeros/autre_E-000001"), { type: "autre", numero: "E-000001", serie: "E", pour: "x" }));
});

test("le budget s'écrit par qui saisit les finances, tant que l'année est ouverte", async () => {
  const b = { annee: anneePassee, lignes: { loyer: 1000 } };
  const version = (rang: number) => ({ ...b, rang, par: "comptable", parNom: "comptable", le: 1 });
  await accepte(enregistrerBudget(comme(env, "comptable"), null, b));
  await accepte(enregistrerBudget(comme(env, "admin"), version(1), b));
  await refuse(enregistrerBudget(comme(env, "comptable"), version(1), b));
  for (const uid of ["directeur", "lecteur", "secretaire", "ca", "tresorier", "president"]) await refuse(enregistrerBudget(comme(env, uid), version(2), b));
  await accepte(cloturer(comme(env, "admin"), anneePassee, soldes, 2800, []));
  await refuse(enregistrerBudget(comme(env, "comptable"), version(2), b));
});

test("une clôture ne part pas tant qu'un point reste à régler", async () => {
  await expect(cloturer(comme(env, "admin"), anneePassee, soldes, 2800, ["Souches à régler : 1."])).rejects.toThrow("Souches à régler : 1.");
  expect((await getDocs(collection(en(env, "admin"), "exercices"))).size).toBe(0);
});

test("un rapprochement s'ajoute avec sa pièce et ne se corrige pas", async () => {
  const compter = async (uid: string, o = {}) => {
    enregistrerComptage(comme(env, uid), { compte: "caisse_usd", date: "2026-12-31", montant: 0, explication: "", nonPointees: [], piece: "data:image/webp;base64,AAAA", ...o });
    return (await refusees()).length;
  };
  expect(await compter("comptable")).toBe(0);
  for (const uid of ["directeur", "lecteur", "secretaire"]) expect(await compter(uid)).toBe(1);
  for (const o of [{ montant: -1 }, { montant: 1.5 }, { date: "2099-01-01" }, { compte: "coffre_usd" }]) expect(await compter("comptable", o)).toBe(1);
  const d = (await getDocs(collection(en(env, "lecteur"), "comptages"))).docs[0]!;
  await refuse(updateDoc(doc(en(env, "comptable"), `comptages/${d.id}`), { montant: 5 }));
  await refuse(deleteDoc(doc(en(env, "admin"), `comptages/${d.id}`)));
});

test("états annuels : vérifiés par le Trésorier général après la clôture, puis signés, une fois chacun", async () => {
  await refuse(marquerEtats(comme(env, "tresorier"), anneePassee, "verifies"));
  await accepte(cloturer(comme(env, "admin"), anneePassee, soldes, 2800, []));
  await refuse(marquerEtats(comme(env, "comptable"), anneePassee, "signes"));
  for (const uid of ["directeur", "secretaire", "admin", "comptable"]) await refuse(marquerEtats(comme(env, uid), anneePassee, "verifies"));
  await accepte(marquerEtats(aider(env, "tresorier"), anneePassee, "verifies"));
  await refuse(marquerEtats(comme(env, "tresorier"), anneePassee, "verifies"));
  await refuse(marquerEtats(comme(env, "lecteur"), anneePassee, "signes"));
  await accepte(marquerEtats(comme(env, "comptable"), anneePassee, "signes"));
});

test("les rubriques de départ se créent à la première ouverture par la comptabilité, une seule fois", async () => {
  await semer(env, APPAREILS);
  oublier();
  await refuse(preparerRubriques(comme(env, "directeur").uid));
  await accepte(preparerRubriques(comme(env, "comptable").uid));
  const lire = async () => (await getDocs(collection(en(env, "comptable"), "rubriques"))).docs.length;
  expect(await lire()).toBe(RUBRIQUES_DE_DEPART.length);
  await accepte(preparerRubriques(comme(env, "admin").uid));
  expect(await lire()).toBe(RUBRIQUES_DE_DEPART.length);
});
