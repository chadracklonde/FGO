import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import type { Firestore } from "firebase/firestore";
import { lireRole, type Role, type Utilisateur } from "../../src/domaine/roles";
import { definirAssistance, definirMotif, ouvrirSession } from "../../src/donnees/assistance";
import { en } from "./outils";

/**
 * Fait tourner le code de l'application contre les vraies règles. Dans le test :
 * vi.mock("../../src/donnees/firebase", async () => (await import("./application")).fauxFirebase);
 */
let base: Firestore;
export const fauxFirebase = { configuration: { projectId: "demo-fgo" }, auth: {}, emulateurs: true, get db() { return base; } };

const memoire = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) },
});
Object.defineProperty(globalThis, "navigator", { value: { onLine: true, userAgent: "" }, configurable: true });

const ROLES: Record<string, string> = {
  admin: "superadmin", ca: "ca_ecriture", lecteur: "ca_lecture", secretaire: "secretaire", comptable: "comptable", comptable2: "comptable", directeur: "directeur", sg: "secretaire_general",
  president: "president", tresorier: "tresorier", projets: "charge_projets", genre: "chargee_genre", technique: "admin_technique",
};
const COMPTES_A_PART: Record<string, Partial<Utilisateur>> = {
  remplacant: { role: "secretaire", remplacantJusquau: "2099-12-31" }, expire: { role: "secretaire", remplacantJusquau: "2026-07-31" }, inactif: { role: "superadmin", actif: false },
};
/** Séries semées par `APPAREILS`. */
const SERIES = Object.fromEntries(Object.keys(ROLES).map((uid, i) => [uid, "ABCDEFGHIJKLMNOP"[i]!]));
export const APPAREILS = Object.fromEntries(Object.entries(SERIES).map(([uid, serie]) => [`appareils/${serie}`, { uid, creeLe: 1 }]));

const clients = new Map<string, Firestore>();
/** À appeler après chaque remise à zéro de la base. */
export function oublier() {
  memoire.clear();
  clients.clear();
}

/** La personne se sert de l'application : les écritures qui suivent partent avec son compte. */
export function comme(env: RulesTestEnvironment, uid: string): Utilisateur {
  if (!clients.has(uid)) clients.set(uid, en(env, uid));
  base = clients.get(uid)!;
  const role = lireRole(ROLES[uid]!) as Role;
  ouvrirSession({ uid, role });
  definirAssistance(uid, null);
  if (role === "superadmin") definirMotif(uid, "Essai des règles");
  const cle = `fgo:appareil:demo-fgo:${uid}`;
  if (!memoire.has(cle)) memoire.set(cle, JSON.stringify({ serie: SERIES[uid], recu: 0, membre: 0 }));
  return { uid, nom: uid, email: `${uid}@exemple.org`, role, actif: true, remplacantJusquau: null };
}

/** Le super admin agit au nom de cette personne. */
export function aider(env: RulesTestEnvironment, uid: string, plus: Partial<Utilisateur> = {}): Utilisateur {
  const admin = comme(env, "admin");
  definirAssistance("admin", { pour: { ...admin, uid, nom: uid, role: (lireRole(ROLES[uid] ?? null) ?? "secretaire") as Role, ...COMPTES_A_PART[uid], ...plus }, motif: "Téléphone en panne" });
  return admin;
}

const saisies = (): { uid: string; etat: string; resume: string }[] => JSON.parse(memoire.get("fgo:saisies") ?? "[]");

/** Attend le sort des envois en cours ; rend le résumé de ceux que les règles ont refusés, puis les oublie. */
export async function refusees(): Promise<string[]> {
  for (let i = 0; i < 500 && saisies().some((s) => s.etat === "attente"); i++) await new Promise((f) => setTimeout(f, 10));
  const r = saisies().map((s) => (s.etat === "attente" ? "sans réponse : " : "") + s.resume);
  memoire.delete("fgo:saisies");
  return r;
}
