import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { Delegation, SaisieDelegation } from "../../src/domaine/circuit";
import { aujourdhui } from "../../src/domaine/mois";
import { accorderDelegation, marquerControle, retirerDelegation } from "../../src/donnees/circuit";
import { payerDepense, saisirDepense } from "../../src/donnees/depenses";
import { deciderBudget, donnerAvisBudget, enregistrerBudget, transmettreBudget } from "../../src/donnees/finances";
import { enregistrerParametre } from "../../src/donnees/reglages";
import { aider, APPAREILS, comme, oublier, refusees } from "./application";
import { aviser, objetDepense, trancher } from "./decisions";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, { ...APPAREILS, "rubriques/loyer": { nom: "Loyer", sens: "depense", active: true } }); oublier(); });
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

const image = "data:image/webp;base64,AAAA";
const jour = aujourdhui();
const demander = async (montant: number, devise: "USD" | "CDF" = "USD", uid = "comptable", taux = 2800) => {
  const d = saisirDepense(comme(env, uid), { rubrique: "loyer", libelle: "Loyer", beneficiaire: "Bailleur fictif", montant, devise, taux, tauxConfirme: true, date: "2026-12-01" }, image);
  await ok();
  return d;
};
const payer = (d: Parameters<typeof payerDepense>[1]) => payerDepense(comme(env, "comptable"), d, { compte: `caisse_${d.devise.toLowerCase()}` as never, taux: 2800, tauxConfirme: true, date: "2026-12-02" });
const deleguer = async (o: Partial<SaisieDelegation> = {}, uid = "president") => {
  await accorderDelegation(comme(env, uid), { pour: "sg", prerogatives: ["depenses"], plafondCents: null, de: jour, a: jour, motif: "Mission à l'étranger", confirme: true, ...o } as SaisieDelegation, "sg");
  return (await getDocs(collection(en(env, "president"), "delegations"))).docs.map((d) => ({ id: d.id, ...d.data() }) as Delegation).sort((a, b) => Number(b.le) - Number(a.le))[0]!;
};

test("au seuil exact, le Directeur exécutif approuve ; au-dessus, en dollars ou en francs au taux saisi, c'est le Président", async () => {
  for (const [montant, devise] of [[30000, "USD"], [840000, "CDF"]] as const) {
    const d = await demander(montant, devise);
    trancher(comme(env, "president"), objetDepense(d)); await non();
    trancher(comme(env, "directeur"), objetDepense(d)); await ok();
    payer(d); await ok();
  }
  for (const [montant, devise] of [[30001, "USD"], [840100, "CDF"]] as const) {
    const d = await demander(montant, devise);
    for (const uid of ["directeur", "sg", "president"]) { trancher(comme(env, uid), objetDepense(d)); await non(); }
    payer(d); await non();
    for (const uid of ["president", "comptable", "tresorier", "admin"]) { aviser(comme(env, uid), objetDepense(d)); await non(); }
    aviser(comme(env, "directeur"), objetDepense(d), false, ""); await non();
    aviser(comme(env, "directeur"), objetDepense(d), false); await ok();
    payer(d); await non();
    trancher(comme(env, "directeur"), objetDepense(d)); await non();
    trancher(comme(env, "president"), objetDepense(d)); await ok();
    payer(d); await ok();
  }
});

test("le taux de la demande décide du circuit, et un équivalent faux est refusé", async () => {
  const d = await demander(700000, "CDF", "comptable", 2300);
  trancher(comme(env, "directeur"), objetDepense(d)); await non();
  const e = await demander(700000, "CDF");
  trancher(comme(env, "directeur"), objetDepense(e)); await ok();
  await env.withSecurityRulesDisabled(async (c) => { await updateDoc(doc(c.firestore(), `depenses/${e.id}`), { numero: "x" }); });
  const { id: _, creeLe: __, ...champs } = (await getDocs(collection(en(env, "president"), "depenses"))).docs.map((x) => ({ id: x.id, ...x.data() }) as Record<string, unknown>).find((x) => x.id === d.id)!;
  await refuse(setDoc(doc(en(env, "comptable"), "depenses/fausse"), { ...champs, cents: 100, creeLe: serverTimestamp() }));
});

test("le Directeur peut transmettre une petite dépense : il ne la décide plus", async () => {
  const d = await demander(5000);
  aviser(comme(env, "directeur"), objetDepense(d)); await ok();
  for (const uid of ["directeur", "sg"]) { trancher(comme(env, uid), objetDepense(d)); await non(); }
  trancher(comme(env, "president"), objetDepense(d), false); await ok();
  payer(d); await non();
});

test("le numéro d'assistance se lit sans compte ; lui seul, et l'administration le règle", async () => {
  const rien = { whatsapp: "" }, numero = { whatsapp: "+243900000000" };
  for (const uid of ["admin", "technique"]) await accepte(enregistrerParametre(comme(env, uid).uid, "aide", rien, numero));
  expect((await getDoc(doc(en(env, null), "parametres/aide"))).data()).toMatchObject(numero);
  await refuse(getDoc(doc(en(env, null), "parametres/seuils")));
  await refuse(getDocs(collection(en(env, null), "parametres")));
  for (const uid of ["directeur", "president", "secretaire"]) await refuse(enregistrerParametre(comme(env, uid).uid, "aide", numero, rien));
  for (const faux of [{ whatsapp: "0900000000" }, { whatsapp: 1 }, { ...numero, nom: "x" }]) await refuse(enregistrerParametre(comme(env, "technique").uid, "aide", numero, faux));
  await accepte(enregistrerParametre(comme(env, "technique").uid, "aide", numero, rien));
});

test("le seuil se règle par le Président ou le super administrateur, et s'applique aussitôt", async () => {
  const seuils = { usd: 30000 };
  for (const uid of ["directeur", "technique", "tresorier", "comptable"]) await refuse(enregistrerParametre(comme(env, uid).uid, "seuils", seuils, { usd: 99999999 }));
  await refuse(enregistrerParametre(comme(env, "president").uid, "seuils", seuils, { usd: 0 }));
  await accepte(enregistrerParametre(comme(env, "admin").uid, "seuils", seuils, seuils));
  await accepte(enregistrerParametre(comme(env, "president").uid, "seuils", seuils, { usd: 10000 }));
  const d = await demander(20000);
  trancher(comme(env, "directeur"), objetDepense(d)); await non();
});

test("délégation : le secrétaire général approuve à la place du Président, dans les dates et pour ces prérogatives seulement", async () => {
  const d = await demander(50000);
  aviser(comme(env, "directeur"), objetDepense(d)); await ok();
  const decider = (delegation?: string) => trancher(comme(env, "sg"), objetDepense(d), true, "", delegation);
  decider("absente"); await non();
  const autre = await deleguer({ prerogatives: ["budgets"] });
  decider(autre.id); await non();
  const passee = await deleguer({ de: "2026-01-01", a: "2026-01-31" });
  decider(passee.id); await non();
  const plafonnee = await deleguer({ plafondCents: 40000 });
  decider(plafonnee.id); await non();
  const retiree = await deleguer();
  await accepte(retirerDelegation(comme(env, "president").uid, retiree));
  decider(retiree.id); await non();
  const bonne = await deleguer();
  trancher(comme(env, "directeur"), objetDepense(d), true, "", bonne.id); await non();
  decider(bonne.id); await ok();
});

test("qui a donné l'avis en l'absence du Directeur n'approuve pas ensuite par délégation", async () => {
  const d = await demander(50000);
  aviser(comme(env, "sg"), objetDepense(d)); await ok();
  const g = await deleguer();
  trancher(comme(env, "sg"), objetDepense(d), true, "", g.id); await non();
  trancher(comme(env, "president"), objetDepense(d)); await ok();
});

test("seul le Président délègue, au secrétaire général ; une délégation ne se modifie pas", async () => {
  for (const uid of ["sg", "directeur", "admin", "technique"]) await expect(deleguer({}, uid)).rejects.toThrow();
  await expect(deleguer({ pour: "directeur" })).rejects.toThrow();
  await expect(deleguer({ motif: "" })).rejects.toThrow();
  const g = await deleguer();
  await refuse(updateDoc(doc(en(env, "president"), `delegations/${g.id}`), { a: "2099-12-31" }));
  await refuse(deleteDoc(doc(en(env, "president"), `delegations/${g.id}`)));
  await accorderDelegation(aider(env, "president"), { pour: "sg", prerogatives: ["decisions"], plafondCents: null, de: jour, a: jour, motif: "Mission", confirme: true } as SaisieDelegation, "sg");
  expect((await getDocs(collection(en(env, "sg"), "delegations"))).size).toBe(2);
});

test("le Trésorier général vérifie ou observe, sans bloquer le paiement ; sa marque ne s'efface pas", async () => {
  const d = await demander(5000);
  const marquer = (uid: string, verifie: boolean, observation = "") => marquerControle(comme(env, uid), [{ cible: "depenses", objet: d.id }], verifie, observation);
  for (const uid of ["comptable", "directeur", "president", "sg", "admin", "ca"]) { marquer(uid, true); await non(); }
  marquer("tresorier", false); await non();
  marquer("tresorier", false, "Facture sans cachet"); await ok();
  trancher(comme(env, "directeur"), objetDepense(d)); await ok();
  payer(d); await ok();
  marquer("tresorier", true); await ok();
  const c = await getDocs(collection(en(env, "president"), "controles"));
  expect(c.size).toBe(2);
  await refuse(updateDoc(c.docs[0]!.ref, { verifie: true }));
  await refuse(deleteDoc(doc(en(env, "tresorier"), `controles/${c.docs[0]!.id}`)));
  marquerControle(comme(env, "tresorier"), [{ cible: "depenses", objet: "absente" }], true, ""); await non();
});

test("le Trésorier général ne saisit, n'approuve et ne paie rien", async () => {
  const d = await demander(5000);
  const db = en(env, "tresorier");
  for (const c of ["ecritures", "depenses", "mouvements", "comptages", "budgets", "exercices", "membres", "agents"]) await refuse(setDoc(doc(db, `${c}/x`), { par: "tresorier", le: serverTimestamp() }));
  aviser(comme(env, "tresorier"), objetDepense(d)); await non();
});

test("budget : préparé, transmis, avis du Trésorier, approuvé par le Président ; une nouvelle version recommence", async () => {
  const annee = new Date().getFullYear() + 1;
  const b = (rang: number, lignes: Record<string, number> = { loyer: 1000 }) => ({ annee, lignes, rang, par: "comptable", parNom: "comptable", le: 1 });
  await accepte(enregistrerBudget(comme(env, "comptable"), null, b(1)));
  await refuse(donnerAvisBudget(comme(env, "tresorier"), b(1), "favorable", ""));
  await refuse(deciderBudget(comme(env, "president"), b(1), true, "", { qualite: "president" }));
  for (const uid of ["comptable", "tresorier", "president"]) await refuse(transmettreBudget(comme(env, uid), b(1), "directeur"));
  await accepte(transmettreBudget(comme(env, "directeur"), b(1), "directeur"));
  await refuse(donnerAvisBudget(comme(env, "directeur"), b(1), "favorable", ""));
  await refuse(donnerAvisBudget(comme(env, "tresorier"), b(1), "reserves", ""));
  await accepte(donnerAvisBudget(comme(env, "tresorier"), b(1), "reserves", "Loyer sous-estimé"));
  for (const uid of ["directeur", "tresorier", "comptable"]) await refuse(deciderBudget(comme(env, uid), b(1), true, "", { qualite: "president" }));
  await refuse(deciderBudget(comme(env, "president"), b(1, { loyer: 9 }), true, "", { qualite: "president" }));
  await accepte(deciderBudget(comme(env, "president"), b(1), true, "", { qualite: "president" }));
  await accepte(enregistrerBudget(comme(env, "comptable"), b(1), b(2, { loyer: 2000 })));
  await refuse(deciderBudget(comme(env, "president"), b(2, { loyer: 2000 }), true, "", { qualite: "president" }));
  const g = await deleguer({ prerogatives: ["budgets"] });
  await accepte(transmettreBudget(comme(env, "directeur"), b(2), "directeur"));
  await accepte(donnerAvisBudget(comme(env, "tresorier"), b(2), "favorable", ""));
  await accepte(deciderBudget(comme(env, "sg"), b(2, { loyer: 2000 }), true, "", { qualite: "delegation", delegation: g.id }));
});
