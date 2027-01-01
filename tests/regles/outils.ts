import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, serverTimestamp, setDoc, writeBatch, type Firestore } from "firebase/firestore";
import { readFileSync } from "node:fs";

export const refuse = assertFails;
export const accepte = assertSucceeds;

/** « ca » garde l'ancien rôle « modification », qui ne donne plus que la lecture. */
const COMPTES: [string, string, object?][] = [
  ["admin", "superadmin"],
  ["ca", "ca_ecriture"],
  ["lecteur", "ca_lecture"],
  ["secretaire", "secretaire"],
  ["comptable", "comptable"],
  ["comptable2", "comptable"],
  ["directeur", "directeur"],
  ["sg", "secretaire_general"],
  ["president", "president"],
  ["tresorier", "tresorier"],
  ["projets", "charge_projets"],
  ["genre", "chargee_genre"],
  ["technique", "admin_technique"],
  ["remplacant", "secretaire", { remplacantJusquau: "2099-12-31" }],
  ["expire", "secretaire", { remplacantJusquau: "2026-07-31" }],
  ["inactif", "superadmin", { actif: false }],
];

export async function ouvrir(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({ projectId: "demo-fgo", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
}

export async function semer(env: RulesTestEnvironment, docs: Record<string, object> = {}) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore() as unknown as Firestore;
    for (const [uid, role, plus] of COMPTES)
      await setDoc(doc(db, "utilisateurs", uid), { nom: uid, email: `${uid}@exemple.org`, role, actif: true, remplacantJusquau: null, ...plus });
    for (const [chemin, d] of Object.entries(docs)) await setDoc(doc(db, chemin), d);
  });
}

export const en = (env: RulesTestEnvironment, uid: string | null): Firestore =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;

export { ficheTest } from "./fiche";

/** Lot complet d'un encaissement, tel que l'application l'écrit. */
export function lotDeVersement(db: Firestore, uid: string, o: { id?: string; n?: number; serie?: string; code?: string; versement?: object; ecriture?: object; recuPublic?: object; sans?: string[]; surplus?: object } = {}) {
  const { id = "v1", n = 1, serie = "A", code = "a".repeat(32), sans = [] } = o;
  const numero = `${serie}-${String(n).padStart(6, "0")}`;
  const v = {
    recuId: id, numero, membreId: "m1", type: "cotisation", montant: 800, devise: "USD", taux: 2800, cents: 800, toleranceCents: 0, date: "2026-12-10",
    caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: uid, encaisseParNom: "Démo", codePublic: code, creeLe: serverTimestamp(), ...o.versement,
  };
  const ecriture = (idV: string, x: typeof v) => ({
    type: "recette", rubrique: x.type, versementId: idV, recuId: x.recuId, date: x.date, annee: Number(x.date.slice(0, 4)), montant: x.montant, devise: x.devise, taux: x.taux, cents: x.cents,
    compte: `${x.caisse}_${x.devise.toLowerCase()}`, libelle: `Reçu ${numero}`, saisiPar: uid,
  });
  const b = writeBatch(db);
  const poser = (chemin: string, d: object) => { if (!sans.includes(chemin.split("/")[0]!)) b.set(doc(db, chemin), d); };
  poser(`versements/${id}`, v);
  poser(`ecritures/${id}`, { ...ecriture(id, v), ...o.ecriture });
  let total = v.montant;
  if (o.surplus) {
    const s = { ...v, type: "cotisation", ...o.surplus };
    total += s.montant;
    poser(`versements/${id}_cotisation`, s);
    poser(`ecritures/${id}_cotisation`, ecriture(`${id}_cotisation`, s));
  }
  poser(`numeros/recu_${numero}`, { type: "recu", numero, serie, pour: id });
  poser(`recus_publics/${code}`, { numero, date: v.date, montant: total, devise: v.devise, annule: false, ...o.recuPublic });
  return b;
}

/** Lot du super administrateur : sa ligne du journal porte le motif, et `traces` la désigne. */
export function lotTrace(db: Firestore, uid = "admin", plus: object = {}) {
  const b = writeBatch(db);
  const id = `j${Math.random().toString(36).slice(2)}`;
  b.set(doc(db, "journal", id), { auteur: uid, action: "essai", objet: "essai", date: serverTimestamp(), motif: "Essai des règles", ...plus });
  b.set(doc(db, "traces", uid), { journal: id, le: serverTimestamp() });
  return b;
}
