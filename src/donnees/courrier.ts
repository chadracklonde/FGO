import { doc, serverTimestamp } from "firebase/firestore";
import type { Archive, Courrier } from "../domaine/courrier";
import type { Utilisateur } from "../domaine/roles";
import { auNom } from "./assistance";
import { envoyerLot } from "./envoi";
import { db } from "./firebase";

const signe = (u: Utilisateur) => ({ par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });

/** Le numéro est l'identifiant : si un autre appareil l'a pris entre-temps, le serveur refuse et la saisie se reprend. */
export function inscrireCourrier(u: Utilisateur, numero: string, c: Pick<Courrier, "sens" | "date" | "correspondant" | "objet" | "oriente">, image: string | null): void {
  void envoyerLot({ uid: u.uid, action: c.sens === "recu" ? "courrier reçu inscrit" : "courrier envoyé inscrit", objet: `courriers/${numero}`, resume: numero, donnees: c, image }, (lot) => {
    lot.set(doc(db, "courriers", numero), { ...c, correspondant: c.correspondant.trim(), objet: c.objet.trim(), suite: c.sens === "recu" ? "a_traiter" : "envoye", ...signe(u) });
    if (image) lot.set(doc(db, "copies_courriers", numero), { image });
  });
}

export const marquerTraite = (u: Utilisateur, c: Courrier): void =>
  void envoyerLot({ uid: u.uid, action: "courrier traité", objet: `courriers/${c.id}`, resume: c.id }, (lot) => lot.update(doc(db, "courriers", c.id), { suite: "traite" }));

/** Le courrier reçoit une cote ; sa copie reste celle du registre. */
export function archiverCourrier(u: Utilisateur, c: Courrier, cote: string): void {
  void envoyerLot({ uid: u.uid, action: "courrier archivé", objet: `courriers/${c.id}`, resume: `${c.id}, cote ${cote}` }, (lot) => {
    lot.update(doc(db, "courriers", c.id), { suite: "archive" });
    lot.set(doc(db, "archives", cote), { titre: `${c.objet}, ${c.correspondant}`.slice(0, 300), classe: "courrier", date: c.date, lieu: "", courrier: c.id, ...signe(u) });
  });
}

export function archiver(u: Utilisateur, cote: string, a: Pick<Archive, "titre" | "classe" | "date" | "lieu">, image: string | null): void {
  void envoyerLot({ uid: u.uid, action: "document archivé", objet: `archives/${cote}`, resume: cote, donnees: a, image }, (lot) => {
    lot.set(doc(db, "archives", cote), { ...a, titre: a.titre.trim(), lieu: a.lieu.trim(), courrier: null, ...signe(u) });
    if (image) lot.set(doc(db, "copies_archives", cote), { image });
  });
}
