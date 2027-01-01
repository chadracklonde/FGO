import { doc, serverTimestamp } from "firebase/firestore";
import type { Agent } from "../domaine/agents";
import { totalEnCents } from "../domaine/circuit";
import type { CompteId } from "../domaine/comptes";
import type { Depense } from "../domaine/depenses";
import { nomLong } from "../domaine/mois";
import { equivalentCents } from "../domaine/montants";
import { ecritureDePaie, LIBELLE_AVANCE, sommesDePaie, totauxDePaie, type LigneDePaie, type Paie, type SaisieAvance } from "../domaine/paie";
import type { Utilisateur } from "../domaine/roles";
import type { Devise, Mois } from "../domaine/types";
import { saisirDepense } from "./depenses";
import { auNom } from "./assistance";
import { envoyerLot } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

/** La dépense à approuver ne nomme personne ; le détail est réservé à qui voit les agents. */
export function demanderAvance(u: Utilisateur, a: Pick<Agent, "id">, s: SaisieAvance & { montant: number; mensualite: number }): Depense {
  const { motif, mensualite, ...somme } = s;
  return saisirDepense(u, { ...somme, rubrique: "avance", libelle: LIBELLE_AVANCE, beneficiaire: "" }, null, { joindre: (lot, id) =>
    lot.set(doc(db, "avances", id), { agentId: a.id, montant: s.montant, devise: s.devise, date: s.date, motif: motif.trim(), mensualite, creePar: u.uid, creeLe: serverTimestamp() }) });
}

export const nomDeListe = (p: Pick<Paie, "mois" | "rang">) => `paie de ${nomLong(p.mois).toLowerCase()}${p.rang > 1 ? `, liste ${p.rang}` : ""}`;

/** Envoie la liste à approuver. `rang` : 1, ou un de plus que la dernière liste du mois. */
export function envoyerPaie(u: Utilisateur, mois: Mois, rang: number, lignes: Record<string, LigneDePaie>, taux: number | null): Paie {
  const totaux = totauxDePaie(lignes);
  const p: Paie = { id: `${mois}_${rang}`, mois, rang, lignes, totaux, taux, cents: totalEnCents(sommesDePaie(totaux), taux)!, prepareePar: u.uid, prepareeParNom: auNom(u).nom };
  void envoyerLot({ uid: u.uid, action: "paie préparée", objet: `paies/${p.id}`, resume: `Préparation de la ${nomDeListe(p)}` }, (lot, lien) => {
    Object.assign(p, lien);
    const { id, ...champs } = p;
    lot.set(doc(db, "paies", id), { ...champs, creeLe: serverTimestamp() });
  });
  signaler(u.uid, "paie", p.id);
  return p;
}

/** Une dépense par devise, au total de la liste. La liste est déjà approuvée. */
export function payerPaie(u: Utilisateur, p: Paie, s: { comptes: Record<Devise, CompteId>; taux: number; date: string }): void {
  void envoyerLot({ uid: u.uid, action: "paie payée", objet: `paies/${p.id}`, resume: `Paiement de la ${nomDeListe(p)}`, donnees: s }, (lot) => {
    for (const devise of ["USD", "CDF"] as const) {
      const montant = p.totaux[devise];
      if (montant === 0) continue;
      lot.set(doc(db, "ecritures", ecritureDePaie(p.id, devise)), {
        type: "depense", rubrique: "remuneration", paieId: p.id, date: s.date, annee: Number(s.date.slice(0, 4)), montant, devise, taux: s.taux,
        cents: equivalentCents(montant, devise, s.taux), compte: s.comptes[devise], libelle: `Rémunérations, ${nomLong(p.mois).toLowerCase()}`, saisiPar: u.uid, creeLe: serverTimestamp(),
      });
    }
  });
}
