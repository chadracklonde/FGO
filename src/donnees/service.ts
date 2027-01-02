import { doc, getDocFromServer, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { numeroDAgent } from "../domaine/agents";
import type { Agent } from "../domaine/agents";
import { copieRetiree, copieService, type CarteDeService, type CopieService, type Support, numeroDeService } from "../domaine/service";
import type { Utilisateur } from "../domaine/roles";
import { prochainNumero } from "./appareil";
import { auNom } from "./assistance";
import { codeAleatoire, decision, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

function poserCarte(lot: WriteBatch, u: Utilisateur, a: Agent, photo: string, delivreeLe: string, expireLe: string): CarteDeService {
  const code = codeAleatoire();
  const numero = prochainNumero(lot, u.uid, "service", code);
  const copie = copieService(a, numero, photo, delivreeLe, expireLe);
  const carte = { agentId: a.id, numero, etat: "active" as const, delivreeLe, expireLe, copie };
  lot.set(doc(db, "cartes_service", code), { ...carte, creePar: u.uid, le: serverTimestamp() });
  lot.set(doc(db, "services_publics", code), copie);
  signaler(u.uid, "carte_service", code);
  return { code, ...carte };
}

/** Elle attend la validation du Directeur exécutif, ou du secrétaire général en son absence. Une fonction qui change demande une nouvelle carte. */
export function preparerCarteService(u: Utilisateur, a: Agent, photo: string, delivreeLe: string, expireLe: string): CarteDeService {
  let carte!: CarteDeService;
  void envoyerLot({ uid: u.uid, action: "carte de service préparée", objet: `agents/${a.id}`, resume: `Carte de service de ${numeroDAgent(a.matricule)}` }, (lot) => { carte = poserCarte(lot, u, a, photo, delivreeLe, expireLe); });
  return carte;
}

/** `fonction` : titre de la personne qui valide. Son nom et son titre s'impriment avec sa signature, comme sur une carte de membre. */
export function validerCarteService(u: Utilisateur, c: CarteDeService, fonction: string): void {
  void envoyerLot({ uid: u.uid, action: "carte de service validée", objet: `agents/${c.agentId}`, resume: `Validation de la carte de service ${numeroDeService(c.numero)}` }, (lot, lien) => {
    lot.set(doc(db, "validations_service", c.code), { ...decision(u, lien), nom: auNom(u).nom, fonction });
    lot.set(doc(db, "services_publics", c.code), { ...c.copie, etat: "valable" });
  });
}

function poserEtat(lot: WriteBatch, c: CarteDeService, etat: CarteDeService["etat"], validee: boolean) {
  lot.update(doc(db, "cartes_service", c.code), { etat });
  const publique: CopieService = etat === "active" ? { ...c.copie, etat: validee ? "valable" : "a_valider" } : copieRetiree(c.copie, etat);
  lot.set(doc(db, "services_publics", c.code), publique);
}

const ACTIONS = { active: "rétablie", suspendue: "suspendue", perdue: "déclarée perdue", annulee: "annulée" };

/** Une carte suspendue peut être rétablie. Une carte perdue ou annulée ne revient pas. */
export function changerEtatService(u: Utilisateur, c: CarteDeService, etat: CarteDeService["etat"], validee: boolean): void {
  void envoyerLot({ uid: u.uid, action: `carte de service ${ACTIONS[etat]}`, objet: `agents/${c.agentId}`, resume: `Carte de service ${numeroDeService(c.numero)} ${ACTIONS[etat]}` }, (lot) => poserEtat(lot, c, etat, validee));
}

/** `motif` : « perdue », ou « annulee » quand la carte est refaite après une modification. */
export function remplacerCarteService(u: Utilisateur, ancienne: CarteDeService, a: Agent, photo: string, delivreeLe: string, expireLe: string, motif: "perdue" | "annulee" = "perdue"): CarteDeService {
  let carte!: CarteDeService;
  void envoyerLot({ uid: u.uid, action: motif === "perdue" ? "carte de service perdue, remplacée" : "carte de service refaite", objet: `agents/${a.id}`, resume: `Remplacement de la carte de service ${numeroDeService(ancienne.numero)}` }, (lot) => {
    poserEtat(lot, ancienne, motif, false);
    carte = poserCarte(lot, u, a, photo, delivreeLe, expireLe);
  });
  return carte;
}

export function noterImpressionService(u: Utilisateur, c: CarteDeService, signee: boolean, support: Support): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "carte de service imprimée", objet: `agents/${c.agentId}`, resume: `Impression de la carte de service ${numeroDeService(c.numero)}` }, (lot) =>
    lot.set(doc(db, "impressions_service", id), { code: c.code, signee, support, par: u.uid, le: serverTimestamp() }));
}

/** Fin de l'engagement. `cartes` : celles de l'agent qui sont actives ou suspendues ; elles sont annulées dans le même envoi. */
export function terminerEngagement(u: Utilisateur, a: Agent, fin: string, cartes: CarteDeService[]): void {
  void envoyerLot({ uid: u.uid, action: "engagement terminé", objet: `agents/${a.id}`, resume: `Fin de l'engagement de ${numeroDAgent(a.matricule)}`, avant: { fin: a.fin } }, (lot) => {
    lot.update(doc(db, "agents", a.id), { fin });
    for (const c of cartes) poserEtat(lot, c, "annulee", false);
  });
}

/** Toujours sur le serveur : une carte a pu être retirée depuis. */
export async function lireCopieService(code: string): Promise<CopieService | null> {
  const s = await getDocFromServer(doc(db, "services_publics", code));
  return s.exists() ? (s.data() as CopieService) : null;
}
