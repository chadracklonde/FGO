import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { accepte, en, lotTrace, ouvrir, refuse, semer } from "./outils";

vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
import type { Acte, ProcesVerbal } from "../../src/domaine/conseil";
import type { Courrier } from "../../src/domaine/courrier";
import type { Activite, DemandeDeFinancement, Indicateur, Projet } from "../../src/domaine/projets";
import type { Rapport } from "../../src/domaine/rapports";
import type { Accompagnement, Aide, Beneficiaire, DossierInscrit, DossierSensible, StatistiquesSociales } from "../../src/domaine/social";
import { PARTS } from "../../src/donnees/administration";
import { enregistrerActe, enregistrerPv, joindreCopie, validerActe } from "../../src/donnees/conseil";
import { archiver, archiverCourrier, inscrireCourrier, marquerTraite } from "../../src/donnees/courrier";
import { saisirDepense } from "../../src/donnees/depenses";
import { ajouterMesure, demanderFinancement, enregistrerActivite, enregistrerIndicateur, enregistrerProjet, recevoirRapport, transmettreRapport, validerActivite, type SaisieProjet } from "../../src/donnees/projets";
import { ajouterNoteSensible, ajouterSuivi, cloreDossier, enregistrerActiviteSociale, enregistrerAide, joindrePieceDAide, enregistrerAssociationFeminine, enregistrerBeneficiaire, creerDossier, ouvrirDossier, publierStatistiques, remettreAide, validerActiviteSociale } from "../../src/donnees/social";
import { aider, APPAREILS, comme, oublier, refusees } from "./application";
import { aviser, objetDepense, trancher } from "./decisions";

let env: RulesTestEnvironment;
beforeAll(async () => { env = await ouvrir(); });
afterAll(() => env.cleanup());
beforeEach(async () => { await semer(env, { ...APPAREILS, "rubriques/assistance": { nom: "Aide sociale", sens: "depense", active: true }, "projets/p0": { nom: "Projet d'essai" } }); oublier(); });
const ok = async () => expect(await refusees()).toEqual([]);
const non = async () => expect(await refusees()).toHaveLength(1);
const image = "data:image/webp;base64,AAAA";
const date = "2026-12-10";
/** Documents tels que le serveur les garde. */
async function lire<T>(nom: string): Promise<T[]> {
  let r: T[] = [];
  await env.withSecurityRulesDisabled(async (c) => { r = (await getDocs(collection(c.firestore() as never, nom))).docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T); });
  return r;
}
const dernier = async <T,>(nom: string) => (await lire<T>(nom)).at(-1)!;
const TOUS = ["admin", "ca", "lecteur", "secretaire", "comptable", "directeur", "sg", "president", "tresorier", "projets", "genre", "technique"];
async function lisent(nom: string, permis: string[]) {
  for (const uid of TOUS) await (permis.includes(uid) ? accepte : refuse)(getDocs(collection(en(env, uid), nom))).catch((e: unknown) => { throw new Error(`${uid}, ${nom}`, { cause: e }); });
}

// --- Projets

const projet: SaisieProjet = { nom: "Scolarité", objectif: "", responsable: "Chargé des projets", debut: "2026-01-01", fin: null, etat: "en_cours", budget: [{ libelle: "Frais", cents: 5000 }], bilan: "" };

test("seul le chargé des projets crée et modifie un projet", async () => {
  for (const uid of ["directeur", "president", "comptable", "tresorier", "genre", "secretaire", "technique"]) { enregistrerProjet(comme(env, uid), projet); await non(); }
  enregistrerProjet(comme(env, "projets"), projet); await ok();
  const p = (await lire<Projet>("projets")).find((x) => x.nom === "Scolarité")!;
  enregistrerProjet(comme(env, "projets"), { ...projet, etat: "termine", bilan: "Atteint" }, p); await ok();
  enregistrerProjet(comme(env, "admin"), projet, p); await ok();
  await lisent("projets", TOUS.filter((x) => !["secretaire", "ca", "lecteur"].includes(x)));
});

test("le Directeur exécutif valide les activités, le secrétaire général en son absence ; une activité renvoyée repart corrigée", async () => {
  const saisie = { projetId: "p0", titre: "Visite", date, lieu: "", compteRendu: "" };
  enregistrerActivite(comme(env, "directeur"), saisie); await non();
  enregistrerActivite(comme(env, "projets"), saisie); await ok();
  let a = await dernier<Activite>("activites");
  enregistrerActivite(comme(env, "projets"), saisie, a); await non();
  for (const uid of ["projets", "president", "comptable", "admin"]) { validerActivite(comme(env, uid), a, true, "", "directeur"); await non(); }
  validerActivite(comme(env, "directeur"), a, false, "", "directeur"); await non();
  validerActivite(comme(env, "directeur"), a, false, "Compte rendu absent", "directeur"); await ok();
  validerActivite(comme(env, "directeur"), a, true, "", "directeur"); await non();
  enregistrerActivite(comme(env, "projets"), { ...saisie, compteRendu: "Fait" }, a); await ok();
  a = await dernier<Activite>("activites");
  validerActivite(comme(env, "sg"), a, true, "", "absence"); await ok();
  enregistrerActivite(comme(env, "projets"), saisie, a); await non();
});

test("indicateurs et résultats : le chargé des projets seulement", async () => {
  enregistrerIndicateur(comme(env, "projets"), { projetId: "p0", nom: "Enfants inscrits", unite: "", cible: 60 }); await ok();
  const i = await dernier<Indicateur>("indicateurs");
  ajouterMesure(comme(env, "projets"), i, { date, valeur: 42 }); await ok();
  ajouterMesure(comme(env, "projets"), { ...i, projetId: "autre" }, { date, valeur: 42 }); await non();
  ajouterMesure(comme(env, "directeur"), i, { date, valeur: 42 }); await non();
});

test("une demande de financement suit le circuit des dépenses", async () => {
  const s = { projetId: "p0", devise: "USD" as const, taux: null, objet: "Minerval" };
  demanderFinancement(comme(env, "comptable"), { ...s, montant: 1000 }); await non();
  demanderFinancement(comme(env, "projets"), { ...s, montant: 30000 }); await ok();
  const objet = (d: DemandeDeFinancement) => ({ genre: "demandes_financement" as const, id: d.id, nom: d.objet, auteur: d.par });
  const petite = await dernier<DemandeDeFinancement>("demandes_financement");
  trancher(comme(env, "president"), objet(petite)); await non();
  trancher(comme(env, "directeur"), objet(petite)); await ok();
  demanderFinancement(comme(env, "projets"), { ...s, montant: 30001 }); await ok();
  const grande = (await lire<DemandeDeFinancement>("demandes_financement")).find((x) => x.montant === 30001)!;
  trancher(comme(env, "directeur"), objet(grande)); await non();
  aviser(comme(env, "directeur"), objet(grande)); await ok();
  trancher(comme(env, "projets"), objet(grande)); await non();
  trancher(comme(env, "president"), objet(grande)); await ok();
  const francs = { ...s, devise: "CDF" as const };
  demanderFinancement(comme(env, "projets"), { ...francs, montant: 840000, taux: 2800 }); await ok();
  demanderFinancement(comme(env, "projets"), { ...francs, montant: 840001, taux: 2300 }); await ok();
  const trouver = async (m: number) => objet((await lire<DemandeDeFinancement>("demandes_financement")).find((x) => x.montant === m)!);
  trancher(comme(env, "directeur"), await trouver(840001)); await non();
  trancher(comme(env, "directeur"), await trouver(840000)); await ok();
  await refuse(setDoc(doc(en(env, "projets"), "demandes_financement/faux"), { projetId: "p0", montant: 840000, devise: "CDF", taux: 2800, cents: 100, objet: "Essai", par: "projets", parNom: "projets", le: serverTimestamp() }));
});

test("le chargé des projets suit les dépenses de ses projets, sans voir les autres", async () => {
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore() as never;
    for (const nom of ["depenses", "ecritures"]) { await setDoc(doc(db, nom, "avec"), { projetId: "p0", cents: 1 }); await setDoc(doc(db, nom, "sans"), { cents: 1 }); }
    await setDoc(doc(db, "depenses", "aide"), { aide: true });
  });
  const db = en(env, "projets");
  for (const nom of ["depenses", "ecritures"]) {
    expect((await accepte(getDocs(query(collection(db, nom), where(...PARTS.projets))))).size).toBe(1);
    await refuse(getDocs(collection(db, nom)));
    await refuse(getDoc(doc(db, nom, "sans")));
  }
  await accepte(getDocs(collection(db, "decisions_depenses")));
  const g = en(env, "genre");
  await accepte(getDocs(query(collection(g, "depenses"), where(...PARTS.aides))));
  await refuse(getDocs(collection(g, "depenses")));
});

test("rapports : chacun le sien ; le Directeur accuse réception, le trésorier vérifie", async () => {
  const r = { periode: "Année 2026", texte: "Résultats", chiffres: { "Budget prévu": "50,00 $" } };
  transmettreRapport(comme(env, "projets"), { ...r, type: "social", projetId: null }); await non();
  transmettreRapport(comme(env, "genre"), { ...r, type: "projet", projetId: "p0" }); await non();
  transmettreRapport(comme(env, "genre"), { ...r, type: "social", projetId: null }); await ok();
  transmettreRapport(comme(env, "projets"), { ...r, type: "projet", projetId: "p0" }); await ok();
  const [un] = await lire<Rapport>("rapports");
  recevoirRapport(comme(env, "president"), un!, "president"); await non();
  recevoirRapport(comme(env, "directeur"), un!, "directeur"); await ok();
  await refuse(updateDoc(doc(en(env, "genre"), "rapports", un!.id), { texte: "autre" }));
  for (const uid of ["projets", "genre"]) {
    await accepte(getDocs(query(collection(en(env, uid), "controles"), where(...PARTS.rapports))));
    await refuse(getDocs(collection(en(env, uid), "controles")));
  }
});

test("la liste des dépenses part avec le rapport, ne change plus et reste fermée à la chargée genre", async () => {
  const r = { type: "projet" as const, projetId: "p0", periode: "Année 2026", texte: "Résultats", chiffres: {} };
  const liste = { cents: 700, lignes: [{ date, libelle: "Cahiers", beneficiaire: "", montant: 700, devise: "USD" as const, taux: 2800, cents: 700, compte: "Caisse, dollars", justificatif: true }] };
  transmettreRapport(comme(env, "projets"), r, liste); await ok();
  transmettreRapport(comme(env, "admin"), r, liste); await ok();
  const [un] = await lire<Rapport>("depenses_rapports");
  await refuse(updateDoc(doc(en(env, "projets"), "depenses_rapports", un!.id), { cents: 1 }));
  await refuse(setDoc(doc(en(env, "projets"), "depenses_rapports/seule"), liste));
  transmettreRapport(comme(env, "genre"), { ...r, type: "social", projetId: null }, liste); await non();
  await lisent("depenses_rapports", TOUS.filter((x) => x !== "genre" && x !== "secretaire"));
});

// --- Bénéficiaires

const fiche = { nom: "Exemple", situation: "Autre", dateNaissance: null, sexe: "" as const, adresse: "", telephone: "", associationId: null, membreId: null, besoins: "" };
const beneficiaire = async () => { enregistrerBeneficiaire(comme(env, "genre"), fiche); await ok(); return dernier<Beneficiaire>("beneficiaires"); };
const SOCIAL = ["admin", "technique", "genre", "directeur"];

test("les noms des bénéficiaires restent à la chargée genre, au Directeur exécutif et à l'administration", async () => {
  const b = await beneficiaire();
  for (const uid of ["president", "sg", "comptable", "projets", "secretaire"]) { enregistrerBeneficiaire(comme(env, uid), fiche); await non(); }
  enregistrerBeneficiaire(comme(env, "directeur"), { ...fiche, besoins: "Semences" }, b); await ok();
  ajouterSuivi(comme(env, "genre"), b, date, "Visite"); await ok();
  enregistrerAssociationFeminine(comme(env, "genre"), { nom: "Essai", membres: 12, activite: "", referente: "", telephone: "", active: true }); await ok();
  for (const nom of ["beneficiaires", "suivis", "associations_feminines", "accompagnements", "formations", "validations_sociales", "decharges"]) await lisent(nom, SOCIAL);
  await lisent("pieces_aides", [...SOCIAL, "comptable"]);
  await lisent("aides", [...SOCIAL, "comptable"]);
});

test("le justificatif d'une aide se joint tant que la dépense n'est pas demandée", async () => {
  const b = await beneficiaire();
  const s = { beneficiaireId: b.id, numero: b.numero, date, nature: "soins" as const, detail: "", montant: 4000, devise: "USD" as const, projetId: null, enDon: false };
  enregistrerAide(comme(env, "genre"), { ...s, enDon: true }, image); await non();
  enregistrerAide(comme(env, "genre"), s, image); await ok();
  const a = await dernier<Aide>("aides");
  joindrePieceDAide(comme(env, "comptable"), a, image); await non();
  joindrePieceDAide(comme(env, "genre"), a, image); await ok();
  saisirDepense(comme(env, "comptable"), { rubrique: "assistance", libelle: "Aide", beneficiaire: b.numero, montant: 4000, devise: "USD", taux: 2800, tauxConfirme: true, date }, image, { aide: a.id }); await ok();
  joindrePieceDAide(comme(env, "genre"), a, image); await non();
});

test("une aide se remet après l'approbation de sa dépense, avec la décharge", async () => {
  const b = await beneficiaire();
  const s = { beneficiaireId: b.id, numero: b.numero, date, nature: "scolarite" as const, detail: "", montant: 6000, devise: "USD" as const, projetId: null, enDon: false };
  enregistrerAide(comme(env, "genre"), { ...s, numero: "X-000009" }); await non();
  enregistrerAide(comme(env, "genre"), s); await ok();
  const a = await dernier<Aide>("aides");
  remettreAide(comme(env, "genre"), a, date, image); await non();
  const demande = (montant: number) => saisirDepense(comme(env, "comptable"), { rubrique: "assistance", libelle: "Aide", beneficiaire: b.numero, montant, devise: "USD", taux: 2800, tauxConfirme: true, date }, image, { aide: a.id });
  demande(7000); await non();
  const d = demande(6000); await ok();
  remettreAide(comme(env, "genre"), a, date, image); await non();
  trancher(comme(env, "directeur"), objetDepense(d)); await ok();
  await refuse(updateDoc(doc(en(env, "genre"), "aides", a.id), { remiseLe: date }));
  remettreAide(comme(env, "genre"), a, date, image); await ok();
  enregistrerAide(comme(env, "genre"), { ...s, nature: "vivres", enDon: true }); await ok();
  remettreAide(comme(env, "genre"), (await lire<Aide>("aides")).find((x) => x.enDon)!, date, image); await ok();
});

test("le Directeur exécutif valide les activités de la chargée genre, et lui seul", async () => {
  const s = { associationId: null, type: "reunion" as const, date, participantes: 12, compteRendu: "" };
  enregistrerActiviteSociale(comme(env, "directeur"), "accompagnements", s); await non();
  enregistrerActiviteSociale(comme(env, "genre"), "accompagnements", s); await ok();
  let a = await dernier<Accompagnement>("accompagnements");
  for (const uid of ["genre", "sg", "president", "projets", "admin"]) { validerActiviteSociale(comme(env, uid), "accompagnements", a, true, ""); await non(); }
  validerActiviteSociale(comme(env, "directeur"), "formations", a, true, ""); await non();
  validerActiviteSociale(comme(env, "directeur"), "accompagnements", a, false, ""); await non();
  validerActiviteSociale(comme(env, "directeur"), "accompagnements", a, false, "Nombre à revoir"); await ok();
  enregistrerActiviteSociale(comme(env, "genre"), "accompagnements", { ...s, participantes: 11 }, a); await ok();
  a = await dernier<Accompagnement>("accompagnements");
  validerActiviteSociale(aider(env, "directeur"), "accompagnements", a, true, ""); await ok();
  enregistrerActiviteSociale(comme(env, "genre"), "accompagnements", s, a); await non();
  enregistrerActiviteSociale(comme(env, "genre"), "formations", { theme: "Droits", type: "sensibilisation", date, lieu: "", femmes: 30, hommes: 10 }); await ok();
});

test("dossiers sensibles : deux profils, ni le Président ni le super administrateur", async () => {
  const s = { type: "enfant" as const, nom: "Enfant fictif", motif: "Scolarité", tuteur: "", ouvertLe: date };
  for (const uid of ["admin", "president", "sg", "projets"]) await refuse(creerDossier(comme(env, uid), s));
  await refuse(creerDossier(aider(env, "genre"), s));
  await accepte(creerDossier(comme(env, "genre"), s));
  const [d] = await lire<DossierInscrit>("registre_dossiers");
  // Le registre donne de quoi lister et compter, sans nom ni motif. Un dossier ne se lit qu'un par un.
  expect(d).toEqual({ id: d!.id, numero: d!.numero, type: "enfant", ouvertLe: date, closLe: null });
  await lisent("registre_dossiers", ["genre", "directeur"]);
  await lisent("dossiers_sensibles", []);
  for (const uid of ["admin", "technique", "president", "sg", "ca"]) await refuse(getDoc(doc(en(env, uid), "dossiers_sensibles", d!.id)));
  for (const uid of ["admin", "president"]) await refuse(ouvrirDossier(comme(env, uid), d!));
  const directeur = comme(env, "directeur");
  expect(await ouvrirDossier(directeur, d!)).toMatchObject({ nom: "Enfant fictif", motif: "Scolarité", notes: [] });
  await accepte(ajouterNoteSensible(directeur, d!, { date, texte: "Visite", parNom: "directeur" }));
  await accepte(ajouterNoteSensible(comme(env, "genre"), d!, { date, texte: "Suite", parNom: "genre" }));
  expect((await dernier<DossierSensible>("dossiers_sensibles")).notes).toHaveLength(2);
  const genre = en(env, "genre");
  await refuse(updateDoc(doc(genre, "dossiers_sensibles", d!.id), { notes: [] }));
  // Le registre et le dossier se closent ensemble.
  await refuse(updateDoc(doc(genre, "dossiers_sensibles", d!.id), { closLe: date }));
  await refuse(updateDoc(doc(genre, "registre_dossiers", d!.id), { closLe: date }));
  await refuse(updateDoc(doc(genre, "registre_dossiers", d!.id), { nom: "Enfant fictif" }));
  await accepte(cloreDossier(comme(env, "genre"), d!, date));
  await accepte(cloreDossier(comme(env, "directeur"), d!, null));
  const admin = en(env, "admin");
  await refuse(lotTrace(admin).update(doc(admin, "dossiers_sensibles", d!.id), { closLe: null }).commit());
  // Le journal, lu par l'administration, ne cite que le numéro.
  const lignes = JSON.stringify((await lire<{ objet: string }>("journal")).filter((l) => l.objet.startsWith("dossiers_sensibles")));
  expect(lignes).toContain(d!.numero);
  for (const secret of ["Enfant fictif", "Scolarité", "Visite"]) expect(lignes).not.toContain(secret);
});

test("le Président lit des chiffres, sans pouvoir les écrire", async () => {
  const s: StatistiquesSociales = { annee: 2026, personnes: 1, associations: 1, aides: 1, enfants: 1, familles: 0, dossiersOuverts: 1, femmesAccompagnees: 1, femmesFormees: 1, hommesFormes: 0 };
  comme(env, "genre");
  await accepte(publierStatistiques(s));
  await refuse(setDoc(doc(en(env, "genre"), "statistiques_sociales/2026"), { ...s, nom: "Exemple", le: serverTimestamp() }));
  comme(env, "president");
  await refuse(publierStatistiques(s));
  await lisent("statistiques_sociales", [...SOCIAL, "president", "tresorier", "sg"]);
});

// --- Conseil

test("le secrétaire général tient les procès-verbaux ; la copie signée les fige", async () => {
  const c = { reunion: "conseil" as const, date, presents: "Huit membres", decisions: "Budget adopté" };
  for (const uid of ["president", "directeur", "secretaire", "tresorier", "ca"]) { enregistrerPv(comme(env, uid), "PV-2026-01", c, false); await non(); }
  enregistrerPv(comme(env, "sg"), "PV-2026-01", c, false); await ok();
  enregistrerPv(comme(env, "sg"), "PV-2026-01", { ...c, decisions: "Budget adopté\nSiège loué" }, true); await ok();
  const pv = await dernier<ProcesVerbal>("proces_verbaux");
  await refuse(updateDoc(doc(en(env, "sg"), "proces_verbaux", pv.id), { signe: true, le: serverTimestamp() }));
  joindreCopie(comme(env, "sg"), pv, image); await ok();
  enregistrerPv(comme(env, "sg"), "PV-2026-01", c, true); await non();
  for (const nom of ["proces_verbaux", "copies_conseil"]) await lisent(nom, ["admin", "technique", "president", "tresorier", "sg", "ca", "lecteur"]);
  for (const nom of ["actes", "validations_actes"]) await lisent(nom, ["admin", "technique", "president", "tresorier", "sg", "ca", "lecteur", "directeur"]);
});

test("une décision stratégique se valide par le Président, ou par délégation expresse", async () => {
  const a = { numero: "R-2026-01", titre: "Plan d'action", texte: "", date, strategique: true, pv: null };
  enregistrerActe(comme(env, "president"), a); await non();
  enregistrerActe(comme(env, "sg"), a); await ok();
  enregistrerActe(comme(env, "admin"), { ...a, numero: "R-2026-02" }); await ok();
  enregistrerActe(comme(env, "sg"), { ...a, numero: "R-2026-03", strategique: false }); await ok();
  const actes = Object.fromEntries((await lire<Acte>("actes")).map((x) => [x.numero, x]));
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as never, "delegations/g1"), { pour: "sg", prerogatives: ["decisions"], plafondCents: null, de: "2020-01-01", a: "2099-12-31", retireeLe: null }));
  validerActe(comme(env, "president"), actes["R-2026-03"]!, true, "", { qualite: "president" }); await non();
  for (const uid of ["directeur", "tresorier"]) { validerActe(comme(env, uid), actes["R-2026-01"]!, true, "", { qualite: "president" }); await non(); }
  // Le secrétaire général a saisi la première : sa délégation ne suffit pas.
  validerActe(comme(env, "sg"), actes["R-2026-01"]!, true, "", { qualite: "delegation", delegation: "g1" }); await non();
  validerActe(comme(env, "sg"), actes["R-2026-02"]!, true, "", { qualite: "president" }); await non();
  validerActe(comme(env, "sg"), actes["R-2026-02"]!, true, "", { qualite: "delegation", delegation: "g1" }); await ok();
  validerActe(comme(env, "president"), actes["R-2026-01"]!, false, "", { qualite: "president" }); await non();
  validerActe(comme(env, "president"), actes["R-2026-01"]!, false, "Chiffrer le plan", { qualite: "president" }); await ok();
  validerActe(comme(env, "president"), actes["R-2026-01"]!, true, "", { qualite: "president" }); await non();
});

// --- Courrier et archives

test("le secrétaire administratif tient le courrier et les archives ; un numéro ne sert qu'une fois", async () => {
  const c = { sens: "recu" as const, date, correspondant: "Structure fictive", objet: "Invitation", oriente: "Directeur exécutif" };
  for (const uid of ["sg", "directeur", "president", "comptable"]) { inscrireCourrier(comme(env, uid), "A-2026-001", c, null); await non(); }
  inscrireCourrier(comme(env, "secretaire"), "D-2026-001", c, null); await non();
  inscrireCourrier(comme(env, "secretaire"), "A-2026-001", c, image); await ok();
  inscrireCourrier(comme(env, "secretaire"), "A-2026-001", { ...c, objet: "Autre" }, null); await non();
  const recu = await dernier<Courrier>("courriers");
  archiverCourrier(comme(env, "secretaire"), recu, "COU-001"); await non();
  marquerTraite(comme(env, "secretaire"), recu); await ok();
  archiverCourrier(comme(env, "secretaire"), recu, "COU-001"); await ok();
  archiver(comme(env, "secretaire"), "ADM-001", { titre: "Statuts", classe: "administration", date, lieu: "Armoire 1" }, image); await ok();
  archiver(comme(env, "secretaire"), "ADM-001", { titre: "Autre", classe: "administration", date, lieu: "" }, null); await non();
  for (const nom of ["courriers", "copies_courriers", "archives", "copies_archives"]) await lisent(nom, ["admin", "technique", "president", "sg", "directeur", "secretaire"]);
});
