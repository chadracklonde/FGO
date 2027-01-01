import { doc, getDoc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import type { CompteId } from "../domaine/comptes";
import type { Depense, SaisieDepense, SaisiePaiement } from "../domaine/depenses";
import { equivalentCents } from "../domaine/montants";
import type { Utilisateur } from "../domaine/roles";
import { peutEtreUnBien } from "../domaine/rubriques";
import { prochainNumero } from "./appareil";
import { auNom } from "./assistance";
import { envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

/** « bon » : bon signé des anciennes dépenses. */
export type NatureDePiece = "facture" | "bon";

function poserPaiement(lot: WriteBatch, u: Utilisateur, d: Depense, p: { compte: CompteId; taux: number; date: string }) {
  lot.set(doc(db, "ecritures", d.id), {
    type: "depense", rubrique: d.rubrique, depenseId: d.id, date: p.date, annee: Number(p.date.slice(0, 4)),
    montant: d.montant, devise: d.devise, taux: p.taux, cents: equivalentCents(d.montant, d.devise, p.taux),
    compte: p.compte, libelle: d.libelle, ...(d.projetId ? { projetId: d.projetId } : {}), saisiPar: u.uid, creeLe: serverTimestamp(),
  });
}

function poserPiece(lot: WriteBatch, u: Utilisateur, depenseId: string, image: string) {
  lot.set(doc(db, "pieces", `${depenseId}_facture`), { depenseId, nature: "facture", image, par: u.uid, le: serverTimestamp() });
}

/** Aide à un bénéficiaire dont cette dépense porte l'identifiant. */
export interface OptionsDeDepense {
  aide?: string;
  /** Ajoute au même lot le détail d'une avance. */
  joindre?: (lot: WriteBatch, id: string) => void;
}

/** Enregistre une demande de dépense avec son justificatif. Elle ne se paie qu'une fois approuvée. La saisie a déjà été contrôlée. */
export function saisirDepense(u: Utilisateur, s: SaisieDepense & { montant: number }, facture: string | null, o: OptionsDeDepense = {}): Depense {
  const id = o.aide ?? nouvelId();
  let d!: Depense;
  const trace = { uid: u.uid, action: "dépense saisie", objet: `depenses/${id}`, resume: "", donnees: { ...s, ...(o.aide ? { aide: o.aide } : {}) }, image: facture };
  void envoyerLot(trace, (lot, lien) => {
    const numero = prochainNumero(lot, u.uid, "depense", id);
    trace.resume = `Dépense ${numero}`;
    d = {
      id, numero, rubrique: s.rubrique, libelle: s.libelle.trim(), beneficiaire: s.beneficiaire.trim(), date: s.date, montant: s.montant, devise: s.devise, taux: s.taux,
      cents: equivalentCents(s.montant, s.devise, s.taux), ...(s.projetId ? { projetId: s.projetId } : {}), ...(o.aide ? { aide: true } : {}), saisiPar: u.uid, saisiParNom: auNom(u).nom, ...lien,
    };
    const { id: _, ...champs } = d;
    lot.set(doc(db, "depenses", id), { ...champs, creeLe: serverTimestamp() });
    if (facture) poserPiece(lot, u, id, facture);
    o.joindre?.(lot, id);
  });
  signaler(u.uid, "depense", id);
  return d;
}

/** Paie en une fois le montant approuvé. Un second paiement, même d'un autre appareil, est refusé par le serveur. */
export function payerDepense(u: Utilisateur, d: Depense, s: SaisiePaiement): void {
  void envoyerLot(
    { uid: u.uid, action: "dépense payée", objet: `depenses/${d.id}`, resume: `Paiement de la dépense ${d.numero}`, donnees: s },
    (lot) => {
      poserPaiement(lot, u, d, s);
      // Le secrétaire administratif ne lit pas les dépenses : cette copie lui dit lesquelles peuvent entrer à l'inventaire.
      if (peutEtreUnBien(d)) lot.set(doc(db, "achats", d.id), { numero: d.numero, libelle: d.libelle, date: s.date, cents: equivalentCents(d.montant, d.devise, s.taux) });
    },
  );
}

export function ajouterPiece(u: Utilisateur, d: Pick<Depense, "id" | "numero">, image: string): void {
  void envoyerLot(
    { uid: u.uid, action: "pièce ajoutée", objet: `depenses/${d.id}`, resume: `Pièce de la dépense ${d.numero}`, image },
    (lot) => poserPiece(lot, u, d.id, image),
  );
}

export async function lirePiece(depenseId: string, nature: NatureDePiece): Promise<string | null> {
  const s = await getDoc(doc(db, "pieces", `${depenseId}_${nature}`)).catch(() => null);
  return s?.exists() ? (s.data().image as string) : null;
}
