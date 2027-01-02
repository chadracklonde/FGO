import { doc, serverTimestamp } from "firebase/firestore";
import { totalEnCents, type Qualite } from "../domaine/circuit";
import type { Activite, DemandeDeFinancement, Indicateur, Mesure, Projet } from "../domaine/projets";
import type { ListeDeDepenses } from "../domaine/depenses-projet";
import type { Rapport } from "../domaine/rapports";
import type { Utilisateur } from "../domaine/roles";
import { auNom } from "./assistance";
import { envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

const signe = (u: Utilisateur) => ({ par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });

export type SaisieProjet = Omit<Projet, "id" | "creePar" | "creeLe">;

/** Sans identifiant, le projet est créé. Le journal garde l'ancien budget et l'ancien état. */
export function enregistrerProjet(u: Utilisateur, p: SaisieProjet, avant?: Projet): string {
  const id = avant?.id ?? nouvelId();
  void envoyerLot(
    { uid: u.uid, action: avant ? "projet modifié" : "projet créé", objet: `projets/${id}`, resume: p.nom, donnees: p, ...(avant && { avant: { etat: avant.etat, budget: avant.budget } }) },
    (lot) => (avant ? lot.update(doc(db, "projets", id), { ...p }) : lot.set(doc(db, "projets", id), { ...p, creePar: u.uid, creeLe: serverTimestamp() })),
  );
  return id;
}

/** `avant` : activité renvoyée que cette saisie corrige. Elle repart au Directeur exécutif. */
export function enregistrerActivite(u: Utilisateur, a: Pick<Activite, "projetId" | "titre" | "date" | "lieu" | "compteRendu">, avant?: Activite): void {
  const id = avant?.id ?? nouvelId();
  void envoyerLot({ uid: u.uid, action: avant ? "activité corrigée" : "activité soumise", objet: `activites/${id}`, resume: a.titre, donnees: a }, (lot) =>
    lot.set(doc(db, "activites", id), { ...a, rang: (avant?.rang ?? 0) + 1, ...signe(u) }));
  signaler(u.uid, "activite", id);
}

export function validerActivite(u: Utilisateur, a: Activite, valide: boolean, motif: string, qualite: Qualite): void {
  void envoyerLot({ uid: u.uid, action: valide ? "activité validée" : "activité renvoyée", objet: `activites/${a.id}`, resume: a.titre, saisiePar: a.par }, (lot, lien) =>
    lot.set(doc(db, "validations_activites", a.id), { valide, motif: motif.trim(), rang: a.rang, qualite, ...signe(u), ...lien }));
  if (!valide) signaler(u.uid, "activite_renvoyee", a.id);
}

export function enregistrerIndicateur(u: Utilisateur, i: Pick<Indicateur, "projetId" | "nom" | "unite" | "cible">): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "indicateur ajouté", objet: `indicateurs/${id}`, resume: i.nom, donnees: i }, (lot) => lot.set(doc(db, "indicateurs", id), { ...i, ...signe(u) }));
}

export function ajouterMesure(u: Utilisateur, i: Indicateur, m: Pick<Mesure, "date" | "valeur">): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "résultat ajouté", objet: `mesures/${id}`, resume: i.nom, donnees: m }, (lot) =>
    lot.set(doc(db, "mesures", id), { indicateurId: i.id, projetId: i.projetId, ...m, ...signe(u) }));
}

export function demanderFinancement(u: Utilisateur, d: Pick<DemandeDeFinancement, "projetId" | "montant" | "devise" | "taux" | "objet">): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "financement demandé", objet: `demandes_financement/${id}`, resume: d.objet, donnees: d }, (lot, lien) =>
    lot.set(doc(db, "demandes_financement", id), { ...d, cents: totalEnCents([d], d.taux)!, ...signe(u), ...lien }));
  signaler(u.uid, "financement", id);
}

/** Rapport technique d'un projet ou rapport périodique de la chargée genre. Une fois transmis, il ne change plus. */
export function transmettreRapport(u: Utilisateur, r: Pick<Rapport, "type" | "projetId" | "periode" | "texte" | "chiffres">, depenses?: ListeDeDepenses): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "rapport transmis", objet: `rapports/${id}`, resume: r.periode, donnees: r }, (lot) => {
    lot.set(doc(db, "rapports", id), { ...r, ...signe(u) });
    // À part : la chargée genre lit les rapports, mais pas les dépenses des projets.
    if (depenses) lot.set(doc(db, "depenses_rapports", id), depenses);
  });
}

export function recevoirRapport(u: Utilisateur, r: Rapport, qualite: Qualite): void {
  void envoyerLot({ uid: u.uid, action: "rapport reçu", objet: `rapports/${r.id}`, resume: r.periode, saisiePar: r.par }, (lot, lien) =>
    lot.set(doc(db, "receptions_rapports", r.id), { qualite, ...signe(u), ...lien }));
}
