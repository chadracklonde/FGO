import { doc, serverTimestamp } from "firebase/firestore";
import type { Association } from "../domaine/association";
import { numeroDeDon, type Don, type Donateur, type SaisieDon } from "../domaine/dons";
import type { Bien } from "../domaine/inventaire";
import { equivalentCents } from "../domaine/montants";
import { detailDeDon } from "../domaine/publique";
import type { Utilisateur } from "../domaine/roles";
import { prochainNumero } from "./appareil";
import { auNom } from "./assistance";
import { codeAleatoire, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";
import { publierDetail } from "./publique";

/**
 * Enregistre le don, son reçu public et, selon le cas, le nouveau donateur, la recette ou le bien. La saisie a déjà été contrôlée.
 * Recette et bien portent l'identifiant du don : son annulation vaut pour eux.
 */
export function enregistrerDon(u: Utilisateur, s: SaisieDon & { montant: number }, donateur: Donateur | null, piece: string | null, publication?: { association: Association; projet: string }): { don: Don; bien: Bien | null } {
  const id = nouvelId();
  const argent = s.nature === "argent";
  const durable = !argent && s.durable;
  const nouveau = s.donateur === "nouveau" ? nouvelId() : null;
  let don!: Don;
  let bien: Bien | null = null;
  const trace = { uid: u.uid, action: "don enregistré", objet: `dons/${id}`, resume: "", donnees: s, image: piece };
  void envoyerLot(trace, (lot, lien) => {
    const signe = { par: u.uid, parNom: auNom(u).nom };
    const cents = equivalentCents(s.montant, s.devise, s.taux);
    don = {
      id, numero: prochainNumero(lot, u.uid, "don", id), date: s.date, nature: s.nature,
      donateurId: s.donateur === "anonyme" ? null : nouveau ?? donateur!.id, donateurNom: s.donateur === "anonyme" ? "" : nouveau ? s.nom.trim() : donateur!.nom,
      montant: s.montant, devise: s.devise, taux: s.taux, cents, compte: argent ? s.compte : null, description: argent ? "" : s.description.trim(), durable,
      ...(s.projetId ? { projetId: s.projetId } : {}), codePublic: codeAleatoire(), piece: !!piece, ...signe, creeLe: Date.now(), ...lien,
    };
    trace.resume = numeroDeDon(don);
    const { id: _, ...champs } = don;
    lot.set(doc(db, "dons", id), { ...champs, creeLe: serverTimestamp() });
    if (nouveau) lot.set(doc(db, "donateurs", nouveau), { nom: s.nom.trim(), contact: "", telephone: s.telephone.trim(), email: s.email.trim(), adresse: s.adresse.trim(), ...signe, le: serverTimestamp() });
    lot.set(doc(db, "recus_publics", don.codePublic), { numero: don.numero, date: s.date, montant: s.montant, devise: s.devise, annule: false, don: s.nature });
    if (piece) lot.set(doc(db, "pieces_dons", id), { image: piece, par: u.uid, le: serverTimestamp() });
    if (argent)
      lot.set(doc(db, "ecritures", id), {
        type: "recette", rubrique: "don", donId: id, date: s.date, annee: Number(s.date.slice(0, 4)), montant: s.montant, devise: s.devise, taux: s.taux, cents, compte: s.compte,
        // Le conseil lit les écritures, pas les donateurs : le libellé ne nomme personne.
        libelle: `Don ${numeroDeDon(don)}`, saisiPar: u.uid, creeLe: serverTimestamp(),
      });
    if (durable) {
      const b = {
        numero: prochainNumero(lot, u.uid, "bien", id), designation: s.description.trim(), mode: "don" as const, origine: don.numero, date: s.date, cents,
        emplacement: s.emplacement.trim(), detenteur: s.detenteur.trim(), etat: s.etat, ...signe, ...lien,
      };
      lot.set(doc(db, "biens", id), { ...b, creeLe: serverTimestamp() });
      bien = { id, ...b, creeLe: Date.now() };
    }
  });
  if (publication) publierDetail(don.codePublic, detailDeDon(don, bien, publication.projet, publication.association));
  return { don, bien };
}

export type Contacts = Pick<Donateur, "contact" | "telephone" | "email" | "adresse">;

/** Le nom ne change pas : il figure sur les reçus. Le journal garde les anciens contacts. */
export function modifierDonateur(u: Utilisateur, d: Donateur, c: Contacts): void {
  const avant = { contact: d.contact, telephone: d.telephone, email: d.email, adresse: d.adresse };
  void envoyerLot({ uid: u.uid, action: "contacts du donateur modifiés", objet: `donateurs/${d.id}`, resume: d.nom, donnees: c, avant }, (lot) => lot.update(doc(db, "donateurs", d.id), { ...c }));
}
