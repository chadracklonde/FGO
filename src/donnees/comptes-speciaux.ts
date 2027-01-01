import { doc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { compteDe, nomDuCompte, type CompteId } from "../domaine/comptes";
import { cleDuNom, estReversement, texteDuVirement, type CompteSpecial, type Virement } from "../domaine/comptes-speciaux";
import { aujourdhui } from "../domaine/mois";
import { equivalentCents } from "../domaine/montants";
import type { SaisieRecette } from "../domaine/operations";
import type { Utilisateur } from "../domaine/roles";
import type { Devise } from "../domaine/types";
import type { Caisse } from "../domaine/versement";
import { auNom } from "./assistance";
import { ecrireEnLigne, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

const signature = (u: Utilisateur) => ({ par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });

/** Demande d'ouverture. Le compte ne sert qu'après l'approbation du Directeur exécutif. */
export function ouvrirCompte(u: Utilisateur, s: { nom: string; lieu: Caisse; devise: Devise; projetId: string | null }): CompteId {
  const id = `${compteDe(s.lieu, s.devise)}_${nouvelId()}` as CompteId;
  const nom = s.nom.trim();
  void envoyerLot({ uid: u.uid, action: "ouverture de compte demandée", objet: `comptes_speciaux/${id}`, resume: `Compte spécial : ${nom}`, donnees: s }, (lot, lien) => {
    lot.set(doc(db, "comptes_speciaux", id), { nom, cle: cleDuNom(nom), projetId: s.projetId, fermeLe: null, ...signature(u), ...lien });
    lot.set(doc(db, "noms_comptes", cleDuNom(nom)), { compte: id });
  });
  signaler(u.uid, "compte_special", id);
  return id;
}

/** Les écritures gardent l'identifiant : seul le nom affiché change. */
export function renommerCompte(u: Utilisateur, c: Pick<CompteSpecial, "id" | "nom">, nouveau: string): void {
  const nom = nouveau.trim();
  void envoyerLot({ uid: u.uid, action: "compte renommé", objet: `comptes_speciaux/${c.id}`, resume: `Compte spécial : ${c.nom} devient ${nom}`, avant: { nom: c.nom } }, (lot) => {
    lot.update(doc(db, "comptes_speciaux", c.id), { nom, cle: cleDuNom(nom) });
    lot.set(doc(db, "noms_comptes", cleDuNom(nom)), { compte: c.id });
  });
}

/** Demande internet : une écriture gardée sur un autre appareil peut encore changer le solde. */
export const fermerCompte = (u: Utilisateur, c: Pick<CompteSpecial, "id" | "nom">): Promise<void> =>
  ecrireEnLigne({ uid: u.uid, action: "compte fermé", objet: `comptes_speciaux/${c.id}`, detail: `Compte spécial : ${c.nom}` }, (lot) =>
    lot.update(doc(db, "comptes_speciaux", c.id), { fermeLe: serverTimestamp() }));

/** Recette versée directement sur un compte spécial, avec son justificatif. */
export function recetteDirecte(u: Utilisateur, s: SaisieRecette & { montant: number }, image: string): string {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "recette saisie", objet: `ecritures/${id}`, resume: `Recette sur ${nomDuCompte(s.compte)} : ${s.libelle.trim()}`, donnees: s, image }, (lot) => {
    lot.set(doc(db, "ecritures", id), {
      type: "recette", rubrique: s.rubrique, date: s.date, annee: Number(s.date.slice(0, 4)), montant: s.montant, devise: s.devise, taux: s.taux,
      cents: equivalentCents(s.montant, s.devise, s.taux), compte: s.compte, libelle: s.libelle.trim(), saisiPar: u.uid, creeLe: serverTimestamp(),
    });
    lot.set(doc(db, "pieces_recettes", id), { image, par: u.uid, le: serverTimestamp() });
  });
  return id;
}

export function demanderVirement(u: Utilisateur, s: Pick<Virement, "de" | "vers" | "montant" | "taux">): string {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "virement demandé", objet: `virements/${id}`, resume: `Virement : ${texteDuVirement(s)}`, donnees: s }, (lot, lien) =>
    lot.set(doc(db, "virements", id), { de: s.de, vers: s.vers, montant: s.montant, taux: s.taux, ...signature(u), ...lien }));
  signaler(u.uid, "virement", id);
  return id;
}

/** Reste d'un compte spécial, rendu à un compte général après l'approbation du Directeur exécutif. Ni recette ni dépense. */
export function demanderReversement(u: Utilisateur, s: Pick<Virement, "de" | "vers" | "montant" | "taux"> & { motif: string; accord: string; projetId: string | null }, image: string | null): string {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "reversement demandé", objet: `virements/${id}`, resume: `Reversement : ${texteDuVirement(s)}`, donnees: s, image }, (lot, lien) => {
    lot.set(doc(db, "virements", id), {
      de: s.de, vers: s.vers, montant: s.montant, taux: s.taux, motif: s.motif.trim(), accord: s.accord.trim(), piece: !!image, projetId: s.projetId, ...signature(u), ...lien,
    });
    if (image) lot.set(doc(db, "pieces_virements", id), { image, par: u.uid, le: serverTimestamp() });
  });
  signaler(u.uid, "virement", id);
  return id;
}

/** À l'approbation, l'argent passe d'un compte à l'autre dans le même envoi. */
export const executerVirement = (v: Virement) => (lot: WriteBatch): void => {
  const date = aujourdhui();
  lot.set(doc(db, "mouvements", v.id), {
    type: "virement", de: v.de, vers: v.vers, montantDe: v.montant, montantVers: v.montant, taux: v.taux, date, annee: Number(date.slice(0, 4)),
    libelle: estReversement(v) ? `Reversement : ${v.motif}` : "Alimentation du compte spécial", ...(v.projetId ? { projetId: v.projetId } : {}), saisiPar: v.par, creeLe: serverTimestamp(),
  });
};
