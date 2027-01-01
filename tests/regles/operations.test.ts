import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ficheTest, lotDeVersement, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { SaisieDepense } from "../../src/domaine/depenses";
import { payerDepense, saisirDepense } from "../../src/donnees/depenses";
import { deciderAnnulationFinance, demanderAnnulationFinance, enregistrerMouvement, enregistrerRecette } from "../../src/donnees/operations";
import { APPAREILS, comme, oublier, refusees } from "./application";
import { objetDepense, trancher } from "./decisions";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => {
  await semer(env, { ...APPAREILS, "membres/m1": ficheTest(), "rubriques/loyer": { nom: "Loyer", sens: "depense", active: true }, "rubriques/autre_recette": { nom: "Autres recettes", sens: "recette", active: true }, "rubriques/cotisation": { nom: "Cotisations", sens: "recette", active: true } });
  oublier();
});
const image = "data:image/webp;base64,AAAA";
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);

const r = { rubrique: "autre_recette", libelle: "Recette fictive", compte: "caisse_cdf" as const, montant: 14000, devise: "CDF" as const, taux: 2800, tauxConfirme: true, date: "2026-12-01" };
const m = { de: "caisse_usd" as const, vers: "caisse_cdf" as const, montantDe: 333, montantVers: 9500, taux: 0, date: "2026-12-01", libelle: "" };
const recette = (uid: string, o = {}) => enregistrerRecette(comme(env, uid), { ...r, ...o });
const mouvement = (uid: string, o = {}) => enregistrerMouvement(comme(env, uid), { ...m, ...o });
const demander = (uid: string, cible: Parameters<typeof demanderAnnulationFinance>[1], id: string, rang = 1, motif = "Erreur de saisie") => demanderAnnulationFinance(comme(env, uid), cible, id, "essai", motif, rang);
const decider = (uid: string, cible: Parameters<typeof demanderAnnulationFinance>[1], id: string, oui = true, rang = 1) => deciderAnnulationFinance(comme(env, uid), { id, cible, rang, demandeePar: "" }, oui);

test("les autres recettes : saisies par les finances, jamais sous une rubrique de cotisation", async () => {
  for (const uid of ["comptable", "admin"]) { recette(uid); await ok(); }
  for (const uid of ["secretaire", "directeur", "lecteur", "ca", "tresorier", "president", "technique"]) { recette(uid); await non(); }
  for (const o of [{ rubrique: "cotisation" }, { rubrique: "loyer" }, { compte: "caisse_usd" }, { date: "2099-01-01" }, { libelle: "" }]) { recette("comptable", o); await non(); }
});

test("le versement du lot 1 passe toujours, avec sa recette", async () => {
  await accepte(lotDeVersement(en(env, "comptable"), "comptable", { serie: "E" }).commit());
});

test("change et virement entre deux comptes", async () => {
  mouvement("comptable"); await ok();
  mouvement("comptable", { de: "caisse_cdf", vers: "banque_usd", montantDe: 280000, montantVers: 10000 }); await ok();
  mouvement("comptable", { vers: "banque_usd", montantDe: 500, montantVers: 500, taux: 2800 }); await ok();
  mouvement("comptable", { vers: "banque_usd", montantDe: 500, montantVers: 400, taux: 2800 }); await non();
  mouvement("comptable", { vers: "caisse_usd", montantDe: 500, montantVers: 500, taux: 2800 }); await non();
  mouvement("directeur"); await non();
  const db = en(env, "comptable");
  const id = (await getDocs(collection(db, "mouvements"))).docs[0]!.id;
  await refuse(updateDoc(doc(db, `mouvements/${id}`), { montantDe: 1 }));
  await refuse(deleteDoc(doc(db, `mouvements/${id}`)));
  await refuse(getDocs(collection(en(env, "secretaire"), "mouvements")));
});

test("annulation : demandée, refusée, refaite, approuvée par une autre personne", async () => {
  const id = recette("comptable"); await ok();
  decider("directeur", "ecritures", id); await non();
  demander("comptable", "ecritures", id, 1, " "); await non();
  demander("secretaire", "ecritures", id); await non();
  demander("comptable", "ecritures", id); await ok();
  demander("comptable", "ecritures", id, 2); await non();
  for (const uid of ["comptable", "comptable2", "admin", "ca"]) { decider(uid, "ecritures", id); await non(); }
  decider("directeur", "ecritures", id, false); await ok();
  decider("directeur", "ecritures", id); await non();
  demander("comptable", "ecritures", id, 2); await ok();
  await refuse(setDoc(doc(en(env, "sg"), `decisions_finances/${id}`), { approuve: true, rang: 2, par: "sg", le: 1, absenceDirecteur: false }));
  decider("sg", "ecritures", id, true, 2); await ok();
  demander("comptable", "ecritures", id, 3); await non();
  decider("directeur", "ecritures", id, false, 2); await non();
});

test("une recette de cotisation s'annule par son reçu, un paiement par sa dépense", async () => {
  await accepte(lotDeVersement(en(env, "comptable"), "comptable", { serie: "E" }).commit());
  demander("comptable", "ecritures", "v1"); await non();
  demander("comptable", "ecritures", "absente"); await non();
  const s: SaisieDepense & { montant: number } = { rubrique: "loyer", libelle: "Loyer", beneficiaire: "", montant: 200, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-01" };
  const d = saisirDepense(comme(env, "comptable"), s, image); await ok();
  trancher(comme(env, "directeur"), objetDepense(d)); await ok();
  const payer = () => payerDepense(comme(env, "admin"), d, { compte: "caisse_usd", taux: 2800, tauxConfirme: true, date: "2026-12-02" });
  demander("comptable", "depenses", d.id); await ok();
  decider("directeur", "depenses", d.id); await ok();
  payer(); await non();
});

test("un paiement ne s'annule pas sans sa dépense", async () => {
  const s: SaisieDepense & { montant: number } = { rubrique: "loyer", libelle: "Loyer", beneficiaire: "", montant: 200, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-01" };
  const d = saisirDepense(comme(env, "comptable"), s, image); await ok();
  demander("comptable", "ecritures", d.id); await non();
  demander("comptable", "depenses", d.id); await ok();
});

test("qui a demandé une annulation ne la décide pas, même après un changement de rôle", async () => {
  await semer(env, { ...APPAREILS, "demandes_finances/e1": { cible: "ecritures", motif: "Erreur", demandeePar: "directeur", demandeeParNom: "D", le: 1, rang: 1 } });
  decider("directeur", "ecritures", "e1"); await non();
  decider("sg", "ecritures", "e1"); await ok();
});
