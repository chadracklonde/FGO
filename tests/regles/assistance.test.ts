import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, ficheTest, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import { AGENT_VIDE, type Agent } from "../../src/domaine/agents";
import type { CarteMembre } from "../../src/domaine/carte";
import type { Membre } from "../../src/domaine/membre";
import { ajouterMois, aujourdhui, moisDe } from "../../src/domaine/mois";
import type { Paie } from "../../src/domaine/paie";
import { agir, definirAssistance } from "../../src/donnees/assistance";
import { enregistrerSceau, enregistrerSignature, lireImages, noterImpression, validerCarte } from "../../src/donnees/cartes";
import { saisirDepense } from "../../src/donnees/depenses";
import { modifierMembre } from "../../src/donnees/membres";
import { deciderAnnulationFinance, demanderAnnulationFinance } from "../../src/donnees/operations";
import { envoyerPaie, payerPaie } from "../../src/donnees/paie";
import { preparerCarteService, validerCarteService } from "../../src/donnees/service";
import { ajouterSouche, signalerEcart, verifierRecu } from "../../src/donnees/souches";
import { approuverAnnulation, demanderAnnulation, encaisser, refuserAnnulation, type RecuEmis } from "../../src/donnees/versements";
import { aider, APPAREILS, comme, oublier, refusees } from "./application";
import { objetDepense, objetPaie, trancher } from "./decisions";

const image = "data:image/webp;base64,AAAA";
const code = "c".repeat(32);
const agent: Agent = { ...AGENT_VIDE, id: "a1", matricule: "A-000001", nom: "ESSAI", prenom: "Nadine", fonction: "Secrétaire", service: "Administration", adresse: "Avenue fictive", debut: "2026-01-01", creePar: "admin" };
const { id: _, ...ficheAgent } = agent;
let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => {
  await semer(env, {
    ...APPAREILS, "membres/m1": ficheTest(), "agents/a1": ficheAgent,
    "cartes_membres/c1": { membreId: "m1", active: true }, [`cartes_membres/${code}`]: { membreId: "m1", active: true, delivreeLe: "2026-12-01" }, [`cartes/${code}`]: { numero: "A-000001", nom: "ESSAI", active: true },
    "rubriques/loyer": { nom: "Loyer", sens: "depense", active: true }, "rubriques/remuneration": { nom: "Rémunérations", sens: "depense", active: true },
  });
  oublier();
});
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);
const lire = async (chemin: string, uid = "admin") => (await getDoc(doc(en(env, uid), chemin))).data();

const verser = (u: Parameters<typeof encaisser>[0], o: object = {}, souche: string | null = null, carte: Parameters<typeof encaisser>[6] = null) =>
  encaisser(u, "m1", { nature: "cotisation", montant: 800, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-10", caisse: "caisse", recu: "electronique", numeroCarnet: null, ...o }, 0, 0, souche, carte);
const manuel = { recu: "manuel", numeroCarnet: "12" };
const carnet = (r: RecuEmis, par: string) => ({ recuId: r.recuId, numeroCarnet: "12", par, photo: true });
const carte: CarteMembre = { code, membreId: "m1", active: true, delivreeLe: "2026-12-01" };

test("le super admin n'encaisse qu'au nom d'une personne qui en a le droit ; le reçu porte ce nom, la base garde l'auteur", async () => {
  verser(comme(env, "admin")); await non();
  for (const uid of ["directeur", "secretaire", "lecteur", "expire", "inactif"]) { verser(aider(env, uid)); await non(); }
  const r = verser(aider(env, "comptable")); await ok();
  expect(r.versements[0]).toMatchObject({ encaissePar: "admin", encaisseParNom: "comptable" });
  const v = (await lire(`versements/${r.recuId}`))!;
  expect(v).toMatchObject({ encaissePar: "admin", encaisseParNom: "comptable", pour: "comptable" });
  expect(await lire(`assistances/${v.assistance}`, "lecteur")).toMatchObject({ par: "admin", pour: "comptable", pourNom: "comptable", motif: "Téléphone en panne", action: "versement", objet: `versements/${r.recuId}`, portee: "membres", propre: false });
  expect(await lire(`journal/${v.assistance}`)).toMatchObject({ auteur: "admin", action: "versement" });
  verser(aider(env, "remplacant")); await ok();
  verser(aider(env, "ca")); await non();
});

test("le plus gros encaissement passe aussi au nom d'une autre personne", async () => {
  encaisser(aider(env, "remplacant"), "m1", { nature: "adhesion", montant: 800, devise: "USD", taux: 2800, tauxConfirme: true, date: "2026-12-10", caisse: "caisse", recu: "manuel", numeroCarnet: "12" }, 200, 0, image,
    { code, copie: { numero: "A-000001", nom: "ESSAI", active: true, historique: [], resteCents: 0, resteAu: "2026-12-10" } as never });
  await ok();
});

test("une assistance se crée avec sa ligne de journal, par le super admin, et ne sert qu'une fois", async () => {
  const poser = (uid: string, o: object = {}, journal: object | null = {}) => {
    const db = en(env, uid);
    const b = writeBatch(db);
    if (journal) b.set(doc(db, "journal/j1"), { auteur: uid, action: "versement", objet: "versements/v1", date: serverTimestamp(), ...(uid === "admin" ? { motif: "Panne" } : {}), ...journal });
    b.set(doc(db, "assistances/j1"), { par: uid, pour: "comptable", pourNom: "comptable", motif: "Panne", action: "versement", objet: "versements/v1", portee: "membres", propre: false, le: serverTimestamp(), ...o });
    return b.commit();
  };
  await refuse(poser("comptable"));
  await refuse(poser("directeur", { par: "admin" }));
  await refuse(poser("admin", {}, null));
  for (const o of [{ motif: "" }, { motif: "x".repeat(201) }, { pour: "admin", pourNom: "admin" }, { pour: "absent" }, { pourNom: "Autre" }, { par: "comptable" }, { motif: "Autre motif" }, { objet: "versements/v2" }, { portee: "agents" }, { propre: "oui" }]) await refuse(poser("admin", o));
  await accepte(poser("admin"));
  await refuse(updateDoc(doc(en(env, "admin"), "assistances/j1"), { motif: "Autre" }));
  // Une ancienne assistance ne couvre pas une nouvelle action.
  await semer(env, { "assistances/vieille": { par: "admin", pour: "directeur", propre: false }, [`cartes_membres/${code}`]: { membreId: "m1", active: true } });
  await refuse(setDoc(doc(en(env, "admin"), `validations_cartes/${code}`), { par: "admin", le: serverTimestamp(), absenceDirecteur: false, nom: "directeur", fonction: "Directeur exécutif", pour: "directeur", assistance: "vieille" }));
});

test("une autre personne que le super admin n'agit au nom de personne", async () => {
  const u = comme(env, "comptable");
  definirAssistance("comptable", { pour: comme(env, "ca"), motif: "x" });
  comme(env, "comptable");
  definirAssistance("comptable", { pour: { ...u, uid: "ca", nom: "ca" }, motif: "x" });
  verser(u); await non();
});

test("qui lit les assistances : chacun pour les fiches et les reçus, le super admin pour tout", async () => {
  await semer(env, Object.fromEntries(["membres", "finances", "agents", "admin"].map((portee) => [`assistances/${portee}`, { portee }])));
  const lister = (uid: string, portee: string) => getDocs(query(collection(en(env, uid), "assistances"), where("portee", "==", portee)));
  for (const uid of ["lecteur", "secretaire", "comptable"]) await accepte(lister(uid, "membres"));
  for (const [uid, portee] of [["secretaire", "finances"], ["ca", "agents"], ["directeur", "admin"], ["inactif", "membres"]] as const) await refuse(lister(uid, portee));
  for (const [uid, portee] of [["ca", "finances"], ["comptable", "agents"]] as const) await accepte(lister(uid, portee));
  await refuse(getDocs(collection(en(env, "comptable"), "assistances")));
  await accepte(getDocs(collection(en(env, "admin"), "assistances")));
});

test("vérifier : au nom du directeur ou du secrétaire général, même son propre encaissement, qui est alors marqué", async () => {
  const r = verser(comme(env, "comptable"), manuel, image); await ok();
  verifierRecu(comme(env, "admin"), carnet(r, "comptable")); await non();
  verifierRecu(aider(env, "comptable2"), carnet(r, "comptable")); await non();
  verifierRecu(aider(env, "sg"), carnet(r, "comptable")); await ok();
  const v = (await lire(`verifications/${r.recuId}`))!;
  expect(v).toMatchObject({ par: "admin", pour: "sg", absenceDirecteur: true });
  expect((await lire(`assistances/${v.assistance}`))!.propre).toBe(false);

  const sien = verser(aider(env, "comptable"), { ...manuel, numeroCarnet: "13" }, image); await ok();
  signalerEcart(aider(env, "directeur"), { ...carnet(sien, "admin"), numeroCarnet: "13" }, 700); await ok();
  const e = (await lire(`ecarts/${sien.recuId}`))!;
  expect((await lire(`assistances/${e.assistance}`))!.propre).toBe(true);
});

test("la personne au nom de qui un versement a été encaissé ne le vérifie pas", async () => {
  // La personne remplaçait le comptable, puis est passée à la direction.
  const changer = (role: string, remplacantJusquau: string | null) => env.withSecurityRulesDisabled(async (c) => { await updateDoc(doc(c.firestore() as never, "utilisateurs/directeur"), { role, remplacantJusquau }); });
  await changer("secretaire", "2099-12-31");
  const r = verser(aider(env, "directeur", { role: "secretaire", remplacantJusquau: "2099-12-31" }), manuel, image); await ok();
  await changer("directeur", null);
  verifierRecu(comme(env, "directeur"), carnet(r, "admin")); await non();
  verifierRecu(aider(env, "directeur"), carnet(r, "admin")); await non();
  verifierRecu(comme(env, "sg"), carnet(r, "admin")); await ok();
});

test("le super admin ajoute la photo de souche d'une autre personne", async () => {
  const r = verser(comme(env, "comptable"), manuel); await ok();
  ajouterSouche(comme(env, "comptable2"), { ...carnet(r, "comptable"), photo: false }, image); await non();
  ajouterSouche(comme(env, "admin"), { ...carnet(r, "comptable"), photo: false }, image); await ok();
});

test("annulation d'un reçu : demandée, refusée puis approuvée au nom des personnes qui en ont le droit", async () => {
  const r = verser(comme(env, "comptable")); await ok();
  const v = r.versements[0]!;
  demanderAnnulation(comme(env, "admin"), v, "Erreur", 1); await non();
  demanderAnnulation(aider(env, "directeur"), v, "Erreur", 1); await non();
  demanderAnnulation(aider(env, "comptable"), v, "Erreur", 1); await ok();
  const demande = { demandeePar: "admin", pour: "comptable", rang: 1 };
  expect(await lire(`annulations/${r.recuId}`)).toMatchObject({ ...demande, demandeeParNom: "comptable" });
  approuverAnnulation(comme(env, "admin"), v, demande, null); await non();
  refuserAnnulation(aider(env, "directeur"), v, demande); await ok();
  demanderAnnulation(comme(env, "comptable"), v, "Erreur", 2); await ok();
  approuverAnnulation(aider(env, "directeur"), v, { demandeePar: "comptable", rang: 2 }, null); await ok();
  const a = (await lire(`approbations/${r.recuId}`))!;
  expect(a).toMatchObject({ par: "admin", pour: "directeur", absenceDirecteur: false });
});

test("la carte porte le nom, le titre et la signature de la personne assistée, jamais ceux du super admin", async () => {
  await accepte(enregistrerSignature(comme(env, "sg"), image, "Secrétaire général"));
  await refuse(enregistrerSignature(comme(env, "admin"), image, "Super administrateur"));
  await accepte(enregistrerSceau(comme(env, "directeur"), image));
  validerCarte(comme(env, "admin"), carte, "A-000001", "Directeur exécutif"); await non();
  validerCarte(aider(env, "comptable"), carte, "A-000001", "Comptable"); await non();
  validerCarte(aider(env, "sg"), carte, "A-000001", "Directeur exécutif"); await non();
  validerCarte(aider(env, "sg"), carte, "A-000001", "Secrétaire général"); await ok();
  const v = (await lire(`validations_cartes/${code}`))!;
  expect(v).toMatchObject({ par: "admin", pour: "sg", nom: "sg", fonction: "Secrétaire général", absenceDirecteur: true });
  for (const uid of ["admin", "sg"]) { comme(env, uid); expect(await lireImages(v)).toEqual({ signature: image, sceau: image, nom: "sg", fonction: "Secrétaire général" }); }
  noterImpression(comme(env, "directeur"), carte, "A-000001", true, true); await non();
  noterImpression(comme(env, "sg"), carte, "A-000001", true, true); await ok();
  noterImpression(comme(env, "admin"), carte, "A-000001", true, true); await ok();
  await accepte(getDoc(doc(en(env, null), `cartes/${code}`)));
});

test("carte de service : même règle", async () => {
  const c = preparerCarteService(comme(env, "secretaire"), agent, image, "2026-12-01", "2027-12-01"); await ok();
  validerCarteService(comme(env, "admin"), c, "Directeur exécutif"); await non();
  validerCarteService(aider(env, "directeur"), c, "Directeur exécutif"); await ok();
  expect(await lire(`validations_service/${c.code}`)).toMatchObject({ par: "admin", pour: "directeur", nom: "directeur" });
});

test("exemption : au nom du directeur, avec d'autres changements de la fiche s'il y en a", async () => {
  const m = { id: "m1", ...ficheTest() } as unknown as Membre;
  const mois = moisDe(aujourdhui());
  const exemptions = [{ de: mois, a: ajouterMois(mois, 2) }];
  modifierMembre(comme(env, "admin").uid, m, { exemptions }); await non();
  modifierMembre(aider(env, "sg").uid, m, { exemptions }); await non();
  modifierMembre(aider(env, "directeur").uid, m, { exemptions, telephone: "2" }); await ok();
  modifierMembre(comme(env, "directeur").uid, { ...m, exemptions }, { exemptions: [] }); await ok();
  modifierMembre(comme(env, "admin").uid, m, { telephone: "3" }); await ok();
  await refuse(updateDoc(doc(en(env, "secretaire"), "membres/m1"), { pour: "sg" }));
  await refuse(updateDoc(doc(en(env, "secretaire"), "membres/m1"), { assistance: deleteField() }));
});

test("une modification qui change toute la fiche, sa photo et sa carte passe", async () => {
  await semer(env, { ...APPAREILS, "membres/m1": ficheTest(), "parametres/association": { miseEnService: "2026-06-01" }, "categories/honneur": { nom: "Honneur", active: true }, [`cartes_membres/${code}`]: { membreId: "m1", active: true }, [`cartes/${code}`]: { numero: "A-000001", nom: "ESSAI", active: true } });
  oublier();
  const m = { id: "m1", ...ficheTest() } as unknown as Membre;
  const mois = moisDe(aujourdhui());
  modifierMembre(aider(env, "directeur").uid, m, {
    nom: "AUTRE", postnom: "B", prenom: "C", telephone: "+243 900 000 001", adresse: "Rue fictive", email: "c@exemple.org", profession: "x", dateNaissance: "1990-01-01", situations: ["Autre"],
    statut: "suspendu", sansCotisation: [...m.sansCotisation, { de: mois, a: null }], categories: [...m.categories, { categorieId: "honneur", depuis: ajouterMois(mois, 1) }],
    exemptions: [{ de: mois, a: ajouterMois(mois, 2) }], ancien: true, dateAdhesion: "2026-01-10", adhesionCents: 300, reprises: [{ type: "adhesion", cents: 300, date: "2026-01-10" }], premierMoisDu: "2026-02",
  }, { photo: image, carte: { code, avant: { numero: "A-000001", nom: "ESSAI", active: true }, apres: { numero: "A-000001", nom: "AUTRE", active: false } } });
  await ok();
  expect(await lire("membres/m1")).toMatchObject({ nom: "AUTRE", statut: "suspendu", ancien: true, pour: "directeur" });
  expect(await lire(`cartes/${code}`)).toMatchObject({ nom: "AUTRE", active: false });
  // Le retour du membre, avec une nouvelle catégorie et une adhésion corrigée.
  const suspendu = { ...m, ...(await lire("membres/m1")) } as Membre;
  modifierMembre(aider(env, "directeur").uid, suspendu, {
    nom: "ESSAI", statut: "actif", sansCotisation: [{ de: mois, a: mois }], categories: [...m.categories, { categorieId: "honneur", depuis: ajouterMois(mois, 2) }],
    exemptions: [], dateAdhesion: "2026-02-10", adhesionCents: 400, reprises: [{ type: "adhesion", cents: 400, date: "2026-02-10" }], premierMoisDu: "2026-03",
  }, { photo: image });
  await ok();
  expect(await lire("membres/m1")).toMatchObject({ nom: "ESSAI", statut: "actif", adhesionCents: 400, exemptions: [] });
});

const saisie = { rubrique: "loyer", libelle: "Loyer", beneficiaire: "", montant: 20000, devise: "USD" as const, taux: 2800, tauxConfirme: true, date: "2026-12-01" };
test("dépense : saisie et décidée au nom d'une personne, y compris ce que le super admin a saisi", async () => {
  saisirDepense(comme(env, "admin"), saisie, image); await non();
  const d = saisirDepense(aider(env, "comptable"), saisie, image); await ok();
  expect(d).toMatchObject({ saisiPar: "admin", saisiParNom: "comptable", pour: "comptable" });
  trancher(comme(env, "admin"), objetDepense(d)); await non();
  trancher(aider(env, "comptable"), objetDepense(d)); await non();
  trancher(comme(env, "comptable"), objetDepense(d)); await non();
  trancher(aider(env, "directeur"), objetDepense(d)); await ok();
  const x = (await lire(`decisions_depenses/${d.id}`, "lecteur"))!;
  expect(x).toMatchObject({ par: "admin", parNom: "directeur", pour: "directeur" });
  expect(await lire(`assistances/${x.assistance}`, "lecteur")).toMatchObject({ propre: true, portee: "finances" });
});

test("annulation dans les finances : demande et décision au nom d'une personne", async () => {
  const d = saisirDepense(comme(env, "comptable"), saisie, image); await ok();
  demanderAnnulationFinance(comme(env, "admin"), "depenses", d.id, "Loyer", "Erreur", 1); await non();
  demanderAnnulationFinance(aider(env, "comptable2"), "depenses", d.id, "Loyer", "Erreur", 1); await ok();
  const demande = { id: d.id, cible: "depenses" as const, rang: 1, demandeePar: "admin", pour: "comptable2" };
  deciderAnnulationFinance(comme(env, "admin"), demande, true); await non();
  deciderAnnulationFinance(aider(env, "sg"), demande, true); await ok();
});

test("paie : préparée, approuvée au nom du secrétaire général, puis payée", async () => {
  const lignes = { a1: { matricule: "X", nom: "Essai", fonction: "Agent", elements: [{ nature: "salaire" as const, libelle: "Salaire", montant: 10000, devise: "USD" as const }], net: { USD: 10000, CDF: 0 } } };
  const payer = (p: Paie) => payerPaie(comme(env, "comptable"), p, { comptes: { USD: "caisse_usd", CDF: "caisse_cdf" }, taux: 2800, date: "2026-12-01" });
  envoyerPaie(comme(env, "admin"), "2026-11", 1, lignes, null); await non();
  const p = envoyerPaie(aider(env, "comptable"), "2026-11", 1, lignes, null); await ok();
  expect(p).toMatchObject({ prepareePar: "admin", prepareeParNom: "comptable", pour: "comptable" });
  trancher(comme(env, "admin"), objetPaie(p)); await non();
  trancher(aider(env, "comptable"), objetPaie(p)); await non();
  trancher(comme(env, "comptable"), objetPaie(p)); await non();
  trancher(aider(env, "sg"), objetPaie(p)); await ok();
  payer(p); await ok();
});

test("agir : une action qui demande un nom attend le choix d'une personne qui en a le droit", () => {
  const faire = vi.fn();
  const estDirecteur = (x: { role: string }) => x.role === "directeur";
  agir(comme(env, "directeur"), () => false, faire);
  expect(faire).toHaveBeenCalledTimes(1);
  agir(comme(env, "admin"), estDirecteur, faire);
  agir(aider(env, "sg"), estDirecteur, faire);
  expect(faire).toHaveBeenCalledTimes(1);
  agir(aider(env, "directeur"), estDirecteur, faire);
  expect(faire).toHaveBeenCalledTimes(2);
});
