import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { LigneDePaie, Paie } from "../../src/domaine/paie";
import { payerDepense } from "../../src/donnees/depenses";
import { demanderAnnulationFinance, enregistrerRecette } from "../../src/donnees/operations";
import { demanderAvance, envoyerPaie, payerPaie } from "../../src/donnees/paie";
import { APPAREILS, comme, oublier, refusees } from "./application";
import { aviser, objetDepense, objetPaie, trancher } from "./decisions";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => {
  await semer(env, {
    ...APPAREILS,
    "rubriques/avance": { nom: "Avances", sens: "depense", active: true },
    "rubriques/remboursement_avance": { nom: "Remboursements", sens: "recette", active: true },
    ...Object.fromEntries(["a1", "a2", "a3"].map((a) => [`agents/${a}`, { nom: a }])),
    "agents_comptes/directeur": { agentId: "a1" },
    "agents_comptes/comptable2": { agentId: "a2" },
  });
  oublier();
});
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

const ligne = (net: { USD: number; CDF: number }): LigneDePaie => ({ matricule: "X", nom: "Essai", fonction: "Agent", elements: [{ nature: "salaire", libelle: "Salaire", montant: net.USD, devise: "USD" }], net });
const preparer = (uid: string, agents: string[], rang = 1) => envoyerPaie(comme(env, uid), "2026-11", rang, Object.fromEntries(agents.map((a) => [a, ligne({ USD: 10000, CDF: 5000 })])), 2800);
const approuver = (uid: string, p: Paie, oui = true) => trancher(comme(env, uid), objetPaie(p), oui);
const payer = (uid: string, p: Paie, date = "2026-12-01") => payerPaie(comme(env, uid), p, { comptes: { USD: "caisse_usd", CDF: "caisse_cdf" }, taux: 2800, date });

test("dans le seuil : préparée par le comptable, approuvée par le Directeur, payée au total de la liste", async () => {
  const p = preparer("comptable", ["a3"]); await ok();
  payer("comptable", p); await non();
  for (const uid of ["comptable", "comptable2", "admin", "ca", "secretaire", "tresorier", "president"]) { approuver(uid, p); await non(); }
  approuver("directeur", p); await ok();
  payer("directeur", p); await non();
  payer("comptable", { ...p, totaux: { USD: 99999, CDF: 0 } }); await non();
  payer("comptable", p); await ok();
  payer("comptable2", p); await non();
  const e = await getDocs(collection(en(env, "lecteur"), "ecritures"));
  expect(e.docs.map((d) => [d.id, d.data().montant])).toEqual([["paie_2026-11_1_cdf", 5000], ["paie_2026-11_1_usd", 10000]]);
  expect(JSON.stringify(e.docs.map((d) => d.data()))).not.toContain("Essai");
});

test("au-dessus du seuil, dollars et francs comptés ensemble : avis du Directeur, puis Président", async () => {
  const p = envoyerPaie(comme(env, "comptable"), "2026-11", 1, { a3: ligne({ USD: 20000, CDF: 300000 }) }, 2800); await ok();
  for (const uid of ["directeur", "sg", "president"]) { approuver(uid, p); await non(); }
  aviser(comme(env, "directeur"), objetPaie(p)); await ok();
  payer("comptable", p); await non();
  approuver("president", p); await ok();
  payer("comptable", p); await ok();
});

test("des francs sans taux, ou un équivalent faux, sont refusés ; le taux décide du circuit", async () => {
  const lignes = { a3: ligne({ USD: 20000, CDF: 260000 }) };
  await refuse(setDoc(doc(en(env, "comptable"), "paies/2026-11_1"), { mois: "2026-11", rang: 1, lignes, totaux: { USD: 20000, CDF: 260000 }, taux: 2800, cents: 20000, prepareePar: "comptable", prepareeParNom: "comptable", creeLe: serverTimestamp() }));
  await refuse(setDoc(doc(en(env, "comptable"), "paies/2026-11_1"), { mois: "2026-11", rang: 1, lignes, totaux: { USD: 20000, CDF: 260000 }, taux: null, cents: 20000, prepareePar: "comptable", prepareeParNom: "comptable", creeLe: serverTimestamp() }));
  const p = envoyerPaie(comme(env, "comptable"), "2026-11", 1, lignes, 2800); await ok();
  approuver("directeur", p); await ok();
  const q = envoyerPaie(comme(env, "comptable"), "2026-11", 2, lignes, 2000); await ok();
  approuver("directeur", q); await non();
});

test("une liste où figure le Directeur va au Président, même dans le seuil", async () => {
  const p = preparer("comptable", ["a1", "a3"]); await ok();
  approuver("directeur", p); await non();
  aviser(comme(env, "directeur"), objetPaie(p)); await ok();
  approuver("president", p); await ok();
  payer("comptable", p); await ok();
});

test("une liste refusée ne se paie pas ; la suivante prend le rang suivant", async () => {
  const p = preparer("comptable", ["a3"]); await ok();
  preparer("comptable", ["a3"], 3); await non();
  approuver("comptable", p, false); await non();
  trancher(comme(env, "directeur"), objetPaie(p), false, ""); await non();
  approuver("directeur", p, false); await ok();
  payer("comptable", p); await non();
  approuver("sg", p); await non();
  preparer("comptable", ["a3"], 2); await ok();
});

test("une liste payée ne se refuse plus, et s'annule par les finances", async () => {
  const p = preparer("comptable", ["a3"]); await ok();
  approuver("directeur", p); await ok();
  payer("comptable", p); await ok();
  approuver("sg", p, false); await non();
  await refuse(updateDoc(doc(en(env, "admin"), `paies/${p.id}`), { totaux: { USD: 1, CDF: 1 } }));
  demanderAnnulationFinance(comme(env, "comptable"), "ecritures", "paie_2026-11_1_usd", "paie", "Erreur", 1); await ok();
});

test("seul le comptable prépare ; le conseil ne lit pas les listes", async () => {
  for (const uid of ["directeur", "ca", "secretaire", "tresorier", "president"]) { preparer(uid, ["a3"]); await non(); }
  for (const c of ["paies", "avis_paies", "approbations_paies", "refus_paies", "avances"]) {
    for (const uid of ["ca", "lecteur", "secretaire"]) await refuse(getDocs(collection(en(env, uid), c)));
    for (const uid of ["directeur", "sg", "comptable"]) await accepte(getDocs(collection(en(env, uid), c)));
  }
});

const s = { montant: 10000, devise: "USD" as const, taux: 2800, tauxConfirme: true, date: "2026-12-01", motif: "Santé", mensualite: 4000 };
const avancer = (uid: string, agentId: string) => demanderAvance(comme(env, uid), { id: agentId }, s);

test("une avance : dépense sans nom, que son bénéficiaire n'approuve pas", async () => {
  const d = avancer("comptable", "a1"); await ok();
  trancher(comme(env, "directeur"), objetDepense(d)); await non();
  aviser(comme(env, "directeur"), objetDepense(d)); await ok();
  trancher(comme(env, "president"), objetDepense(d)); await ok();
  payerDepense(comme(env, "comptable"), d, { compte: "caisse_usd", taux: 2800, tauxConfirme: true, date: "2026-12-02" }); await ok();
  avancer("ca", "a1"); await non();
  const visibles = await getDocs(collection(en(env, "lecteur"), "depenses"));
  expect(visibles.docs[0]!.data()).toMatchObject({ libelle: "Avance au personnel", beneficiaire: "" });
});

test("le directeur approuve l'avance d'un autre agent, et l'agent peut la rembourser", async () => {
  const d = avancer("comptable", "a3"); await ok();
  trancher(comme(env, "directeur"), objetDepense(d)); await ok();
  const r = { rubrique: "remboursement_avance", libelle: "Remboursement", compte: "caisse_usd" as const, montant: 1000, devise: "USD" as const, taux: 2800, tauxConfirme: true, date: "2026-12-03" };
  enregistrerRecette(comme(env, "comptable"), { ...r, avanceId: d.id }); await ok();
  enregistrerRecette(comme(env, "comptable"), { ...r, avanceId: "inconnue" }); await non();
});
