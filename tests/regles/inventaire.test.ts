import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, lotTrace, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { Achat, Bien } from "../../src/domaine/inventaire";
import { payerDepense, saisirDepense } from "../../src/donnees/depenses";
import { confirmerEnvoi } from "../../src/donnees/envois";
import { cloreInventaire, demanderSortie, inscrireAchat, modifierBien, ouvrirInventaire, pointer } from "../../src/donnees/inventaire";
import { deciderAnnulationFinance, demanderAnnulationFinance } from "../../src/donnees/operations";
import { enregistrerParametre } from "../../src/donnees/reglages";
import { aider, APPAREILS, comme, oublier } from "./application";
import { lectures, non, ok } from "./commun";
import { aviser, objetDepense, trancher } from "./decisions";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
const b1: Bien = { id: "b1", numero: "D-000009", designation: "Table", mode: "achat", origine: "E-000009", date: "2026-03-01", cents: 30000, emplacement: "Bureau", detenteur: "Secrétariat", etat: "Bon", par: "x", parNom: "x", creeLe: 1 };
const b2 = { ...b1, id: "b2", cents: 30001 };
const sansId = ({ id: _, ...b }: Bien) => b;
beforeEach(async () => {
  await semer(env, { ...APPAREILS, "rubriques/fournitures": { nom: "Fournitures", sens: "depense", active: true }, "biens/b1": sansId(b1), "biens/b2": sansId(b2) });
  oublier();
});
const { lire, lisent } = lectures(() => env);
const image = "data:image/webp;base64,AAAA";
const date = "2026-12-10";
const LECTEURS = ["admin", "technique", "president", "tresorier", "sg", "directeur", "comptable", "secretaire"];
const lieu = { emplacement: "Dépôt", detenteur: "Comptable", etat: "Neuf" };
const sortie = { motif: "rebut" as const, datePrevue: "2027-01-10", prix: null, explication: "En panne" };
const objet = (id: string) => ({ genre: "sorties" as const, id, nom: "sortie", auteur: "secretaire" });
const paiement = { compte: "caisse_usd" as const, taux: 2800, tauxConfirme: true, date };
const demander = (montant: number) => saisirDepense(comme(env, "comptable"), { rubrique: "fournitures", libelle: "Imprimante", beneficiaire: "", montant, devise: "USD", taux: 2800, tauxConfirme: true, date }, image);
const achatDe = (d: { id: string; numero: string; libelle: string; cents: number }): Achat => ({ id: d.id, numero: d.numero, libelle: d.libelle, date, cents: d.cents });
const saisie = (id: string) => ({ depenseId: id, designation: "Imprimante", ...lieu });

test("un achat ne s'inscrit qu'à partir d'une dépense approuvée et payée, une seule fois", async () => {
  const d = demander(20000); await ok();
  const achat = achatDe(d);
  const inscrire = async (uid: string, a = achat) => inscrireAchat(comme(env, uid), a, saisie(d.id));
  inscrire("secretaire"); await non();
  trancher(comme(env, "directeur"), objetDepense(d)); await ok();
  inscrire("secretaire"); await non();
  await refuse(setDoc(doc(en(env, "comptable"), "achats", d.id), { numero: d.numero, libelle: d.libelle, date, cents: 20000 }));
  payerDepense(comme(env, "comptable"), d, paiement); await ok();
  for (const uid of ["comptable", "directeur", "president", "technique"]) { inscrire(uid); await non(); }
  inscrire("secretaire", { ...achat, cents: 1 }); await non();
  inscrire("secretaire"); await ok();
  inscrire("secretaire"); await non();
  expect((await lire<Bien>("biens")).find((x) => x.id === d.id)).toMatchObject({ designation: "Imprimante", cents: 20000, mode: "achat", origine: d.numero });
  await lisent("achats", LECTEURS);
});

test("une dépense annulée ne donne pas de bien ; le super administrateur agit au nom du secrétaire", async () => {
  const payer = async () => {
    const d = demander(5000); await ok();
    trancher(comme(env, "directeur"), objetDepense(d)); await ok();
    payerDepense(comme(env, "comptable"), d, paiement); await ok();
    return d;
  };
  const a = await payer();
  demanderAnnulationFinance(comme(env, "comptable"), "depenses", a.id, "x", "Erreur", 1); await ok();
  deciderAnnulationFinance(comme(env, "directeur"), { id: a.id, cible: "depenses", rang: 1, demandeePar: "comptable" }, true); await ok();
  inscrireAchat(comme(env, "secretaire"), achatDe(a), saisie(a.id)); await non();
  const b = await payer();
  inscrireAchat(comme(env, "admin"), achatDe(b), saisie(b.id)); await non();
  inscrireAchat(aider(env, "secretaire"), achatDe(b), saisie(b.id)); await ok();
});

test("le secrétaire administratif déplace un bien sans toucher à sa valeur", async () => {
  modifierBien(comme(env, "secretaire"), b1, lieu); await ok();
  for (const uid of ["comptable", "directeur", "president"]) { modifierBien(comme(env, uid), b1, { ...lieu, etat: "Bon" }); await non(); }
  await refuse(updateDoc(doc(en(env, "secretaire"), "biens/b1"), { cents: 1 }));
  await lisent("biens", LECTEURS);
  // Il sait quels biens viennent d'une opération annulée, sans lire les finances.
  await lisent("decisions_finances", ["admin", "technique", "president", "tresorier", "sg", "directeur", "comptable", "ca", "lecteur", "projets", "secretaire"]);
});

test("sortie dans le seuil : le Directeur exécutif approuve ; après un refus, une nouvelle demande est possible", async () => {
  for (const uid of ["comptable", "directeur", "president"]) { demanderSortie(comme(env, uid), b1, sortie, 1); await non(); }
  demanderSortie(comme(env, "secretaire"), b1, { ...sortie, explication: "" }, 1); await non();
  demanderSortie(comme(env, "secretaire"), { ...b1, cents: 1 }, sortie, 1); await non();
  demanderSortie(comme(env, "secretaire"), b1, { ...sortie, motif: "vente", prix: 5000 }, 1); await ok();
  for (const uid of ["secretaire", "comptable", "tresorier", "president"]) { trancher(comme(env, uid), objet("b1_1")); await non(); }
  demanderSortie(comme(env, "secretaire"), b1, sortie, 2); await non();
  trancher(comme(env, "directeur"), objet("b1_1"), false, ""); await non();
  trancher(comme(env, "directeur"), objet("b1_1"), false); await ok();
  demanderSortie(comme(env, "secretaire"), b1, sortie, 2); await ok();
  trancher(comme(env, "sg"), objet("b1_2")); await ok();
  demanderSortie(comme(env, "secretaire"), b1, sortie, 3); await non();
});

test("sortie au-dessus du seuil : avis du Directeur exécutif, puis décision du Président", async () => {
  demanderSortie(aider(env, "secretaire"), b2, sortie, 1); await ok();
  trancher(comme(env, "directeur"), objet("b2_1")); await non();
  trancher(comme(env, "president"), objet("b2_1")); await non();
  aviser(comme(env, "secretaire"), objet("b2_1")); await non();
  aviser(comme(env, "directeur"), objet("b2_1")); await ok();
  trancher(comme(env, "president"), objet("b2_1")); await ok();
  for (const nom of ["sorties", "avis_sorties", "decisions_sorties"]) await lisent(nom, LECTEURS);
});

test("inventaire annuel : ouvert, coché, puis figé", async () => {
  const annee = new Date(Date.now() + 2 * 3600_000).getUTCFullYear();
  pointer(comme(env, "secretaire"), annee, b1, true); await non();
  ouvrirInventaire(comme(env, "directeur"), annee); await non();
  ouvrirInventaire(comme(env, "secretaire"), annee - 1); await non();
  ouvrirInventaire(comme(env, "secretaire"), annee); await ok();
  pointer(comme(env, "secretaire"), annee, b1, true); await ok();
  pointer(comme(env, "secretaire"), annee, b1, false); await ok();
  pointer(comme(env, "comptable"), annee, b1, true); await non();
  cloreInventaire(comme(env, "directeur"), annee); await non();
  cloreInventaire(comme(env, "secretaire"), annee); await ok();
  pointer(comme(env, "secretaire"), annee, b1, true); await non();
  cloreInventaire(comme(env, "secretaire"), annee); await non();
  for (const nom of ["inventaires", "pointages"]) await lisent(nom, LECTEURS);
});

test("la taille des étiquettes : secrétaire administratif et administration, dans les limites", async () => {
  const regler = (uid: string, o: object) => enregistrerParametre(comme(env, uid).uid, "etiquettes", {}, o);
  for (const uid of ["secretaire", "admin", "technique"]) await accepte(regler(uid, { largeur: 60, hauteur: 40 }));
  for (const uid of ["comptable", "president", "directeur"]) await refuse(regler(uid, { largeur: 60, hauteur: 40 }));
  for (const o of [{ largeur: 29, hauteur: 30 }, { largeur: 50, hauteur: 81 }, { largeur: 50, hauteur: 30, autre: 1 }]) await refuse(regler("secretaire", o));
});

test("envois : comptable et secrétaire confirment les leurs ; la direction consulte", async () => {
  const e = { id: "e1", genre: "annonce" as const, modele: "Réunion", texte: "Bonjour {nom}", canal: "sms" as const };
  for (const uid of ["directeur", "president", "tresorier", "sg", "technique"]) { confirmerEnvoi(comme(env, uid), e, [], "m1"); await non(); }
  confirmerEnvoi(comme(env, "comptable"), e, [], "m1"); await ok();
  confirmerEnvoi(comme(env, "comptable"), e, ["m1"], "m2"); await ok();
  confirmerEnvoi(comme(env, "secretaire"), e, ["m1", "m2"], "m3"); await non();
  await refuse(updateDoc(doc(en(env, "comptable"), "envois/e1"), { confirmes: [] }));
  await refuse(updateDoc(doc(en(env, "comptable"), "envois/e1"), { texte: "Autre" }));
  confirmerEnvoi(comme(env, "secretaire"), { ...e, id: "e2" }, [], "m1"); await ok();
  confirmerEnvoi(comme(env, "admin"), { ...e, id: "e3" }, [], "m1"); await ok();
  const { id: _, ...reste } = e;
  const db = en(env, "admin");
  await refuse(lotTrace(db).set(doc(db, "envois/e4"), { ...reste, confirmes: [], par: "admin", parNom: "x", le: serverTimestamp() }).commit());
  expect(await lire("envois")).toMatchObject([{ confirmes: ["m1", "m2"] }, { confirmes: ["m1"] }, {}]);
  await lisent("envois", ["admin", "technique", "president", "tresorier", "directeur", "comptable", "secretaire"]);
});
