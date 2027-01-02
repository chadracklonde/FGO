import { collection, doc, getDocs, limit, query, serverTimestamp } from "firebase/firestore";
import { versionDuBudget, type AvisDuTresorier, type Budget } from "../domaine/budget";
import type { Qualite } from "../domaine/circuit";
import type { SaisieComptage } from "../domaine/cloture";
import { nomDuCompte, type CompteDeTresorerie, type CompteId } from "../domaine/comptes";
import type { EtapeDesEtats } from "../domaine/etats";
import type { Utilisateur } from "../domaine/roles";
import { RUBRIQUES_DE_DEPART, type Rubrique } from "../domaine/rubriques";
import { auNom } from "./assistance";
import { ecrireEnLigne, envoyerLot, exigerConnexion, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

/** Ajoute les rubriques de départ qui manquent, sans toucher aux autres. Comptable, en ligne. */
export async function initialiserRubriques(uid: string, automatique?: string): Promise<void> {
  exigerConnexion();
  const deja = new Set((await getDocs(collection(db, "rubriques"))).docs.map((d) => d.id));
  const manquantes = RUBRIQUES_DE_DEPART.filter((r) => !deja.has(r.id));
  if (!manquantes.length) return;
  await ecrireEnLigne({ uid, action: "rubriques de départ créées", objet: "rubriques", ...(automatique && { automatique }) }, (lot) => {
    for (const { id, ...r } of manquantes) lot.set(doc(db, "rubriques", id), r);
  });
}

/** À la première ouverture par la comptabilité, sans rien demander. Une seule lecture quand les rubriques existent déjà. */
export async function preparerRubriques(uid: string): Promise<void> {
  if (!(await getDocs(query(collection(db, "rubriques"), limit(1)))).empty) return;
  await initialiserRubriques(uid, "Première ouverture des finances");
}

export const enregistrerRubrique = (uid: string, avant: Rubrique | null, { id, ...r }: Rubrique): Promise<void> =>
  ecrireEnLigne(
    { uid, action: avant ? "rubrique modifiée" : "rubrique créée", objet: `rubriques/${id}`, detail: r.nom, ...(avant && { avant: { nom: avant.nom, active: avant.active } }) },
    (lot) => lot.set(doc(db, "rubriques", id), r),
  );

/** Solde d'ouverture et mise en service d'un compte de trésorerie. */
export const reglerCompte = (uid: string, avant: CompteDeTresorerie, { id, ...c }: CompteDeTresorerie): Promise<void> =>
  ecrireEnLigne(
    { uid, action: "compte de trésorerie réglé", objet: `comptes/${id}`, avant: { actif: avant.actif, ouverture: avant.ouverture, ouvertLe: avant.ouvertLe, taux: avant.taux } },
    (lot) => lot.set(doc(db, "comptes", id), c),
  );

/** La saisie a déjà été contrôlée par `controlerComptage`. */
export function enregistrerComptage(u: Utilisateur, s: SaisieComptage & { montant: number; piece: string }): void {
  const id = nouvelId();
  const { piece, ...saisie } = s;
  void envoyerLot({ uid: u.uid, action: "compte rapproché", objet: `comptages/${id}`, resume: `Rapprochement : ${nomDuCompte(s.compte)}`, donnees: saisie, image: piece }, (lot) => {
    lot.set(doc(db, "copies_comptages", id), { image: piece });
    lot.set(doc(db, "comptages", id), { compte: s.compte, date: s.date, montant: s.montant, explication: s.explication.trim(), nonPointees: s.nonPointees, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });
  });
}

/** Sans retour possible. `soldes` vient du livre, à la fin de l'année ; `obstacles`, de `obstaclesALaCloture`. */
export async function cloturer(u: Utilisateur, annee: number, soldes: Record<CompteId, number>, taux: number, obstacles: string[]): Promise<void> {
  if (obstacles.length) throw new Error(obstacles.join(" "));
  await ecrireEnLigne({ uid: u.uid, action: "année close", objet: `exercices/${annee}` }, (lot) =>
    lot.set(doc(db, "exercices", String(annee)), { annee, soldes, taux, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() }));
}

/** Un seul document par année. Chaque version prend le rang suivant et reprend le circuit ; le journal garde la précédente. */
export async function enregistrerBudget(u: Utilisateur, avant: Budget | null, b: Pick<Budget, "annee" | "lignes">): Promise<void> {
  const rang = (avant?.rang ?? 0) + 1;
  await ecrireEnLigne({ uid: u.uid, action: avant ? "budget modifié" : "budget préparé", objet: `budgets/${b.annee}`, ...(avant && { avant: { lignes: avant.lignes } }) }, (lot) =>
    lot.set(doc(db, "budgets", String(b.annee)), { annee: b.annee, lignes: b.lignes, rang, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() }));
  signaler(u.uid, "budget", `${b.annee}_${rang}`);
}

const etapeDuBudget = async (u: Utilisateur, collection: string, budget: Budget, action: string, champs: object) => {
  const id = versionDuBudget(budget);
  await ecrireEnLigne({ uid: u.uid, action, objet: `budgets/${budget.annee}` }, (lot, lien) =>
    lot.set(doc(db, collection, id), { ...champs, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp(), ...lien }));
};

export async function transmettreBudget(u: Utilisateur, b: Budget, qualite: Qualite): Promise<void> {
  await etapeDuBudget(u, "transmissions_budgets", b, "budget transmis", { qualite });
  signaler(u.uid, "budget_transmis", versionDuBudget(b));
}
export async function donnerAvisBudget(u: Utilisateur, b: Budget, avis: AvisDuTresorier, observations: string): Promise<void> {
  await etapeDuBudget(u, "avis_budgets", b, "avis sur le budget", { avis, observations: observations.trim() });
  signaler(u.uid, "budget_avis", versionDuBudget(b));
}
/** La décision garde la copie des lignes. */
export async function deciderBudget(u: Utilisateur, b: Budget, approuve: boolean, motif: string, a: { qualite: Qualite; delegation?: string }): Promise<void> {
  await etapeDuBudget(u, "decisions_budgets", b, approuve ? "budget approuvé" : "budget renvoyé", {
    approuve, motif: motif.trim(), annee: b.annee, lignes: b.lignes, qualite: a.qualite, ...(a.delegation ? { delegation: a.delegation } : {}),
  });
  if (!approuve) signaler(u.uid, "budget_renvoye", versionDuBudget(b));
}

/** Les états de l'année close sont vérifiés par le Trésorier général, puis signés sur papier. */
export const marquerEtats = (u: Utilisateur, annee: number, etape: EtapeDesEtats): Promise<void> =>
  ecrireEnLigne({ uid: u.uid, action: etape === "verifies" ? "états annuels vérifiés" : "états annuels signés", objet: `exercices/${annee}` }, (lot, lien) =>
    lot.set(doc(db, "etats_annuels", `${annee}_${etape}`), { annee, etape, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp(), ...lien }));
