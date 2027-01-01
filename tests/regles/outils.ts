import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, type Firestore } from "firebase/firestore";
import { readFileSync } from "node:fs";
import type { Role } from "../../src/domaine/roles";

export const refuse = assertFails;
export const accepte = assertSucceeds;

const COMPTES: [string, Role, object?][] = [
  ["admin", "superadmin"],
  ["ca", "ca_ecriture"],
  ["lecteur", "ca_lecture"],
  ["secretaire", "secretaire"],
  ["comptable", "comptable"],
  ["comptable2", "comptable"],
  ["directeur", "directeur"],
  ["sg", "secretaire_general"],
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

/** Fiche fictive complète. */
export const ficheTest = (o: object = {}) => ({
  numero: "A-000001", annee: 2027, type: "personne", nom: "ESSAI", postnom: "Kilo", prenom: "Nadine", lieuNaissance: "Ville-Exemple",
  dateNaissance: "1994-05-14", sexe: "Féminin", etatCivil: "", profession: "", etudes: "", adresse: "Avenue de l'Exemple 12", telephone: "", email: "",
  province: "", nationalite: "", qualite: "", statut: "actif", situations: [], categories: [{ categorieId: "physique", depuis: "2027-01" }],
  adhesionCents: 500, dateAdhesion: null, premierMoisDu: null, sansCotisation: [], declarationLe: "2027-01-01", ancien: false, reprises: [], creePar: "secretaire", ...o,
});
