import { doc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { partVivante, type CartePublique } from "../domaine/carte";
import { toleranceCents } from "../domaine/montants";
import type { Utilisateur } from "../domaine/roles";
import { controlerAnnulation, partager, type SaisieVersement, type Versement } from "../domaine/versement";
import { prochainNumero } from "./appareil";
import { codeAleatoire, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { poserCarnet } from "./souches";

export interface RecuEmis {
  recuId: string;
  numero: string;
  versements: Versement[];
}

/** Carte du membre et sa copie publique recalculée. */
export interface MajCarte {
  code: string;
  copie: CartePublique;
}

function actualiserCarte(lot: WriteBatch, carte: MajCarte | null) {
  const champs = carte ? partVivante(carte.copie) : {};
  if (carte && Object.keys(champs).length) lot.update(doc(db, "cartes", carte.code), champs);
}

/**
 * Écrit en une seule opération le versement (deux si l'adhésion laisse un surplus), la recette,
 * le numéro et la copie publique du reçu. N'attend pas le serveur. La saisie a déjà été contrôlée.
 */
export function encaisser(u: Utilisateur, membreId: string, s: SaisieVersement & { montant: number }, resteAdhesionCents: number, seuilResteCdf: number, souche: string | null, carte: MajCarte | null): RecuEmis {
  const recuId = nouvelId();
  const codePublic = codeAleatoire();
  const parts = partager(s.nature, s.montant, s.devise, s.taux, resteAdhesionCents);
  let recu!: RecuEmis;
  const trace = { uid: u.uid, action: "versement", objet: `versements/${recuId}`, resume: "", donnees: { membreId, ...s } };
  void envoyerLot(trace, (lot) => {
    const numero = prochainNumero(lot, u.uid, "recu", recuId);
    trace.resume = `Versement ${numero}`;
    const versements = parts.map((p, i): Versement => ({
      id: i ? `${recuId}_cotisation` : recuId,
      recuId,
      numero,
      membreId,
      ...p,
      devise: s.devise,
      taux: s.taux,
      toleranceCents: toleranceCents(seuilResteCdf, s.devise, s.taux),
      date: s.date,
      caisse: s.caisse,
      recu: s.recu,
      numeroCarnet: s.recu === "manuel" ? s.numeroCarnet!.trim() : null,
      encaissePar: u.uid,
      encaisseParNom: u.nom,
      codePublic,
    }));
    for (const { id, ...v } of versements) {
      lot.set(doc(db, "versements", id), { ...v, creeLe: serverTimestamp() });
      lot.set(doc(db, "ecritures", id), {
        type: "recette",
        rubrique: v.type,
        versementId: id,
        recuId,
        date: v.date,
        annee: Number(v.date.slice(0, 4)),
        montant: v.montant,
        devise: v.devise,
        taux: v.taux,
        cents: v.cents,
        compte: `${v.caisse}_${v.devise.toLowerCase()}`,
        libelle: `Reçu ${numero}`,
        saisiPar: u.uid,
      });
    }
    lot.set(doc(db, "recus_publics", codePublic), { numero, date: s.date, montant: s.montant, devise: s.devise, annule: false });
    if (s.recu === "manuel") poserCarnet(lot, u.uid, recuId, s.numeroCarnet!, souche);
    actualiserCarte(lot, carte);
    recu = { recuId, numero, versements };
  });
  return recu;
}

/** Demande l'annulation d'un reçu. Il compte toujours tant qu'elle n'est pas approuvée. */
export function demanderAnnulation(u: Utilisateur, v: Versement, motif: string): void {
  const refus = controlerAnnulation(motif);
  if (refus.length) throw new Error(refus[0]);
  void envoyerLot(
    { uid: u.uid, action: "annulation demandée", objet: `versements/${v.recuId}`, resume: `Annulation du reçu ${v.numero}`, donnees: { motif } },
    (lot) => lot.set(doc(db, "annulations", v.recuId), { motif: motif.trim(), demandeePar: u.uid, le: serverTimestamp() }),
  );
}

/** Le secrétaire général approuve en déclarant l'absence du Directeur exécutif. */
export function approuverAnnulation(u: Utilisateur, v: Versement, carte: MajCarte | null): void {
  void envoyerLot(
    { uid: u.uid, action: "annulation approuvée", objet: `versements/${v.recuId}`, resume: `Approbation de l'annulation ${v.numero}` },
    (lot) => {
      lot.set(doc(db, "approbations", v.recuId), { par: u.uid, le: serverTimestamp(), absenceDirecteur: u.role === "secretaire_general" });
      lot.update(doc(db, "recus_publics", v.codePublic), { annule: true });
      actualiserCarte(lot, carte);
    },
  );
}
