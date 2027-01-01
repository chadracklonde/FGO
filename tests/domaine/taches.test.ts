import { expect, test } from "vitest";
import type { Role, Utilisateur } from "../../src/domaine/roles";
import { badges, completer, lesAvis, lesTaches, texteDuBadge, totalDesTaches, type FichesEtRecus, type Situation, type SourcesDesTaches } from "../../src/domaine/taches";

const JOUR = "2027-01-10", LE = Date.parse("2027-01-09T10:00:00Z"), MAINTENANT = Date.parse("2027-01-10T10:00:00Z");
const compte = (role: Role, uid: string = role): Utilisateur => ({ uid, nom: `Compte ${role}`, email: "a@exemple.org", role, actif: true, remplacantJusquau: null });
const FICHES: FichesEtRecus = { membres: [], versements: [], annulations: [], approbations: [], refus_annulations: [], annules: new Set(), carnets: [], verifications: [], ecarts: [], cartes_membres: [], validations_cartes: [], adhesionSoldee: () => true };
// Les données de ces essais ne portent que les champs lus.
const situation = (role: Role, sources: Record<string, unknown[]> = {}, fiches: Record<string, unknown> = {}): Situation =>
  ({ utilisateur: compte(role), jour: JOUR, seuils: { usd: 30000 }, sources: completer(sources as Partial<SourcesDesTaches>), fiches: { ...FICHES, ...fiches } as FichesEtRecus });
const titres = (s: Situation) => lesTaches(s).map((t) => t.titre);
const textes = (s: Situation, lus = {}) => lesAvis(s, lus, MAINTENANT).map((a) => a.texte);

const signe = (par: string, o = {}) => ({ par, parNom: `Compte ${par}`, le: LE, ...o });
const depense = (o = {}) => ({ id: "d1", numero: "E-000001", libelle: "Achat d'essai", beneficiaire: "", rubrique: "achats", date: "2027-01-08", montant: 6000, devise: "USD", taux: 2800, cents: 6000, saisiPar: "comptable", saisiParNom: "Compte comptable", ...o });
const decision = (id: string, approuve: boolean, qualite: string, o = {}) => ({ id, approuve, motif: approuve ? "" : "pièce illisible", qualite, ...signe({ directeur: "directeur", absence: "secretaire_general", president: "president", delegation: "secretaire_general" }[qualite]!), ...o });
const delegation = (o = {}) => ({ id: "g1", pour: "secretaire_general", pourNom: "", prerogatives: ["depenses"], plafondCents: null, de: "2027-01-01", a: "2027-01-31", motif: "voyage", ...signe("president"), president: "president", retireeLe: null, ...o });

test("une dépense dans le seuil attend le Directeur exécutif, puis le comptable la paie", () => {
  const s = { depenses: [depense()] };
  expect(titres(situation("directeur", s))).toEqual(["Dépense à approuver : « Achat d'essai »"]);
  expect(titres(situation("secretaire_general", s))).toEqual(["Remplacement du Directeur exécutif : dépense à approuver : « Achat d'essai »"]);
  for (const role of ["president", "comptable", "tresorier", "ca_lecture"] as const) expect(titres(situation(role, s)).filter((t) => !t.startsWith("Opération"))).toEqual([]);

  const approuvee = { ...s, decisions_depenses: [decision("d1", true, "directeur")] };
  expect(titres(situation("directeur", approuvee))).toEqual([]);
  expect(titres(situation("secretaire_general", approuvee))).toEqual([]);
  expect(titres(situation("comptable", approuvee))).toEqual(["Dépense approuvée à payer : « Achat d'essai »"]);
  // Déjà dans « À faire » : pas d'avis en double.
  expect(textes(situation("comptable", approuvee))).toEqual([]);
  expect(titres(situation("comptable", { ...approuvee, ecritures: [{ id: "d1", type: "depense" }] }))).toEqual([]);
});

test("une dépense rejetée donne un avis avec le motif, et plus aucune tâche", () => {
  const s = { depenses: [depense()], decisions_depenses: [decision("d1", false, "directeur")] };
  expect(titres(situation("comptable", s))).toEqual([]);
  expect(textes(situation("comptable", s))).toEqual(["Le Directeur exécutif a rejeté votre demande : dépense « Achat d'essai ». Motif : pièce illisible"]);
});

test("au-dessus du seuil : avis du Directeur, puis le Président ou son délégataire", () => {
  const s = { depenses: [depense({ cents: 45000, montant: 45000 })] };
  expect(titres(situation("directeur", s))).toEqual(["Dépense, avis à donner : « Achat d'essai »"]);
  expect(titres(situation("president", s))).toEqual([]);
  const transmise = { ...s, avis_depenses: [{ id: "d1", favorable: true, motif: "", qualite: "directeur", ...signe("directeur") }], delegations: [delegation()] };
  expect(titres(situation("directeur", transmise))).toEqual([]);
  expect(lesTaches(situation("president", transmise))[0]).toMatchObject({ titre: "Dépense à approuver : « Achat d'essai »", module: "/controle", a: "/controle/seuil" });
  expect(titres(situation("secretaire_general", transmise))).toEqual(["Délégation du Président : dépense à approuver : « Achat d'essai »"]);

  const par = (qualite: string) => ({ ...transmise, decisions_depenses: [decision("d1", true, qualite)] });
  expect(textes(situation("directeur", par("president")))).toEqual(["Le Président a approuvé la dépense « Achat d'essai », que vous lui aviez transmise."]);
  expect(textes(situation("president", par("delegation")))).toEqual(["Par votre délégation, le Secrétaire général a approuvé la dépense « Achat d'essai »."]);
  expect(textes(situation("president", par("president")))).toEqual([]);
});

test("le Secrétaire général traite à la place : la tâche quitte le titulaire, qui reçoit un avis", () => {
  const s = { depenses: [depense()], decisions_depenses: [decision("d1", true, "absence")] };
  expect(titres(situation("directeur", s))).toEqual([]);
  expect(textes(situation("directeur", s))).toEqual(["En votre absence, le Secrétaire général a approuvé la dépense « Achat d'essai »."]);
  const recus = { verifications: [1, 2].map((n) => ({ recuId: `r${n}`, par: "secretaire_general", le: LE, absenceDirecteur: true })) };
  expect(textes(situation("directeur", {}, recus))).toEqual(["En votre absence, le Secrétaire général a vérifié 2 reçus manuels le 09/01/2027."]);
});

test("nul ne voit sa propre demande comme une tâche", () =>
  expect(titres(situation("directeur", { depenses: [depense({ saisiPar: "directeur" })] }))).toEqual([]));

test("une dépense annulée n'attend plus personne", () =>
  expect(titres(situation("directeur", { depenses: [depense()], decisions_finances: [{ id: "d1", approuve: true, rang: 1, par: "directeur", le: LE }] }))).toEqual([]));

test("essais 42, 46 et 54 : activité de projet, aide et sortie de bien s'annoncent", () => {
  const activite = { id: "a1", projetId: "p1", titre: "Atelier", date: "2027-01-05", lieu: "", compteRendu: "", rang: 1, ...signe("charge_projets") };
  expect(lesTaches(situation("directeur", { activites: [activite] }))[0]).toMatchObject({ titre: "Activité à valider : « Atelier »", module: "/projets", a: "/projets/fiche?projet=p1" });
  const renvoyee = { activites: [activite], validations_activites: [{ id: "a1", valide: false, motif: "liste absente", rang: 1, qualite: "directeur", ...signe("directeur") }] };
  expect(titres(situation("directeur", renvoyee))).toEqual([]);
  expect(textes(situation("charge_projets", renvoyee))).toEqual(["Votre activité « Atelier » a été renvoyée. Motif : liste absente"]);

  const aide = { id: "d1", beneficiaireId: "b1", numero: "A-000001", date: "2027-01-05", nature: "vivres", detail: "", montant: 6000, devise: "USD", projetId: null, enDon: false, remiseLe: null, ...signe("chargee_genre") };
  expect(titres(situation("comptable", { aides: [aide] }))).toEqual(["Aide à un bénéficiaire, demande de dépense à faire"]);
  expect(titres(situation("comptable", { aides: [aide], depenses: [depense({ aide: true })] }))).toEqual([]);
  expect(titres(situation("chargee_genre", { aides: [aide] }))).toEqual([]);
  expect(lesTaches(situation("chargee_genre", { aides: [aide], decisions_depenses: [decision("d1", true, "directeur")] }))[0]).toMatchObject({ titre: "Aide à remettre", a: "/beneficiaires/fiche?beneficiaire=b1" });

  const sortie = { id: "s1", bienId: "i1", rang: 1, motif: "rebut", datePrevue: "2027-01-20", prix: null, explication: "", cents: 45000, ...signe("secretaire") };
  const s = { biens: [{ id: "i1", numero: "0003", designation: "Chaise" }], sorties: [sortie] };
  expect(titres(situation("directeur", s))).toEqual(["Sortie d'un bien, avis à donner : INV-0003, Chaise"]);
  const avis = { ...s, avis_sorties: [{ id: "s1", favorable: true, motif: "", qualite: "directeur", ...signe("directeur") }] };
  expect(lesTaches(situation("president", avis))[0]).toMatchObject({ titre: "Sortie d'un bien à approuver : INV-0003, Chaise", module: "/inventaire", a: "/inventaire/bien?bien=i1" });
  expect(textes(situation("secretaire", { ...avis, decisions_sorties: [decision("s1", true, "president")] }))).toEqual(["Le Président a approuvé votre demande : sortie d'un bien INV-0003, Chaise."]);
});

test("compte spécial, virement et reversement : tâche du Directeur, avis au comptable", () => {
  const s = {
    comptes_speciaux: [{ id: "banque_usd_x1", nom: "Fonds d'essai", cle: "fonds", projetId: null, fermeLe: null, ...signe("comptable") }],
    virements: [{ id: "v1", de: "banque_usd", vers: "banque_usd_x1", montant: 20000, taux: 2800, ...signe("comptable") }, { id: "v2", de: "banque_usd_x1", vers: "banque_usd", montant: 500, taux: 2800, ...signe("comptable") }],
  };
  const t = titres(situation("directeur", s));
  expect(t[0]).toBe("Compte spécial à approuver : « Fonds d'essai »");
  expect(t[1]).toMatch(/^Virement à approuver : 200,00/);
  expect(t[2]).toMatch(/^Reversement du reste à approuver : 5,00/);
  expect(titres(situation("president", s))).toEqual([]);
  const decides = { ...s, decisions_comptes: [decision("banque_usd_x1", true, "directeur")], decisions_virements: [decision("v1", false, "absence"), decision("v2", true, "directeur")] };
  expect(textes(situation("comptable", decides))).toHaveLength(3);
  expect(textes(situation("directeur", decides))).toEqual([expect.stringMatching(/^En votre absence, le Secrétaire général a rejeté le virement/)]);
});

test("le budget passe de main en main", () => {
  const budget = { id: "2027", annee: 2027, rang: 1, lignes: {}, ...signe("comptable") };
  const t = { id: "2027_1", qualite: "directeur", ...signe("directeur") }, a = { id: "2027_1", avis: "reserves", observations: "", ...signe("tresorier") };
  const s1 = { budgets: [budget] }, s2 = { ...s1, transmissions_budgets: [t] }, s3 = { ...s2, avis_budgets: [a] };
  expect(titres(situation("directeur", s1))).toEqual(["Budget 2027 à transmettre"]);
  expect(titres(situation("tresorier", s2))).toEqual(["Avis à donner sur le budget 2027"]);
  expect(titres(situation("president", s3))).toEqual(["Budget 2027 à approuver"]);
  for (const role of ["directeur", "tresorier", "comptable"] as const) expect(titres(situation(role, s3))).toEqual([]);
  const renvoye = { ...s3, decisions_budgets: [{ ...decision("2027_1", false, "president"), annee: 2027, lignes: {} }] };
  expect(titres(situation("comptable", renvoye))).toEqual(["Budget 2027 à corriger"]);
  expect(textes(situation("comptable", renvoye))).toEqual([]);
  expect(textes(situation("tresorier", renvoye))).toHaveLength(1);
  // Une nouvelle version repart au début.
  expect(titres(situation("directeur", { ...renvoye, budgets: [{ ...budget, rang: 2 }] }))).toEqual(["Budget 2027 à transmettre"]);
});

test("reçus : annulation, reçu manuel et carte, avec le lien vers l'élément", () => {
  const v = { id: "r1", recuId: "r1", numero: "A-000130", membreId: "m1", montant: 800, devise: "USD", encaissePar: "comptable" };
  const f = {
    versements: [v], carnets: [{ recuId: "r1", numeroCarnet: "0042", par: "comptable", photo: true }],
    annulations: [{ recuId: "r1", motif: "saisi deux fois", demandeePar: "comptable", demandeeParNom: "", le: LE, rang: 1 }],
    membres: [{ id: "m1", nom: "Exemple", postnom: "Kilo", prenom: "Nadine", type: "personne", statut: "actif", dateNaissance: "1990-01-01", declarationLe: "2027-01-01" }], cartes_membres: [{ code: "c1", membreId: "m1", active: true, delivreeLe: "2027-01-02" }],
  };
  const t = lesTaches(situation("directeur", {}, f));
  expect(t.map((x) => [x.titre, x.a])).toEqual([["Carte à valider", "/cartes?membre=m1"], ["Annulation à approuver : reçu A-000130", "/versements?q=A-000130"], ["Reçu manuel à vérifier", "/souches"]]);
  expect(badges(t)).toEqual({ "/cartes": 1, "/versements": 1, "/souches": 1 });
  expect(titres(situation("comptable", {}, f))).toEqual([]);
  const refusee = { ...f, refus_annulations: [{ recuId: "r1", rang: 1, par: "secretaire_general", le: LE, absenceDirecteur: true }] };
  expect(textes(situation("comptable", {}, refusee))).toEqual(["Votre demande d'annulation du reçu A-000130 a été refusée."]);
  expect(textes(situation("directeur", {}, refusee))).toEqual(["En votre absence, le Secrétaire général a refusé l'annulation du reçu A-000130."]);
});

test("au-delà de cinq, un même genre tient sur une ligne, et le badge garde le compte", () => {
  const depenses = (n: number) => Array.from({ length: n }, (_, i) => depense({ id: `d${i}` }));
  expect(lesTaches(situation("directeur", { depenses: depenses(5) }))).toHaveLength(5);
  const [une, ...reste] = lesTaches(situation("directeur", { depenses: depenses(120) }));
  expect(reste).toEqual([]);
  expect(une).toMatchObject({ titre: "Dépenses à approuver", a: "/finances/approbations", n: 120 });
  expect(totalDesTaches([une!])).toBe(120);
  expect([texteDuBadge(99), texteDuBadge(120)]).toEqual(["99", "99+"]);
});

test("le Trésorier général vérifie les opérations ; son observation arrive au Président", () => {
  const s = { depenses: [depense()], controles: [] as unknown[] };
  expect(titres(situation("tresorier", s))).toEqual(["Opération à vérifier : Achat d'essai"]);
  s.controles = [{ id: "k1", cible: "depenses", objet: "d1", verifie: false, observation: "facture sans date", ...signe("tresorier") }];
  expect(titres(situation("tresorier", s))).toEqual([]);
  expect(textes(situation("president", s))).toEqual(["Le Trésorier général a noté une observation : facture sans date"]);
});

test("un avis disparaît une fois lu, ou après 30 jours", () => {
  const s = (le: number) => situation("president", { controles: [{ id: "k1", cible: "depenses", objet: "d1", verifie: false, observation: "x", par: "tresorier", parNom: "", le }] });
  expect(textes(s(LE))).toHaveLength(1);
  expect(textes(s(LE), { controles_k1: 1 })).toEqual([]);
  expect(textes(s(MAINTENANT - 31 * 86_400_000))).toEqual([]);
});

test("une délégation s'annonce au Secrétaire général, puis son retrait", () => {
  expect(textes(situation("secretaire_general", { delegations: [delegation()] }))).toEqual(["Le Président vous donne une délégation du 01/01/2027 au 31/01/2027 : approuver les dépenses au-dessus du seuil."]);
  expect(textes(situation("secretaire_general", { delegations: [delegation({ retireeLe: LE })] }))).toEqual(["Le Président a retiré la délégation qu'il vous avait donnée."]);
  expect(textes(situation("directeur", { delegations: [delegation()] }))).toEqual([]);
});

test("les profils sans action n'ont rien", () => {
  const tout = { depenses: [depense()] };
  for (const role of ["ca_lecture", "admin_technique", "charge_projets"] as const) expect(lesTaches(situation(role, tout))).toEqual([]);
});
