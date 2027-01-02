import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { beforeEach, expect, test } from "vitest";

/** Fait tourner Code.gs avec de faux services Google et une fausse base. */
const source = readFileSync("relais-email/Code.gs", "utf8");
const jeton = (uid: string) => `x.${Buffer.from(JSON.stringify({ user_id: uid })).toString("base64url")}.signature`;
const valeur = (v: unknown): object =>
  v === null ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : Array.isArray(v) ? { arrayValue: { values: v.map(valeur) } } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) } : { stringValue: v };
const document = (chemin: string, d: object) => ({ name: `projects/demo/databases/(default)/documents/${chemin}`, fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, valeur(v)])) });

let base: Record<string, Record<string, unknown>>;
let proprietes: Map<string, string>;
let courriels: { to: string; subject: string; body: string }[];
let quota: number;
let jetonsRefuses: boolean;
let pannes: string[];
let g: { doPost: (e: object) => { texte: string }; resumer: () => void };

beforeEach(() => {
  const personne = (role: string, actif = true) => ({ nom: role, email: `${role}@exemple.org`, role, actif });
  base = {
    "annuaire/comptable": personne("comptable"), "annuaire/directeur": personne("directeur"), "annuaire/sg": personne("secretaire_general"),
    "annuaire/ca": personne("ca_ecriture"), "annuaire/parti": personne("directeur", false),
    ...Object.fromEntries(["comptable", "directeur", "sg", "ca", "president", "tresorier", "projets", "genre"].map((u) => [`utilisateurs/${u}`, { actif: true }])),
    "depenses/d1": { libelle: "Loyer secret", montant: 12345, saisiPar: "comptable" },
    "annulations/v1": { rang: 1, motif: "Motif secret" },
    "conversations/c1": { membres: ["comptable", "directeur"], titre: "Titre secret" },
    "sujets/s1": { titre: "Sujet secret" },
  };
  proprietes = new Map([["PROJET", "demo"], ["ADRESSE_APPLICATION", "https://exemple.org"]]);
  courriels = [];
  quota = 100;
  jetonsRefuses = false;
  pannes = [];
  const contexte = createContext({
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k: string) => proprietes.get(k) ?? null, setProperty: (k: string, v: string) => void proprietes.set(k, v),
      deleteProperty: (k: string) => void proprietes.delete(k), getProperties: () => Object.fromEntries(proprietes),
    }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    MailApp: { getRemainingDailyQuota: () => quota, sendEmail: (m: { to: string; subject: string; body: string }) => { quota--; courriels.push(m); } },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (texte: string) => ({ texte, setMimeType() { return this; } }) },
    Utilities: { base64DecodeWebSafe: (s: string) => [...Buffer.from(s, "base64url")], newBlob: (o: number[]) => ({ getDataAsString: () => Buffer.from(o).toString("utf8") }) },
    UrlFetchApp: { fetch: (url: string, o: { headers: { Authorization: string } }) => {
      expect(o.headers.Authorization).toMatch(/^Bearer x\./);
      const chemin = decodeURIComponent(new URL(url).pathname.split("/documents/")[1]!);
      const reponse = (code: number, d: object = {}) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(d) });
      if (jetonsRefuses) return reponse(401);
      if (pannes.includes(chemin)) return reponse(503);
      if (!chemin.includes("/")) return reponse(200, { documents: Object.entries(base).filter(([k]) => k.startsWith(`${chemin}/`)).map(([k, d]) => document(k, d)) });
      return base[chemin] ? reponse(200, document(chemin, base[chemin])) : reponse(404);
    } },
  });
  runInContext(source, contexte);
  g = contexte as unknown as typeof g;
});

const signal = (uid: string, type: string, id: string) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ jeton: jeton(uid), type, id }) } }).texte);
const destinataires = () => courriels.map((c) => c.to).sort();

test("une dépense prévient qui peut l'approuver, sauf son auteur et les comptes inactifs", () => {
  expect(signal("comptable", "depense", "d1")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["directeur@exemple.org", "secretaire_general@exemple.org"]);
  expect(JSON.stringify(courriels)).not.toMatch(/Loyer|12345|123,45/);
  expect(courriels[0]!.body).toContain("https://exemple.org/finances/approbations\n");
});

test("le même signal n'envoie rien la seconde fois ; une demande refaite écrit de nouveau", () => {
  signal("comptable", "annulation", "v1");
  expect(signal("comptable", "annulation", "v1")).toEqual({ etat: "deja" });
  expect(courriels).toHaveLength(2);
  base["annulations/v1"]!.rang = 2;
  signal("comptable", "annulation", "v1");
  expect(courriels).toHaveLength(4);
});

test("une sortie de bien prévient la direction, puis le Président après l'avis", () => {
  base["sorties/b1_1"] = { explication: "Secret" };
  base["avis_sorties/b1_1"] = { favorable: true };
  base["annuaire/president"] = { nom: "p", email: "president@exemple.org", role: "president", actif: true };
  expect(signal("comptable", "sortie", "b1_1")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["directeur@exemple.org", "secretaire_general@exemple.org"]);
  courriels = [];
  expect(signal("directeur", "avis_sortie", "b1_1")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["president@exemple.org"]);
});

test.each([["compte_special", "comptes_speciaux/banque_usd_x1"], ["virement", "virements/v1"]])("%s : prévient la direction, sans nom ni montant", (type, chemin) => {
  base[chemin] = { nom: "Secret", montant: 12345 };
  expect(signal("comptable", type, chemin.split("/")[1]!)).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["directeur@exemple.org", "secretaire_general@exemple.org"]);
  expect(JSON.stringify(courriels)).not.toMatch(/Secret|12345/);
});

test("jeton refusé, compte inactif, objet absent ou demande mal formée : aucun envoi", () => {
  expect(signal("comptable", "depense", "absente")).toEqual({ etat: "introuvable" });
  expect(signal("comptable", "depense", "../utilisateurs/ca")).toEqual({ etat: "invalide" });
  expect(signal("comptable", "autre", "d1")).toEqual({ etat: "invalide" });
  expect(JSON.parse(g.doPost({ postData: { contents: "pas du JSON" } }).texte)).toEqual({ etat: "invalide" });
  base["utilisateurs/comptable"]!.actif = false;
  expect(signal("comptable", "depense", "d1")).toEqual({ etat: "refuse" });
  jetonsRefuses = true;
  expect(signal("directeur", "depense", "d1")).toEqual({ etat: "refuse" });
  expect(courriels).toEqual([]);
});

test("sans quota suffisant, le signal est à reprendre", () => {
  quota = 1;
  expect(signal("comptable", "depense", "d1")).toEqual({ etat: "plus_tard" });
  expect(courriels).toEqual([]);
  quota = 100;
  expect(signal("comptable", "depense", "d1")).toEqual({ etat: "envoye" });
});

test("le résumé du jour compte les non-lus, part une fois et se vide", () => {
  signal("comptable", "message", "c1");
  signal("comptable", "message", "c1");
  signal("comptable", "sujet", "s1");
  expect(courriels).toEqual([]);
  g.resumer();
  expect(destinataires()).toEqual(["ca_ecriture@exemple.org", "directeur@exemple.org", "secretaire_general@exemple.org"]);
  const d = courriels.find((c) => c.to.startsWith("directeur"))!;
  expect(d.body).toMatch(/1 conversation/);
  expect(d.body).toMatch(/1 sujet/);
  expect(JSON.stringify(courriels)).not.toMatch(/Titre secret|Sujet secret/);
  g.resumer();
  expect(courriels).toHaveLength(3);
});

test("ce qui est lu sort du résumé", () => {
  signal("comptable", "message", "c1");
  signal("directeur", "lu", "c1");
  g.resumer();
  expect(courriels).toEqual([]);
});

test("les envois notés depuis plus de 90 jours s'effacent", () => {
  proprietes.set("fait:depense:vieux:1", String(Date.now() - 91 * 86400_000));
  proprietes.set("fait:depense:recent:1", String(Date.now()));
  g.resumer();
  expect([...proprietes.keys()].filter((k) => k.startsWith("fait:"))).toEqual(["fait:depense:recent:1"]);
});

test("chaque étape prévient la personne qui doit agir, et elle seule", () => {
  const personne = (role: string) => ({ nom: role, email: `${role}@exemple.org`, role, actif: true });
  Object.assign(base, {
    "annuaire/president": personne("president"), "annuaire/tresorier": personne("tresorier"),
    "avis_depenses/d1": { favorable: true }, "demandes_financement/f1": { objet: "Objet secret" }, "budgets/2027": { annee: 2027, rang: 2 }, "transmissions_budgets/2027_2": { par: "directeur" },
    "avis_budgets/2027_2": { favorable: true }, "actes/a1": { titre: "Titre secret" }, "activites/v1": { rang: 1 }, "accompagnements/x1": { rang: 1 }, "formations/y1": { rang: 1 },
  });
  const attendus: [uid: string, type: string, id: string, roles: string[]][] = [
    ["directeur", "avis_depense", "d1", ["president"]], ["projets", "financement", "f1", ["directeur", "secretaire_general"]], ["comptable", "budget", "2027_2", ["directeur"]],
    ["directeur", "budget_transmis", "2027_2", ["tresorier"]], ["tresorier", "budget_avis", "2027_2", ["president"]], ["sg", "acte", "a1", ["president"]],
    ["projets", "activite", "v1", ["directeur", "secretaire_general"]], ["genre", "accompagnement", "x1", ["directeur"]], ["genre", "formation", "y1", ["directeur"]],
  ];
  for (const [uid, type, id, roles] of attendus) {
    courriels = [];
    expect(signal(uid, type, id)).toEqual({ etat: "envoye" });
    expect(destinataires()).toEqual(roles.map((r) => `${r}@exemple.org`));
    expect(JSON.stringify(courriels)).not.toMatch(/Objet secret|Titre secret/);
  }
});

/** Adresses contenues dans les e-mails partis. */
const liens = () => courriels.flatMap((c) => c.body.match(/https?:\S+/g) ?? []);
const CAS: [type: string, chemin: string, donnees: Record<string, unknown>, lien: string, origine?: [chemin: string, donnees: Record<string, unknown>]][] = [
  ["depense", "depenses/x1", {}, "/finances/approbations"], ["avis_depense", "avis_depenses/x1", {}, "/controle/seuil"],
  ["paie", "paies/x1", {}, "/agents/paie"], ["avis_paie", "avis_paies/x1", {}, "/agents/paie"],
  ["financement", "demandes_financement/x1", { projetId: "p1" }, "/projets/fiche?projet=p1"], ["avis_financement", "avis_financements/x1", {}, "/controle/seuil"],
  ["sortie", "sorties/x1", { bienId: "b1" }, "/inventaire/bien?bien=b1"], ["avis_sortie", "avis_sorties/x1_2", {}, "/inventaire/bien?bien=x1"],
  ["compte_special", "comptes_speciaux/x1", {}, "/finances/comptes"], ["virement", "virements/x1", {}, "/finances/comptes"],
  ["budget", "budgets/x1", {}, "/finances/budget"], ["budget_transmis", "transmissions_budgets/x1", {}, "/finances/budget"], ["budget_avis", "avis_budgets/x1", {}, "/finances/budget"],
  ["acte", "actes/x1", {}, "/conseil/decisions"], ["activite", "activites/x1", { projetId: "p1" }, "/projets/fiche?projet=p1"],
  ["accompagnement", "accompagnements/x1", {}, "/beneficiaires/accompagnement"], ["formation", "formations/x1", {}, "/beneficiaires/formations"],
  ["annulation", "annulations/x1", {}, "/versements"], ["annulation_finance", "demandes_finances/x1", {}, "/finances/approbations"],
  ["depense_a_payer", "decisions_depenses/x1", { approuve: true }, "/finances/approbations"], ["paie_a_payer", "approbations_paies/x1", { approuve: true }, "/agents/paie"],
  ["budget_renvoye", "decisions_budgets/2027_1", { approuve: false }, "/finances/budget", ["budgets/2027", { rang: 1, par: "directeur" }]],
  ["activite_renvoyee", "validations_activites/x1", { valide: false, rang: 1 }, "/projets/fiche?projet=p1", ["activites/x1", { rang: 1, par: "directeur", projetId: "p1" }]],
  ["accompagnement_renvoye", "validations_sociales/x1", { valide: false, rang: 1 }, "/beneficiaires/accompagnement", ["accompagnements/x1", { rang: 1, par: "directeur" }]],
  ["formation_renvoyee", "validations_sociales/x1", { valide: false, rang: 1 }, "/beneficiaires/formations", ["formations/x1", { rang: 1, par: "directeur" }]],
  ["acte_renvoye", "validations_actes/x1", { valide: false }, "/conseil/decisions", ["actes/x1", { par: "directeur" }]],
  ["carte", "cartes_membres/x1", { membreId: "m1" }, "/cartes?membre=m1"], ["carte_service", "cartes_service/x1", { agentId: "a1" }, "/agents/carte?agent=a1"],
];
const tous = () => { for (const r of ["president", "tresorier"]) base[`annuaire/${r}`] = { nom: r, email: `${r}@exemple.org`, role: r, actif: true }; };

test.each(CAS)("%s : l'e-mail ouvre l'écran où agir, qui existe dans l'application", (type, chemin, donnees, lien, origine) => {
  tous();
  base[chemin] = donnees;
  if (origine) base[origine[0]] = origine[1];
  expect(signal(type.endsWith("_a_payer") ? "president" : "comptable", type, chemin.split("/")[1]!)).toEqual({ etat: "envoye" });
  expect(new Set(liens())).toEqual(new Set([`https://exemple.org${lien}`]));
  expect(readFileSync("src/App.tsx", "utf8")).toContain(`"${lien.split("?")[0]}"`);
});

test("chaque type d'e-mail immédiat a son lien vérifié", () => {
  const types = [...source.slice(source.indexOf("var IMMEDIATS"), source.indexOf("var QUOTIDIENS")).matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1]);
  expect(CAS.map(([t]) => t).sort()).toEqual(types.sort());
});

test("personne ne peut faire envoyer un autre lien", () => {
  base["activites/x1"] = { projetId: "https://pirate.test/" };
  g.doPost({ postData: { contents: JSON.stringify({ jeton: jeton("comptable"), type: "activite", id: "x1", lien: "https://pirate.test", ecran: "https://pirate.test", adresse: "https://pirate.test" }) } });
  expect(new Set(liens())).toEqual(new Set(["https://exemple.org/projets"]));
});

test.each(["", "http://exemple.org", "https://exemple.org@pirate.test", "https://exemple.org/autre?x=", "javascript:alert(1)"])("adresse de l'application mal réglée (%s) : l'e-mail part sans lien", (adresse) => {
  proprietes.set("ADRESSE_APPLICATION", adresse);
  expect(signal("comptable", "depense", "d1")).toEqual({ etat: "envoye" });
  expect(liens()).toEqual([]);
  expect(courriels[0]!.body).toContain("Ouvrez l'application");
});

test("une barre à la fin de l'adresse ne casse pas le lien", () => {
  proprietes.set("ADRESSE_APPLICATION", "https://exemple.org/");
  signal("comptable", "depense", "d1");
  expect(liens()[0]).toBe("https://exemple.org/finances/approbations");
});

test("le résumé ouvre la messagerie ou le forum, selon ce qui reste à lire", () => {
  signal("comptable", "message", "c1");
  signal("comptable", "sujet", "s1");
  g.resumer();
  const de = (qui: string) => courriels.find((c) => c.to.startsWith(qui))!.body;
  expect(de("directeur")).toContain("https://exemple.org/messages\n");
  expect(de("directeur")).toContain("https://exemple.org/forum\n");
  expect(de("secretaire_general")).not.toContain("/messages");
});

test.each([["depense_a_payer", "decisions_depenses"], ["paie_a_payer", "approbations_paies"]])("%s : le comptable est prévenu une fois la demande approuvée, et lui seul", (type, collection) => {
  tous();
  base[`${collection}/d1`] = { approuve: false, motif: "Motif secret" };
  expect(signal("directeur", type, "d1")).toEqual({ etat: "introuvable" });
  expect(courriels).toEqual([]);
  base[`${collection}/d1`]!.approuve = true;
  expect(signal("directeur", type, "d1")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["comptable@exemple.org"]);
  expect(signal("directeur", type, "d1")).toEqual({ etat: "deja" });
  expect(JSON.stringify(courriels)).not.toMatch(/Loyer|12345|secret/i);
});

test("une activité renvoyée prévient son auteur seul, à chaque renvoi, sans le motif", () => {
  tous();
  base["annuaire/projets"] = { nom: "p", email: "projets@exemple.org", role: "charge_projets", actif: true };
  base["activites/v1"] = { rang: 1, par: "projets", projetId: "p1", titre: "Titre secret" };
  base["validations_activites/v1"] = { valide: true, rang: 1, motif: "" };
  expect(signal("directeur", "activite_renvoyee", "v1")).toEqual({ etat: "introuvable" });
  base["validations_activites/v1"] = { valide: false, rang: 1, motif: "Motif secret" };
  expect(signal("directeur", "activite_renvoyee", "v1")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["projets@exemple.org"]);
  expect(JSON.stringify(courriels)).not.toMatch(/secret/);
  // Déjà corrigée : plus rien à demander à son auteur.
  base["activites/v1"]!.rang = 2;
  proprietes.delete("fait:activite_renvoyee:v1:1");
  expect(signal("directeur", "activite_renvoyee", "v1")).toEqual({ etat: "introuvable" });
  base["validations_activites/v1"]!.rang = 2;
  expect(signal("directeur", "activite_renvoyee", "v1")).toEqual({ etat: "envoye" });
  expect(courriels).toHaveLength(2);
});

test("un budget renvoyé prévient la personne qui l'a préparé, sauf si une nouvelle version existe déjà", () => {
  tous();
  base["budgets/2027"] = { annee: 2027, rang: 2, par: "comptable" };
  base["decisions_budgets/2027_1"] = { approuve: false };
  base["decisions_budgets/2027_2"] = { approuve: false };
  expect(signal("president", "budget_renvoye", "2027_1")).toEqual({ etat: "introuvable" });
  expect(signal("president", "budget_renvoye", "2027_2")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual(["comptable@exemple.org"]);
});

const SG = "secretaire_general@exemple.org", PCA = "president@exemple.org";
const jour = (ecart: number) => new Date(Date.now() + 2 * 3600_000 + ecart * 86400_000).toISOString().slice(0, 10);
const deleguer = (d: Record<string, unknown> = {}) => {
  tous();
  base["delegations/g1"] = { pour: "sg", prerogatives: ["depenses", "budgets", "decisions"], plafondCents: null, de: jour(0), a: jour(0), retireeLe: null, ...d };
  base["depenses/d1"] = { cents: 50000, saisiPar: "comptable" };
  base["avis_depenses/d1"] = { favorable: true, par: "directeur" };
};

test.each([
  ["avis_depense", "avis_depenses/x1", { par: "directeur" }, "depenses/x1", "/controle/seuil"],
  ["avis_paie", "avis_paies/x1", { par: "directeur" }, "paies/x1", "/agents/paie"],
  ["avis_financement", "avis_financements/x1", { par: "directeur" }, "demandes_financement/x1", "/controle/seuil"],
  ["avis_sortie", "avis_sorties/x1_1", { par: "directeur" }, "sorties/x1_1", "/inventaire/bien?bien=x1"],
  ["budget_avis", "avis_budgets/2027_1", { par: "tresorier" }, "transmissions_budgets/2027_1", "/finances/budget"],
  ["acte", "actes/x1", { par: "admin" }, "", "/conseil/decisions"],
])("%s : pendant la délégation, le Secrétaire général et le Président reçoivent l'e-mail", (type, chemin, donnees, origine, lien) => {
  deleguer();
  base[chemin] = donnees;
  if (origine) base[origine] = { cents: 50000, par: "directeur" };
  expect(signal("directeur", type, chemin.split("/")[1]!)).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual([PCA, SG]);
  expect(new Set(liens())).toEqual(new Set([`https://exemple.org${lien}`]));
  expect(courriels.find((c) => c.to === SG)!.body).toContain("délégation");
  expect(courriels.find((c) => c.to === PCA)!.body).not.toContain("délégation");
});

test.each<[string, Record<string, unknown>]>([
  ["finie", { de: jour(-5), a: jour(-1) }], ["à venir", { de: jour(1), a: jour(5) }], ["retirée", { retireeLe: new Date() }],
  ["sans les dépenses", { prerogatives: ["budgets", "decisions"] }], ["dépassée par la somme", { plafondCents: 49999 }], ["d'une autre personne", { pour: "autre" }],
])("délégation %s : le Président seul", (_, d) => {
  deleguer(d);
  signal("directeur", "avis_depense", "d1");
  expect(destinataires()).toEqual([PCA]);
});

test("la délégation vaut jusqu'à son plafond compris", () => {
  deleguer({ plafondCents: 50000 });
  signal("directeur", "avis_depense", "d1");
  expect(destinataires()).toEqual([PCA, SG]);
});

test("qui a donné l'avis, transmis le budget ou soumis la décision n'est pas appelé à décider", () => {
  deleguer();
  // Le super administrateur a donné l'avis au nom du Secrétaire général.
  base["avis_depenses/d1"] = { par: "admin", pour: "sg" };
  base["transmissions_budgets/2027_1"] = { par: "sg" };
  base["avis_budgets/2027_1"] = { par: "tresorier" };
  base["actes/a1"] = { par: "sg" };
  for (const [uid, type, id] of [["directeur", "avis_depense", "d1"], ["tresorier", "budget_avis", "2027_1"], ["comptable", "acte", "a1"]] as const) {
    courriels = [];
    expect(signal(uid, type, id)).toEqual({ etat: "envoye" });
    expect(destinataires()).toEqual([PCA]);
  }
});

test.each(["delegations", "depenses/d1"])("base indisponible pendant la lecture de %s : le signal est à reprendre, sans envoi partiel", (chemin) => {
  deleguer();
  pannes = [chemin];
  expect(signal("directeur", "avis_depense", "d1")).toEqual({ etat: "plus_tard" });
  expect(courriels).toEqual([]);
  pannes = [];
  expect(signal("directeur", "avis_depense", "d1")).toEqual({ etat: "envoye" });
  expect(destinataires()).toEqual([PCA, SG]);
});
