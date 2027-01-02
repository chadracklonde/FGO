import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { beforeEach, expect, test } from "vitest";

/** Fait tourner Code.gs avec de faux services Google et une fausse base. */
const source = readFileSync("relais-email/Code.gs", "utf8");
const jeton = (uid: string) => `x.${Buffer.from(JSON.stringify({ user_id: uid })).toString("base64url")}.signature`;
const valeur = (v: unknown): object =>
  Array.isArray(v) ? { arrayValue: { values: v.map(valeur) } } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) } : { stringValue: v };
const document = (chemin: string, d: object) => ({ name: `projects/demo/databases/(default)/documents/${chemin}`, fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, valeur(v)])) });

let base: Record<string, Record<string, unknown>>;
let proprietes: Map<string, string>;
let courriels: { to: string; subject: string; body: string }[];
let quota: number;
let jetonsRefuses: boolean;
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
      if (chemin === "annuaire") return reponse(200, { documents: Object.entries(base).filter(([k]) => k.startsWith("annuaire/")).map(([k, d]) => document(k, d)) });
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
const CAS: [type: string, chemin: string, donnees: Record<string, unknown>, lien: string][] = [
  ["depense", "depenses/x1", {}, "/finances/approbations"], ["avis_depense", "avis_depenses/x1", {}, "/controle/seuil"],
  ["paie", "paies/x1", {}, "/agents/paie"], ["avis_paie", "avis_paies/x1", {}, "/agents/paie"],
  ["financement", "demandes_financement/x1", { projetId: "p1" }, "/projets/fiche?projet=p1"], ["avis_financement", "avis_financements/x1", {}, "/controle/seuil"],
  ["sortie", "sorties/x1", { bienId: "b1" }, "/inventaire/bien?bien=b1"], ["avis_sortie", "avis_sorties/x1_2", {}, "/inventaire/bien?bien=x1"],
  ["compte_special", "comptes_speciaux/x1", {}, "/finances/comptes"], ["virement", "virements/x1", {}, "/finances/comptes"],
  ["budget", "budgets/x1", {}, "/finances/budget"], ["budget_transmis", "transmissions_budgets/x1", {}, "/finances/budget"], ["budget_avis", "avis_budgets/x1", {}, "/finances/budget"],
  ["acte", "actes/x1", {}, "/conseil/decisions"], ["activite", "activites/x1", { projetId: "p1" }, "/projets/fiche?projet=p1"],
  ["accompagnement", "accompagnements/x1", {}, "/beneficiaires/accompagnement"], ["formation", "formations/x1", {}, "/beneficiaires/formations"],
  ["annulation", "annulations/x1", {}, "/versements"], ["annulation_finance", "demandes_finances/x1", {}, "/finances/approbations"],
  ["carte", "cartes_membres/x1", { membreId: "m1" }, "/cartes?membre=m1"], ["carte_service", "cartes_service/x1", { agentId: "a1" }, "/agents/carte?agent=a1"],
];
const tous = () => { for (const r of ["president", "tresorier"]) base[`annuaire/${r}`] = { nom: r, email: `${r}@exemple.org`, role: r, actif: true }; };

test.each(CAS)("%s : l'e-mail ouvre l'écran où agir, qui existe dans l'application", (type, chemin, donnees, lien) => {
  tous();
  base[chemin] = donnees;
  expect(signal("comptable", type, chemin.split("/")[1]!)).toEqual({ etat: "envoye" });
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
