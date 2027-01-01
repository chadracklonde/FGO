import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ficheTest, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import type { SaisieDon } from "../../src/domaine/dons";
import type { Membre } from "../../src/domaine/membre";
import { aujourdhui } from "../../src/domaine/mois";
import { detailDeDon, detailDeVersement, type DetailDeVersement } from "../../src/domaine/publique";
import { preparerVersements, type SaisieVersement } from "../../src/domaine/versement";
import { enregistrerDon } from "../../src/donnees/dons";
import { deciderAnnulationFinance, demanderAnnulationFinance } from "../../src/donnees/operations";
import { approuverAnnulation, demanderAnnulation, encaisser } from "../../src/donnees/versements";
import { aider, APPAREILS, comme, oublier } from "./application";
import { ok } from "./commun";

const association = { ...ASSOCIATION_DE_DEPART, adresse: "Avenue fictive 1", telephone: "+243 900 000 000" };
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => {
  await semer(env, {
    ...APPAREILS, "parametres/association": association, "categories/physique": { nom: "Membre physique", tarifs: [] }, "projets/p0": { nom: "Projet d'essai" },
    "membres/m1": ficheTest(), "membres/mineur": ficheTest({ dateNaissance: "2015-03-02" }), "membres/inconnu": ficheTest({ dateNaissance: null }), "categories/honneur": { nom: "Membre d'honneur", tarifs: [] },
    "membres/change": ficheTest({ categories: [{ categorieId: "honneur", depuis: "2020-01" }, { categorieId: "physique", depuis: "2026-01" }, { categorieId: "honneur", depuis: "2099-01" }] }),
  });
  oublier();
});

const saisie: SaisieVersement & { montant: number } = { nature: "cotisation", montant: 800, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-10", caisse: "caisse", recu: "electronique", numeroCarnet: null };
const fiche = (id: string) => ({ ...(ficheTest(id === "mineur" ? { dateNaissance: "2015-03-02" } : id === "inconnu" ? { dateNaissance: null } : {}) as unknown as Membre), id });
const mois = [{ mois: "2026-12", verseCents: 800, resteCents: 0, tolere: false }];
function detail(id = "m1", o: Partial<typeof saisie> = {}, resteAdhesion = 0, par = "comptable"): DetailDeVersement {
  const v = preparerVersements({ ...saisie, ...o }, id, resteAdhesion, 0, { recuId: "x", numero: "x", encaissePar: "x", encaisseParNom: par, codePublic: "" });
  return detailDeVersement(fiche(id), "Membre physique", v, { parts: mois, resteCents: 200 }, association, aujourdhui());
}
const copie = async (code: string) => (await getDoc(doc(en(env, null), "recus_publics", code))).data()!;
const publie = (code: string) => vi.waitFor(async () => { const c = await copie(code); expect(c.detail).toBeTruthy(); return c; }, 5000);

test("le détail d'un versement suit le reçu, et se lit sans compte", async () => {
  const r = encaisser(comme(env, "comptable"), "m1", saisie, 0, 0, null, null, detail()); await ok();
  const c = await publie(r.codePublic);
  expect(c.detail).toMatchObject({ initiales: false, nom: "ESSAI", prenom: "Nadine", membre: "A-000001", categorie: "Membre physique", caisse: "caisse", cents: 800, surplusCents: 0, par: "comptable", fondation: { lieu: "Kindu", adresse: "Avenue fictive 1", telephone: "+243 900 000 000" } });
  // Ni téléphone, ni adresse, ni naissance du membre.
  expect(JSON.stringify(c)).not.toMatch(/Exemple|1994/);
});

test("le surplus d'une adhésion et la saisie au nom d'une autre personne", async () => {
  const o = { nature: "adhesion" as const };
  const r = encaisser(aider(env, "comptable"), "m1", { ...saisie, ...o }, 500, 0, null, null, detail("m1", o, 500)); await ok();
  expect((await publie(r.codePublic)).detail).toMatchObject({ objet: "adhesion", cents: 500, surplusCents: 300, par: "comptable" });
});

test("mineur ou âge inconnu : les initiales seulement", async () => {
  for (const id of ["mineur", "inconnu"]) {
    const r = encaisser(comme(env, "comptable"), id, saisie, 0, 0, null, null); await ok();
    const ref = doc(en(env, "comptable"), "recus_publics", r.codePublic);
    const f = fiche(id);
    await refuse(updateDoc(ref, { detail: { ...detail(id), initiales: false, nom: f.nom, postnom: f.postnom, prenom: f.prenom, sexe: f.sexe } }));
    await refuse(updateDoc(ref, { detail: { ...detail(id), nom: f.nom } }));
    await accepte(updateDoc(ref, { detail: detail(id) }));
    expect((await copie(r.codePublic)).detail).toMatchObject({ nom: "E", postnom: "K", prenom: "N", sexe: "" });
  }
});

test("une copie fausse est refusée, quel que soit le champ", async () => {
  const r = encaisser(comme(env, "comptable"), "m1", saisie, 0, 0, null, null); await ok();
  const ref = (uid: string | null) => doc(en(env, uid), "recus_publics", r.codePublic);
  const bon = detail();
  const faux: Record<string, unknown> = {
    nom: "AUTRE", postnom: "X", prenom: "X", sexe: "Masculin", type: "groupe", membre: "A-000002", annee: 2020, categorie: "Membre d'honneur", rang: 1, objet: "adhesion", caisse: "banque", taux: 1, cents: 900,
    surplusCents: 5, par: "directeur", fondation: { ...bon.fondation, telephone: "+243 900 000 001" }, mois: "texte", resteCents: -1, moisCourant: "x", telephone: "+243 900 000 002",
  };
  for (const [k, v] of Object.entries(faux)) await refuse(updateDoc(ref("comptable"), { detail: { ...bon, [k]: v } }));
  for (const uid of [null, "comptable2", "directeur", "admin", "technique"]) await refuse(updateDoc(ref(uid), { detail: bon }));
  await refuse(updateDoc(ref("comptable"), { detail: bon, montant: 900 }));
  await refuse(setDoc(ref("comptable"), { ...(await copie(r.codePublic)), detail: { ...bon, nom: "AUTRE" } }));
  await accepte(updateDoc(ref("comptable"), { detail: bon }));
  // Une seule fois : la copie ne se corrige pas ensuite.
  await refuse(updateDoc(ref("comptable"), { detail: { ...bon, resteCents: 0 } }));
});

test("la catégorie publiée est celle du mois, ni l'ancienne ni celle prévue", async () => {
  const r = encaisser(comme(env, "comptable"), "change", saisie, 0, 0, null, null); await ok();
  const ref = doc(en(env, "comptable"), "recus_publics", r.codePublic);
  for (const rang of [0, 2]) await refuse(updateDoc(ref, { detail: { ...detail("change"), rang, categorie: "Membre d'honneur" } }));
  await accepte(updateDoc(ref, { detail: { ...detail("change"), rang: 1 } }));
});

test("un ancien reçu garde la page courte", async () => {
  const r = encaisser(comme(env, "comptable"), "m1", saisie, 0, 0, null, null); await ok();
  await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore() as never, "versements", r.recuId), { creeLe: new Date(Date.now() - 2 * 86400000) }));
  await refuse(updateDoc(doc(en(env, "comptable"), "recus_publics", r.codePublic), { detail: detail() }));
});

test("l'annulation efface le détail", async () => {
  const r = encaisser(comme(env, "comptable"), "m1", saisie, 0, 0, null, null, detail()); await ok();
  await publie(r.codePublic);
  demanderAnnulation(comme(env, "comptable"), r.versements[0]!, "Erreur", 1); await ok();
  approuverAnnulation(comme(env, "directeur"), r.versements[0]!, { rang: 1, demandeePar: "comptable" }, null); await ok();
  expect(await copie(r.codePublic)).toEqual({ numero: r.numero, date: saisie.date, montant: 800, devise: "USD", annule: true });
  await refuse(updateDoc(doc(en(env, "comptable"), "recus_publics", r.codePublic), { detail: detail() }));
});

const don = { donateur: "nouveau", donateurId: "", nom: "Association d'essai", telephone: "+243 900 000 003", email: "", adresse: "Rue secrète", nature: "argent", date: "2026-12-10", projetId: "p0", montant: 280000, devise: "CDF", taux: 2800, tauxConfirme: true,
  compte: "caisse_cdf", description: "", durable: false, emplacement: "", detenteur: "", etat: "Bon" } satisfies SaisieDon;
const publication = { association, projet: "Projet d'essai" };

test("don en argent, don d'un bien et donateur anonyme", async () => {
  const a = enregistrerDon(comme(env, "comptable"), don, null, null, publication).don; await ok();
  const c = await publie(a.codePublic);
  expect(c.detail).toMatchObject({ donateur: "Association d'essai", compte: "caisse_cdf", projet: "Projet d'essai", bien: "", par: "comptable" });
  expect(JSON.stringify(c)).not.toMatch(/Rue secrète|000 003/);
  const b = enregistrerDon(aider(env, "comptable"), { ...don, nature: "nature", devise: "USD", montant: 25000, description: "Ordinateur portable", durable: true, emplacement: "Bureau", detenteur: "Secrétariat", projetId: "", donateur: "anonyme" }, null, null, { association, projet: "" }); await ok();
  expect((await publie(b.don.codePublic)).detail).toMatchObject({ donateur: "", compte: null, description: "Ordinateur portable", bien: b.bien!.numero, etat: "Bon", projet: "", par: "comptable" });
});

test("don : une copie fausse est refusée, l'annulation efface le détail", async () => {
  const d = enregistrerDon(comme(env, "comptable"), { ...don, donateur: "anonyme" }, null, null).don; await ok();
  const ref = doc(en(env, "comptable"), "recus_publics", d.codePublic);
  const bon = detailDeDon(d, null, "Projet d'essai", association);
  for (const [k, v] of Object.entries({ donateur: "Association d'essai", compte: "banque_cdf", taux: 1, cents: 1, description: "X", projet: "Autre", bien: "A-000009", etat: "Bon", par: "directeur", fondation: {}, telephone: "x" })) await refuse(updateDoc(ref, { detail: { ...bon, [k]: v } }));
  await refuse(updateDoc(doc(en(env, "directeur"), "recus_publics", d.codePublic), { detail: bon }));
  await accepte(updateDoc(ref, { detail: bon }));
  demanderAnnulationFinance(comme(env, "comptable"), "dons", d.id, "don", "Erreur", 1); await ok();
  deciderAnnulationFinance(comme(env, "directeur"), { id: d.id, cible: "dons", rang: 1, demandeePar: "comptable" }, true, d.codePublic); await ok();
  expect(await copie(d.codePublic)).toMatchObject({ annule: true, don: "argent" });
  expect(await copie(d.codePublic)).not.toHaveProperty("detail");
});
