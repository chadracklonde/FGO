import { doc, serverTimestamp } from "firebase/firestore";
import { numeroDeBien, type Achat, type Bien, type SaisieAchat, type SaisieSortie } from "../domaine/inventaire";
import type { Utilisateur } from "../domaine/roles";
import { prochainNumero } from "./appareil";
import { auNom } from "./assistance";
import { envoyerLot } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

const signe = (u: Utilisateur) => ({ par: u.uid, parNom: auNom(u).nom });

/** Bien acheté : valeur et date viennent du paiement. Rend le numéro du bien. */
export function inscrireAchat(u: Utilisateur, a: Achat, s: SaisieAchat): string {
  let numero = "";
  const trace = { uid: u.uid, action: "bien inscrit", objet: `biens/${a.id}`, resume: "", donnees: s };
  void envoyerLot(trace, (lot, lien) => {
    numero = prochainNumero(lot, u.uid, "bien", a.id);
    trace.resume = `${numeroDeBien({ numero })}, ${s.designation.trim()}`;
    lot.set(doc(db, "biens", a.id), {
      numero, designation: s.designation.trim(), mode: "achat", origine: a.numero, date: a.date, cents: a.cents, emplacement: s.emplacement.trim(), detenteur: s.detenteur.trim(), etat: s.etat,
      ...signe(u), creeLe: serverTimestamp(), ...lien,
    });
  });
  return numero;
}

export type Lieu = Pick<Bien, "emplacement" | "detenteur" | "etat">;
export function modifierBien(u: Utilisateur, b: Bien, l: Lieu): void {
  const avant = { emplacement: b.emplacement, detenteur: b.detenteur, etat: b.etat };
  void envoyerLot({ uid: u.uid, action: "bien déplacé ou remis", objet: `biens/${b.id}`, resume: numeroDeBien(b), donnees: l, avant }, (lot) =>
    lot.update(doc(db, "biens", b.id), { emplacement: l.emplacement.trim(), detenteur: l.detenteur.trim(), etat: l.etat }));
}

/** `rang` : 1, puis un de plus après chaque refus. */
export function demanderSortie(u: Utilisateur, b: Bien, s: SaisieSortie, rang: number): void {
  const id = `${b.id}_${rang}`;
  void envoyerLot({ uid: u.uid, action: "sortie de bien demandée", objet: `sorties/${id}`, resume: `Sortie de ${numeroDeBien(b)}`, donnees: s }, (lot, lien) =>
    lot.set(doc(db, "sorties", id), {
      bienId: b.id, rang, motif: s.motif, datePrevue: s.datePrevue, prix: s.motif === "vente" ? s.prix : null, explication: s.explication.trim(), cents: b.cents, ...signe(u), le: serverTimestamp(), ...lien,
    }));
  signaler(u.uid, "sortie", id);
}

export const ouvrirInventaire = (u: Utilisateur, annee: number): void =>
  void envoyerLot({ uid: u.uid, action: "inventaire annuel ouvert", objet: `inventaires/${annee}`, resume: `Inventaire ${annee}` }, (lot) =>
    lot.set(doc(db, "inventaires", String(annee)), { annee, ouvertPar: u.uid, ouvertLe: serverTimestamp(), closLe: null, closPar: null, closParNom: "" }));

export const cloreInventaire = (u: Utilisateur, annee: number): void =>
  void envoyerLot({ uid: u.uid, action: "inventaire annuel terminé", objet: `inventaires/${annee}`, resume: `Inventaire ${annee}` }, (lot) =>
    lot.update(doc(db, "inventaires", String(annee)), { closLe: serverTimestamp(), closPar: u.uid, closParNom: auNom(u).nom }));

/** Bien vu, ou décoché, pendant l'inventaire annuel. */
export const pointer = (u: Utilisateur, annee: number, b: Bien, vu: boolean): void =>
  void envoyerLot({ uid: u.uid, action: vu ? "bien vu à l'inventaire" : "bien décoché à l'inventaire", objet: `biens/${b.id}`, resume: numeroDeBien(b) }, (lot) =>
    lot.set(doc(db, "pointages", `${annee}_${b.id}`), { annee, bienId: b.id, vu, ...signe(u), le: serverTimestamp() }));
