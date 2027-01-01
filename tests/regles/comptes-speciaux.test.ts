import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, disableNetwork, doc, enableNetwork, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { CompteId } from "../../src/domaine/comptes";
import { sommesBloquees, type CompteSpecial, type Virement } from "../../src/domaine/comptes-speciaux";
import type { Depense } from "../../src/domaine/depenses";
import { demanderReversement, demanderVirement, executerVirement, fermerCompte, ouvrirCompte, recetteDirecte, renommerCompte } from "../../src/donnees/comptes-speciaux";
import { payerDepense, saisirDepense } from "../../src/donnees/depenses";
import { cloturer } from "../../src/donnees/finances";
import { enregistrerMouvement, enregistrerRecette } from "../../src/donnees/operations";
import { aider, APPAREILS, comme, oublier } from "./application";
import { lectures, non, ok } from "./commun";
import { objetDepense, trancher } from "./decisions";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => {
  await semer(env, { ...APPAREILS, "projets/p1": { nom: "Projet essai" }, "projets/p2": { nom: "Autre projet" }, "rubriques/activite": { nom: "Activités", sens: "depense", active: true }, "rubriques/autre_recette": { nom: "Autres recettes", sens: "recette", active: true } });
  oublier();
});
const image = "data:image/webp;base64,AAAA";
const { lire, lisent } = lectures(() => env);
const ouvrirEn = (uid: string, o: Partial<Parameters<typeof ouvrirCompte>[1]> = {}) => ouvrirCompte(comme(env, uid), { nom: "Fonds essai", lieu: "banque", devise: "USD", projetId: null, ...o });
const objet = (id: string) => ({ genre: "comptes_speciaux" as const, id, nom: "demande", auteur: "comptable" });
const deciderCompte = (uid: string, id: string, oui = true, motif?: string) => trancher(comme(env, uid), objet(id), oui, motif);
const virement = async (id: string) => (await lire<Virement>("virements")).find((v) => v.id === id)!;
const deciderVirement = async (uid: string, id: string, oui = true) => {
  const v = await virement(id);
  trancher(comme(env, uid), { genre: "virements", id, nom: "demande", auteur: v.par, executer: executerVirement(v) }, oui);
};
async function ouvert(o: Parameters<typeof ouvrirEn>[1] = {}): Promise<CompteId> {
  const id = ouvrirEn("comptable", o); await ok();
  deciderCompte("directeur", id); await ok();
  return id;
}
const recette = { rubrique: "autre_recette", libelle: "Versement essai", montant: 10000, devise: "USD" as const, taux: 2800, tauxConfirme: true, date: "2026-12-01" };

test("le comptable demande l'ouverture, le Directeur exécutif ou le Secrétaire général décide", async () => {
  for (const uid of ["directeur", "secretaire", "tresorier", "president", "lecteur"]) { ouvrirEn(uid); await non(); }
  const id = ouvrirEn("comptable"); await ok();
  for (const uid of ["comptable", "tresorier", "president"]) { deciderCompte(uid, id); await non(); }
  deciderCompte("directeur", id, false, " "); await non();
  deciderCompte("sg", id); await ok();
  deciderCompte("directeur", id, false); await non();
  for (const nom of ["comptes_speciaux", "decisions_comptes", "virements", "decisions_virements", "pieces_recettes", "noms_comptes"]) await lisent(nom, ["admin", "ca", "lecteur", "comptable", "directeur", "sg", "president", "tresorier", "technique"]);
});

test("aucune écriture avant l'approbation, ni après un rejet ou une fermeture", async () => {
  const id = ouvrirEn("comptable"); await ok();
  const essayer = () => recetteDirecte(comme(env, "comptable"), { ...recette, compte: id }, image);
  essayer(); await non();
  deciderCompte("directeur", id, false); await ok();
  essayer(); await non();
  const b = await ouvert();
  recetteDirecte(comme(env, "comptable"), { ...recette, compte: b }, image); await ok();
  await fermerCompte(comme(env, "comptable"), { id: b, nom: "" });
  recetteDirecte(comme(env, "comptable"), { ...recette, compte: b }, image); await non();
  await expect(fermerCompte(comme(env, "comptable"), { id: b, nom: "" })).rejects.toThrow();
  await expect(fermerCompte(comme(env, "comptable"), { id, nom: "" })).rejects.toThrow();
});

test("deux comptes ne portent pas le même nom, même saisis sur deux appareils", async () => {
  const a = ouvrirEn("comptable"); await ok();
  ouvrirEn("comptable2", { nom: "FONDS  essai" }); await non();
  ouvrirEn("comptable2", { nom: "Banque, dollars" }); await non();
  const b = ouvrirEn("comptable2", { nom: "Second fonds" }); await ok();
  renommerCompte(comme(env, "comptable"), { id: b, nom: "" }, "Fonds essai"); await non();
  renommerCompte(comme(env, "comptable"), { id: b, nom: "" }, "SECOND fonds"); await ok();
  renommerCompte(comme(env, "directeur"), { id: b, nom: "" }, "Autre"); await non();
  // Le nom quitté et celui d'un compte rejeté redeviennent libres.
  renommerCompte(comme(env, "comptable"), { id: a, nom: "" }, "Fonds nouveau"); await ok();
  const c = ouvrirEn("comptable"); await ok();
  deciderCompte("directeur", c, false); await ok();
  ouvrirEn("comptable"); await ok();
  await refuse(updateDoc(doc(en(env, "comptable"), "comptes_speciaux", a), { projetId: "p1" }));
  await refuse(deleteDoc(doc(en(env, "comptable"), "comptes_speciaux", a)));
});

test("recette directe : sans approbation, mais avec son justificatif", async () => {
  const id = await ouvert();
  const r = recetteDirecte(comme(env, "comptable"), { ...recette, compte: id }, image); await ok();
  await accepte(getDoc(doc(en(env, "tresorier"), "pieces_recettes", r)));
  enregistrerRecette(comme(env, "comptable"), { ...recette, compte: id }); await non();
  recetteDirecte(comme(env, "comptable"), { ...recette, compte: id, libelle: " " }, image); await non();
  recetteDirecte(comme(env, "comptable"), { ...recette, compte: id, devise: "CDF", montant: 28000 }, image); await non();
  recetteDirecte(comme(env, "directeur"), { ...recette, compte: id }, image); await non();
});

test("virement : demandé par le comptable, exécuté avec l'approbation du Directeur exécutif", async () => {
  const id = await ouvert();
  const demander = (uid: string, o = {}) => demanderVirement(comme(env, uid), { de: "banque_usd", vers: id, montant: 5000, taux: 2800, ...o });
  for (const o of [{ de: "banque_cdf" }, { de: id }, { vers: "caisse_usd" }, { montant: 0 }]) { demander("comptable", o); await non(); }
  demander("directeur"); await non();
  // Le change ordinaire ne touche pas un compte spécial.
  enregistrerMouvement(comme(env, "comptable"), { de: "banque_usd", vers: id, montantDe: 500, montantVers: 500, taux: 2800, date: "2026-12-01", libelle: "" }); await non();
  const v = demander("comptable"); await ok();
  await refuse(setDoc(doc(en(env, "directeur"), "decisions_virements", v), { approuve: true, motif: "", qualite: "directeur", par: "directeur", parNom: "directeur", le: serverTimestamp() }));
  await deciderVirement("comptable", v); await non();
  await deciderVirement("president", v); await non();
  await deciderVirement("directeur", v); await ok();
  expect(await lire("mouvements")).toMatchObject([{ id: v, de: "banque_usd", vers: id, montantDe: 5000, montantVers: 5000, saisiPar: "comptable" }]);
  await deciderVirement("sg", v); await non();
  const w = demander("comptable"); await ok();
  await deciderVirement("sg", w, false); await ok();
  expect(await lire("mouvements")).toHaveLength(1);
});

const reverser = (uid: string, de: CompteId, o: Partial<Parameters<typeof demanderReversement>[1]> = {}, piece: string | null = null) =>
  demanderReversement(comme(env, uid), { de, vers: "banque_usd", montant: 5000, taux: 2800, motif: "Reste du fonds", accord: "", projetId: null, ...o }, piece);

test("reversement : demandé par le comptable avec un motif, exécuté avec l'approbation du Directeur exécutif", async () => {
  const id = await ouvert();
  for (const o of [{ vers: "banque_cdf" as const }, { vers: id }, { montant: 0 }, { motif: " " }, { projetId: "p1" }]) { reverser("comptable", id, o); await non(); }
  for (const uid of ["directeur", "tresorier", "president", "projets"]) { reverser(uid, id); await non(); }
  // Une alimentation ne se fait pas passer pour un reversement.
  reverser("comptable", "banque_usd", { vers: id }); await non();
  const v = reverser("comptable", id); await ok();
  for (const uid of ["comptable", "president", "tresorier"]) { await deciderVirement(uid, v); await non(); }
  await deciderVirement("directeur", v); await ok();
  expect(await lire("mouvements")).toMatchObject([{ id: v, de: id, vers: "banque_usd", montantDe: 5000, montantVers: 5000, libelle: "Reversement : Reste du fonds" }]);
  expect(await lire("ecritures")).toEqual([]);
  const w = reverser("comptable", id, {}, image); await ok();
  await accepte(getDoc(doc(en(env, "directeur"), "pieces_virements", w)));
  await refuse(getDoc(doc(en(env, "projets"), "pieces_virements", w)));
  await deciderVirement("sg", w, false); await ok();
  expect(await lire("mouvements")).toHaveLength(1);
});

test("depuis le compte d'un projet, l'accord du bailleur est joint ou mentionné", async () => {
  const id = await ouvert({ projetId: "p1" });
  reverser("comptable", id, { projetId: "p1" }); await non();
  reverser("comptable", id, { accord: "Lettre" }); await non();
  reverser("comptable", id, { projetId: "p1" }, image); await ok();
  const v = reverser("comptable", id, { projetId: "p1", accord: "Lettre du 10 décembre" }); await ok();
  await deciderVirement("directeur", v); await ok();
  const libre = reverser("comptable", await ouvert({ nom: "Fonds libre" })); await ok();
  await deciderVirement("sg", libre); await ok();
  // Le chargé des projets ne lit que le reversement de ce compte.
  const p = en(env, "projets");
  expect((await accepte(getDocs(query(collection(p, "mouvements"), where("projetId", ">", ""))))).docs.map((d) => d.id)).toEqual([v]);
  await refuse(getDocs(collection(p, "mouvements")));
  await refuse(getDoc(doc(p, "mouvements", libre)));
});

test("un reversement ne s'approuve plus depuis un compte fermé ; le super administrateur agit au nom de chacun", async () => {
  const id = await ouvert();
  reverser("admin", id); await non();
  const v = demanderReversement(aider(env, "comptable"), { de: id, vers: "banque_usd", montant: 5000, taux: 2800, motif: "Reste", accord: "", projetId: null }, null); await ok();
  trancher(aider(env, "directeur"), { genre: "virements", id: v, nom: "demande", auteur: "admin", executer: executerVirement(await virement(v)) }); await ok();
  const w = reverser("comptable", id); await ok();
  await fermerCompte(comme(env, "comptable"), { id, nom: "" });
  await deciderVirement("directeur", w); await non();
  await deciderVirement("directeur", w, false); await ok();
  reverser("comptable", id); await non();
});

test("hors ligne, le reversement et sa pièce partent au retour du réseau ; la somme reste bloquée", async () => {
  const id = await ouvert({ projetId: "p1" });
  const u = comme(env, "comptable");
  const { db: base } = await import("../../src/donnees/firebase");
  await disableNetwork(base);
  const v = demanderReversement(u, { de: id, vers: "banque_usd", montant: 5000, taux: 2800, motif: "Reste", accord: "", projetId: "p1" }, image);
  const local = await getDoc(doc(base, "virements", v));
  expect(sommesBloquees([{ ...(local.data() as Virement), id: v }], []).get(id)).toBe(5000);
  expect(await lire("virements")).toEqual([]);
  await enableNetwork(base);
  await ok();
  expect(sommesBloquees(await lire<Virement>("virements"), []).get(id)).toBe(5000);
  expect(await lire("pieces_virements")).toMatchObject([{ id: v, image }]);
});

test("un virement ne s'approuve plus vers un compte fermé", async () => {
  const id = await ouvert();
  const v = demanderVirement(comme(env, "comptable"), { de: "banque_usd", vers: id, montant: 5000, taux: 2800 }); await ok();
  await fermerCompte(comme(env, "comptable"), { id, nom: "" });
  await deciderVirement("directeur", v); await non();
  await deciderVirement("directeur", v, false); await ok();
});

test("hors ligne, la demande bloque la somme sur l'appareil, puis partout à l'envoi", async () => {
  const id = await ouvert();
  const u = comme(env, "comptable");
  const { db: base } = await import("../../src/donnees/firebase");
  await disableNetwork(base);
  const v = demanderVirement(u, { de: "banque_usd", vers: id, montant: 5000, taux: 2800 });
  const local = await getDoc(doc(base, "virements", v));
  expect(local.metadata.hasPendingWrites).toBe(true);
  expect(sommesBloquees([{ ...(local.data() as Virement), id: v }], []).get("banque_usd")).toBe(5000);
  expect(await lire("virements")).toEqual([]);
  await enableNetwork(base);
  await ok();
  expect(sommesBloquees(await lire<Virement>("virements"), await lire("decisions_virements")).get("banque_usd")).toBe(5000);
});

test("deux virements concurrents : chacun n'est décidé qu'une fois ; le solde reste vérifié par l'application", async () => {
  const id = await ouvert();
  const a = demanderVirement(comme(env, "comptable"), { de: "banque_usd", vers: id, montant: 8000, taux: 2800 }); await ok();
  const b = demanderVirement(comme(env, "comptable2"), { de: "banque_usd", vers: id, montant: 8000, taux: 2800 }); await ok();
  expect(sommesBloquees(await lire<Virement>("virements"), []).get("banque_usd")).toBe(16000);
  await deciderVirement("directeur", a); await ok();
  await deciderVirement("sg", a); await non();
  // Limite connue : les règles ne savent pas additionner des écritures. Elles laissent passer le second, que l'application bloque.
  await deciderVirement("sg", b); await ok();
});

test("un compte lié à un projet ne paie que ce projet", async () => {
  const lie = await ouvert({ nom: "Fonds lié", projetId: "p1" });
  const libre = await ouvert({ nom: "Fonds libre" });
  const depense = async (projetId?: string): Promise<Depense> => {
    const d = saisirDepense(comme(env, "comptable"), { rubrique: "activite", libelle: "Achat essai", beneficiaire: "", date: "2026-12-01", montant: 1000, devise: "USD", taux: 2800, tauxConfirme: true, ...(projetId ? { projetId } : {}) }, image); await ok();
    trancher(comme(env, "directeur"), objetDepense(d)); await ok();
    return d;
  };
  const payer = (d: Depense, compte: CompteId) => payerDepense(comme(env, "comptable"), d, { compte, taux: 2800, tauxConfirme: true, date: "2026-12-02" });
  const [un, deux, sans] = [await depense("p1"), await depense("p2"), await depense()];
  payer(deux, lie); await non();
  payer(sans, lie); await non();
  payer(un, lie); await ok();
  payer(deux, libre); await ok();
  payer(sans, libre); await ok();
});

test("la clôture garde les soldes des comptes spéciaux", async () => {
  const id = await ouvert();
  const six = { caisse_usd: 0, caisse_cdf: 0, banque_usd: 0, banque_cdf: 0, mobile_usd: 0, mobile_cdf: 0 };
  await cloturer(comme(env, "comptable"), 2025, { ...six, [id]: 500 } as Record<CompteId, number>, 2800, []);
  expect(await lire("exercices")).toMatchObject([{ soldes: { [id]: 500 } }]);
  await expect(cloturer(comme(env, "comptable"), 2024, { [id]: 500 } as Record<CompteId, number>, 2800, [])).rejects.toThrow();
});

test("le super administrateur agit au nom du comptable puis du Directeur exécutif", async () => {
  ouvrirEn("admin"); await non();
  const id = ouvrirCompte(aider(env, "comptable"), { nom: "Fonds essai", lieu: "banque", devise: "USD", projetId: null }); await ok();
  expect((await lire<CompteSpecial>("comptes_speciaux"))[0]).toMatchObject({ parNom: "comptable", pour: "comptable" });
  trancher(aider(env, "directeur"), { ...objet(id), auteur: "admin" }); await ok();
});
