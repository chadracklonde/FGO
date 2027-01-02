import { doc, serverTimestamp } from "firebase/firestore";
import type { Qualite } from "../domaine/circuit";
import type { Acte, ProcesVerbal } from "../domaine/conseil";
import type { Utilisateur } from "../domaine/roles";
import { auNom } from "./assistance";
import { envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

const signe = (u: Utilisateur) => ({ par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });
type Contenu = Pick<ProcesVerbal, "reunion" | "date" | "presents" | "decisions">;

/** Projet de procès-verbal, à corriger jusqu'à la copie signée. */
export function enregistrerPv(u: Utilisateur, numero: string, { reunion, date, presents, decisions }: Contenu, corrige: boolean): void {
  const p = { reunion, date, presents: presents.trim(), decisions: decisions.trim() };
  void envoyerLot({ uid: u.uid, action: corrige ? "procès-verbal corrigé" : "procès-verbal enregistré", objet: `proces_verbaux/${numero}`, resume: numero, donnees: p }, (lot) =>
    lot.set(doc(db, "proces_verbaux", numero), { ...p, signe: false, ...signe(u) }));
}

/** La copie signée fige le procès-verbal. */
export function joindreCopie(u: Utilisateur, { id, reunion, date, presents, decisions }: ProcesVerbal, image: string): void {
  void envoyerLot({ uid: u.uid, action: "copie signée jointe", objet: `proces_verbaux/${id}`, resume: id, image }, (lot) => {
    lot.set(doc(db, "copies_conseil", id), { image });
    lot.set(doc(db, "proces_verbaux", id), { reunion, date, presents, decisions, signe: true, ...signe(u) });
  });
}

/** Un acte ne se modifie pas. Une décision stratégique part au Président. */
export function enregistrerActe(u: Utilisateur, a: Pick<Acte, "numero" | "titre" | "texte" | "date" | "strategique" | "pv">): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: a.strategique ? "décision soumise au Président" : "acte enregistré", objet: `actes/${id}`, resume: `${a.numero}, ${a.titre}`, donnees: a }, (lot) =>
    lot.set(doc(db, "actes", id), { ...a, titre: a.titre.trim(), texte: a.texte.trim(), ...signe(u) }));
  if (a.strategique) signaler(u.uid, "acte", id);
}

export function validerActe(u: Utilisateur, a: Acte, valide: boolean, motif: string, q: { qualite: Qualite; delegation?: string }): void {
  void envoyerLot({ uid: u.uid, action: valide ? "décision stratégique validée" : "décision stratégique renvoyée", objet: `actes/${a.id}`, resume: `${a.numero}, ${a.titre}`, saisiePar: a.par }, (lot, lien) =>
    lot.set(doc(db, "validations_actes", a.id), { valide, motif: motif.trim(), qualite: q.qualite, ...(q.delegation ? { delegation: q.delegation } : {}), ...signe(u), ...lien }));
  if (!valide) signaler(u.uid, "acte_renvoye", a.id);
}
