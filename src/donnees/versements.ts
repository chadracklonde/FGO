import { deleteField, doc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { partVivante, type CartePublique } from "../domaine/carte";
import type { DetailDeVersement } from "../domaine/publique";
import type { Utilisateur } from "../domaine/roles";
import { controlerAnnulation, preparerVersements, type Annulation, type SaisieVersement, type Versement } from "../domaine/versement";
import { prochainNumero, reserverNumero } from "./appareil";
import { auNom } from "./assistance";
import { codeAleatoire, decision, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { publierDetail } from "./publique";
import { signaler } from "./signaux";
import { poserCarnet } from "./souches";

export interface RecuEmis {
  recuId: string;
  numero: string;
  codePublic: string;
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
 * `repris` garde l'identité d'un reçu déjà remis, quand sa saisie refusée est renvoyée.
 */
export function encaisser(u: Utilisateur, membreId: string, s: SaisieVersement & { montant: number }, resteAdhesionCents: number, seuilResteCdf: number, souche: string | null, carte: MajCarte | null, detail: DetailDeVersement | null = null, repris?: Pick<RecuEmis, "recuId" | "codePublic"> & { numero: string | null }): RecuEmis {
  const recuId = repris?.recuId ?? nouvelId();
  const codePublic = repris?.codePublic ?? codeAleatoire();
  let recu!: RecuEmis;
  const trace = { uid: u.uid, action: "versement", objet: `versements/${recuId}`, resume: "", donnees: {}, image: souche };
  void envoyerLot(trace, (lot, lien) => {
    const numero = repris?.numero ?? prochainNumero(lot, u.uid, "recu", recuId);
    if (repris?.numero) reserverNumero(lot, "recu", numero, recuId);
    trace.resume = `Versement ${numero}`;
    trace.donnees = { membreId, ...s, recuId, numero, codePublic };
    const versements = preparerVersements(s, membreId, resteAdhesionCents, seuilResteCdf, { recuId, numero, encaissePar: u.uid, encaisseParNom: auNom(u).nom, codePublic, ...lien });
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
    recu = { recuId, numero, codePublic, versements };
  });
  if (detail) publierDetail(codePublic, detail);
  return recu;
}

/** Demande l'annulation d'un reçu. Il compte toujours tant qu'elle n'est pas approuvée. */
export function demanderAnnulation(u: Utilisateur, v: Versement, motif: string, rang: number): void {
  const refus = controlerAnnulation(motif);
  if (refus.length) throw new Error(refus[0]);
  void envoyerLot(
    { uid: u.uid, action: "annulation demandée", objet: `versements/${v.recuId}`, resume: `Annulation du reçu ${v.numero}`, donnees: { motif } },
    (lot, lien) => lot.set(doc(db, "annulations", v.recuId), { motif: motif.trim(), demandeePar: u.uid, demandeeParNom: auNom(u).nom, le: serverTimestamp(), rang, ...lien }),
  );
  signaler(u.uid, "annulation", v.recuId);
}

type DemandeJugee = Pick<Annulation, "rang" | "demandeePar">;

/** Le secrétaire général approuve en déclarant l'absence du Directeur exécutif. */
export function approuverAnnulation(u: Utilisateur, v: Versement, demande: DemandeJugee, carte: MajCarte | null): void {
  void envoyerLot(
    { uid: u.uid, action: "annulation approuvée", objet: `versements/${v.recuId}`, resume: `Approbation de l'annulation ${v.numero}`, saisiePar: demande.demandeePar },
    (lot, lien) => {
      lot.set(doc(db, "approbations", v.recuId), { ...decision(u, lien), rang: demande.rang });
      lot.update(doc(db, "recus_publics", v.codePublic), { annule: true, detail: deleteField() });
      actualiserCarte(lot, carte);
    },
  );
}

/** Le reçu reste valable. La demande peut être refaite. */
export function refuserAnnulation(u: Utilisateur, v: Versement, demande: DemandeJugee): void {
  void envoyerLot(
    { uid: u.uid, action: "annulation refusée", objet: `versements/${v.recuId}`, resume: `Refus de l'annulation ${v.numero}`, saisiePar: demande.demandeePar },
    (lot, lien) => lot.set(doc(db, "refus_annulations", v.recuId), { ...decision(u, lien), rang: demande.rang }),
  );
}
