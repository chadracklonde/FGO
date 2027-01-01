import { collection, doc, getDocs, serverTimestamp } from "firebase/firestore";
import type { Budget } from "../domaine/budget";
import type { CompteDeTresorerie, CompteId } from "../domaine/comptes";
import type { Utilisateur } from "../domaine/roles";
import { RUBRIQUES_DE_DEPART, type Rubrique } from "../domaine/rubriques";
import { ecrireEnLigne, exigerConnexion } from "./envoi";
import { db } from "./firebase";

/** Ajoute les rubriques de départ qui manquent, sans toucher aux autres. Super admin, en ligne. */
export async function initialiserRubriques(uid: string): Promise<void> {
  exigerConnexion();
  const deja = new Set((await getDocs(collection(db, "rubriques"))).docs.map((d) => d.id));
  const manquantes = RUBRIQUES_DE_DEPART.filter((r) => !deja.has(r.id));
  if (!manquantes.length) return;
  await ecrireEnLigne({ uid, action: "rubriques de départ créées", objet: "rubriques" }, (lot) => {
    for (const { id, ...r } of manquantes) lot.set(doc(db, "rubriques", id), r);
  });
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

/** Sans retour possible. `soldes` vient du livre, à la fin de l'année. */
export const cloturer = (u: Utilisateur, annee: number, soldes: Record<CompteId, number>, taux: number): Promise<void> =>
  ecrireEnLigne({ uid: u.uid, action: "année close", objet: `exercices/${annee}` }, (lot) =>
    lot.set(doc(db, "exercices", String(annee)), { annee, soldes, taux, par: u.uid, parNom: u.nom, le: serverTimestamp() }));

/** Un seul document par année : la dernière version remplace la précédente, que le journal garde. */
export const enregistrerBudget = (uid: string, avant: Budget | null, b: Budget): Promise<void> =>
  ecrireEnLigne({ uid, action: avant ? "budget modifié" : "budget créé", objet: `budgets/${b.annee}`, ...(avant && { avant: { lignes: avant.lignes } }) }, (lot) =>
    lot.set(doc(db, "budgets", String(b.annee)), { annee: b.annee, lignes: b.lignes, par: uid, le: serverTimestamp() }));
