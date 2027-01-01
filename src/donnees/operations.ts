import { deleteField, doc, serverTimestamp } from "firebase/firestore";
import { deviseDuCompte, nomDuCompte } from "../domaine/comptes";
import { equivalentCents } from "../domaine/montants";
import { estUnChange, tauxDuChange, type Cible, type DemandeFinance, type SaisieMouvement, type SaisieRecette } from "../domaine/operations";
import type { Utilisateur } from "../domaine/roles";
import { auNom } from "./assistance";
import { decision, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

/** Recette autre qu'une cotisation. La saisie a déjà été contrôlée. Rend l'identifiant de l'écriture. */
export function enregistrerRecette(u: Utilisateur, s: SaisieRecette & { montant: number }): string {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "recette saisie", objet: `ecritures/${id}`, resume: `Recette : ${s.libelle.trim()}`, donnees: s }, (lot) =>
    lot.set(doc(db, "ecritures", id), {
      type: "recette", rubrique: s.rubrique, date: s.date, annee: Number(s.date.slice(0, 4)), montant: s.montant, devise: s.devise, taux: s.taux,
      cents: equivalentCents(s.montant, s.devise, s.taux), compte: s.compte, libelle: s.libelle.trim(), saisiPar: u.uid, creeLe: serverTimestamp(),
      ...(s.avanceId && { avanceId: s.avanceId }),
    }));
  return id;
}

/** Virement ou change entre deux comptes. */
export function enregistrerMouvement(u: Utilisateur, s: SaisieMouvement & { montantDe: number; montantVers: number }): string {
  const id = nouvelId();
  const change = estUnChange(s);
  const enDollars = deviseDuCompte(s.de) === "USD";
  const taux = change ? tauxDuChange(enDollars ? s.montantDe : s.montantVers, enDollars ? s.montantVers : s.montantDe) : s.taux;
  void envoyerLot(
    { uid: u.uid, action: change ? "change enregistré" : "virement enregistré", objet: `mouvements/${id}`, resume: `${nomDuCompte(s.de)} vers ${nomDuCompte(s.vers).toLowerCase()}`, donnees: s },
    (lot) => lot.set(doc(db, "mouvements", id), {
      type: change ? "change" : "virement", de: s.de, vers: s.vers, montantDe: s.montantDe, montantVers: s.montantVers, taux, date: s.date, annee: Number(s.date.slice(0, 4)),
      libelle: s.libelle.trim(), saisiPar: u.uid, creeLe: serverTimestamp(),
    }),
  );
  return id;
}

/** `resume` nomme l'opération dans la liste des saisies en attente. `rang` : 1, puis un de plus après chaque refus. */
export function demanderAnnulationFinance(u: Utilisateur, cible: Cible, id: string, resume: string, motif: string, rang: number): void {
  void envoyerLot({ uid: u.uid, action: "annulation demandée", objet: `${cible}/${id}`, resume: `Annulation : ${resume}`, donnees: { motif } }, (lot, lien) =>
    lot.set(doc(db, "demandes_finances", id), { cible, motif: motif.trim(), demandeePar: u.uid, demandeeParNom: auNom(u).nom, le: serverTimestamp(), rang, ...lien }));
  signaler(u.uid, "annulation_finance", id);
}

/** `codePublic` : reçu du don annulé, à marquer dans le même envoi. Le secrétaire général décide en déclarant l'absence du Directeur exécutif. */
export function deciderAnnulationFinance(u: Utilisateur, d: Pick<DemandeFinance, "id" | "cible" | "rang" | "demandeePar">, approuve: boolean, codePublic?: string): void {
  void envoyerLot({ uid: u.uid, action: approuve ? "annulation approuvée" : "annulation refusée", objet: `${d.cible}/${d.id}`, resume: `${approuve ? "Approbation" : "Refus"} d'une annulation`, saisiePar: d.demandeePar }, (lot, lien) => {
    lot.set(doc(db, "decisions_finances", d.id), { ...decision(u, lien), approuve, rang: d.rang });
    if (approuve && codePublic) lot.update(doc(db, "recus_publics", codePublic), { annule: true, detail: deleteField() });
  });
}
