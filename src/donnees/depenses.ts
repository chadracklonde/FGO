import { doc, getDoc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import type { CompteId } from "../domaine/comptes";
import type { Depense, SaisieDepense, SaisiePaiement } from "../domaine/depenses";
import { equivalentCents } from "../domaine/montants";
import type { Utilisateur } from "../domaine/roles";
import { prochainNumero } from "./appareil";
import { auNom } from "./assistance";
import { envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

export type NatureDePiece = "facture" | "bon";

function poserPaiement(lot: WriteBatch, u: Utilisateur, d: Omit<Depense, "id"> & { id: string }, p: { compte: CompteId; taux: number; date: string }) {
  lot.set(doc(db, "ecritures", d.id), {
    type: "depense", rubrique: d.rubrique, depenseId: d.id, date: p.date, annee: Number(p.date.slice(0, 4)),
    montant: d.montant, devise: d.devise, taux: p.taux, cents: equivalentCents(d.montant, d.devise, p.taux),
    compte: p.compte, libelle: d.libelle, saisiPar: u.uid, creeLe: serverTimestamp(),
  });
}

function poserPiece(lot: WriteBatch, u: Utilisateur, depenseId: string, nature: NatureDePiece, image: string) {
  lot.set(doc(db, "pieces", `${depenseId}_${nature}`), { depenseId, nature, image, par: u.uid, le: serverTimestamp() });
}

/**
 * Enregistre une dépense à approuver. Sur bon signé, elle part payée, avec la photo du bon.
 * La saisie a déjà été contrôlée. `joindre` ajoute au même lot le détail d'une avance.
 */
export function saisirDepense(u: Utilisateur, s: SaisieDepense & { montant: number }, facture: string | null, joindre?: (lot: WriteBatch, id: string) => void): Depense {
  const id = nouvelId();
  let d!: Depense;
  const { bon, ...reste } = s;
  const trace = { uid: u.uid, action: "dépense saisie", objet: `depenses/${id}`, resume: "", donnees: { ...reste, bon: bon && { compte: bon.compte } }, image: bon?.image ?? facture };
  void envoyerLot(trace, (lot, lien) => {
    const numero = prochainNumero(lot, u.uid, "depense", id);
    trace.resume = `Dépense ${numero}`;
    d = {
      id, numero, rubrique: s.rubrique, libelle: s.libelle.trim(), beneficiaire: s.beneficiaire.trim(), date: s.date, montant: s.montant, devise: s.devise, taux: s.taux,
      cents: equivalentCents(s.montant, s.devise, s.taux), bon: bon !== null, saisiPar: u.uid, saisiParNom: auNom(u).nom, ...lien,
    };
    const { id: _, ...champs } = d;
    lot.set(doc(db, "depenses", id), { ...champs, creeLe: serverTimestamp() });
    if (facture) poserPiece(lot, u, id, "facture", facture);
    if (bon) {
      poserPiece(lot, u, id, "bon", bon.image!);
      poserPaiement(lot, u, d, { compte: bon.compte, taux: s.taux, date: s.date });
    }
    joindre?.(lot, id);
  });
  signaler(u.uid, "depense", id);
  return d;
}

export function deciderDepense(u: Utilisateur, d: Pick<Depense, "id" | "numero" | "saisiPar">, approuve: boolean, motif: string): void {
  void envoyerLot(
    { uid: u.uid, action: approuve ? "dépense approuvée" : "dépense rejetée", objet: `depenses/${d.id}`, resume: `${approuve ? "Approbation" : "Rejet"} de la dépense ${d.numero}`, saisiePar: d.saisiPar },
    (lot, lien) => lot.set(doc(db, "decisions_depenses", d.id), { approuve, motif: motif.trim(), par: u.uid, parNom: auNom(u).nom, le: serverTimestamp(), ...lien }),
  );
}

/** Paie en une fois le montant approuvé. Un second paiement, même d'un autre appareil, est refusé par le serveur. */
export function payerDepense(u: Utilisateur, d: Depense, s: SaisiePaiement): void {
  void envoyerLot(
    { uid: u.uid, action: "dépense payée", objet: `depenses/${d.id}`, resume: `Paiement de la dépense ${d.numero}`, donnees: s },
    (lot) => poserPaiement(lot, u, d, s),
  );
}

export function ajouterPiece(u: Utilisateur, d: Pick<Depense, "id" | "numero">, nature: NatureDePiece, image: string): void {
  void envoyerLot(
    { uid: u.uid, action: "pièce ajoutée", objet: `depenses/${d.id}`, resume: `Pièce de la dépense ${d.numero}`, image },
    (lot) => poserPiece(lot, u, d.id, nature, image),
  );
}

export async function lirePiece(depenseId: string, nature: NatureDePiece): Promise<string | null> {
  const s = await getDoc(doc(db, "pieces", `${depenseId}_${nature}`)).catch(() => null);
  return s?.exists() ? (s.data().image as string) : null;
}
