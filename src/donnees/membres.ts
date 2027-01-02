import { deleteField, doc, getDoc, onSnapshot } from "firebase/firestore";
import { copieModifiee, type CartePublique } from "../domaine/carte";
import { telephoneMisEnForme } from "../domaine/envois";
import { adhesionALInscription, changerStatut, numeroDeFiche, premierMoisApresAdhesion, type Membre, type SaisieFiche } from "../domaine/membre";
import { aujourdhui, moisDe } from "../domaine/mois";
import { tarifDuMois } from "../domaine/tarifs";
import type { Categorie } from "../domaine/types";
import { prochainNumero, reserverNumero } from "./appareil";
import { envoyerLot, exigerConnexion, nouvelId } from "./envoi";
import { db } from "./firebase";

function enregistrer(uid: string, sansNumero: Omit<Membre, "id" | "numero" | "creePar">, photo: string | null, repris?: { id: string; numero: string | null }): Membre {
  const id = repris?.id ?? nouvelId();
  let membre!: Membre;
  const trace = { uid, action: "fiche créée", objet: `membres/${id}`, resume: "", donnees: {}, image: photo };
  void envoyerLot(trace, (lot) => {
    const donnees = { ...sansNumero, numero: repris?.numero ?? prochainNumero(lot, uid, "membre", id), creePar: uid };
    if (repris?.numero) reserverNumero(lot, "membre", repris.numero, id);
    membre = { id, ...donnees };
    trace.donnees = membre;
    trace.resume = `Fiche ${numeroDeFiche(membre)}`;
    lot.set(doc(db, "membres", id), donnees);
    if (photo) lot.set(doc(db, "photos", id), { image: photo });
  });
  return membre;
}

/** Renvoie une fiche refusée, avec son identifiant, et son numéro s'il est encore libre. */
export function reprendreMembre(uid: string, { id, numero, creePar: _, ...donnees }: Membre, photo: string | null, numeroLibre: boolean): Membre {
  return enregistrer(uid, donnees, photo, { id, numero: numeroLibre ? numero : null });
}

export function creerMembre(uid: string, f: SaisieFiche, categorie: Categorie, photo: string | null): Membre {
  const jour = aujourdhui();
  const debut = moisDe(f.dateAdhesion || jour);
  const { categorieId, premierMoisDu, declarationLue, dateSignature, dateNaissance, dateAdhesion, statut, ancien, adhesionPayee, ...identite } = f;
  const adhesionCents = adhesionALInscription(f, tarifDuMois(categorie.tarifs, debut).adhesionCents);
  return enregistrer(
    uid,
    {
      ...identite,
      nom: f.nom.trim(),
      postnom: f.postnom.trim(),
      prenom: f.prenom.trim(),
      telephone: telephoneMisEnForme(f.telephone),
      annee: Number((ancien ? dateAdhesion : jour).slice(0, 4)),
      dateNaissance: dateNaissance || null,
      dateAdhesion: dateAdhesion || null,
      categories: [{ categorieId, depuis: debut }],
      adhesionCents,
      premierMoisDu: premierMoisDu || null,
      ...changerStatut({ statut: "actif", sansCotisation: [] }, statut, debut),
      declarationLe: declarationLue ? dateSignature || jour : null,
      // Ancien membre : la somme est notée sur la fiche, sans reçu ni recette.
      ancien,
      reprises: ancien && adhesionCents > 0 ? [{ type: "adhesion", cents: adhesionCents, date: dateAdhesion }] : [],
    },
    photo,
  );
}

/** Nouvelle photo, et carte active avec sa copie publique calculée avant et après la modification. */
export interface SuiteDeModification {
  photo?: string;
  carte?: { code: string; avant: CartePublique; apres: CartePublique };
}

/** Modifie seulement les champs changés ; le journal garde les anciennes valeurs, et la copie publique suit. Une exemption jointe à d'autres changements fait deux envois. */
export function modifierMembre(uid: string, m: Membre, champs: Partial<Omit<Membre, "id" | "numero" | "creePar">>, { photo, carte }: SuiteDeModification = {}): void {
  // Le numéro n'est remis en forme que s'il change : une modification sans rapport ne le touche pas.
  const saisis = champs.telephone !== undefined && champs.telephone !== m.telephone ? { ...champs, telephone: telephoneMisEnForme(champs.telephone) } : champs;
  const change = Object.entries(saisis).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(m[k as keyof Membre]));
  if (!change.length && !photo) return;
  // L'exemption part seule : avec toute la fiche, les règles dépasseraient leur limite de calcul et refuseraient l'envoi.
  if (change.length > 1 && change.some(([k]) => k === "exemptions")) {
    const { exemptions, ...reste } = champs;
    modifierMembre(uid, m, { exemptions: exemptions! });
    return modifierMembre(uid, { ...m, exemptions: exemptions! }, reste, { photo, carte });
  }
  const exemption = champs.exemptions && (champs.exemptions.length > (m.exemptions ?? []).length ? "exemption accordée" : "exemption retirée");
  void envoyerLot(
    {
      uid,
      action: exemption || "fiche modifiée",
      objet: `membres/${m.id}`,
      resume: `${exemption ? "Exemption" : "Modification"} de la fiche ${numeroDeFiche(m)}`,
      donnees: Object.fromEntries(change),
      avant: Object.fromEntries(change.map(([k]) => [k, m[k as keyof Membre] ?? (k === "exemptions" ? [] : null)])),
      ...(photo && { detail: "photo remplacée" }),
    },
    (lot, lien) => {
      if (change.length) lot.update(doc(db, "membres", m.id), { ...Object.fromEntries(change), ...(exemption && lien) });
      if (photo) lot.set(doc(db, "photos", m.id), { image: photo });
      if (!carte) return;
      // Carte d'un membre suspendu : plus valable. Personne devenue mineure : la page perd photo, historique et reste à payer.
      const { ecrire, retirer } = copieModifiee(carte.avant, carte.apres, m, { ...m, ...saisis }, aujourdhui());
      const maj = { ...ecrire, ...Object.fromEntries(retirer.map((k) => [k, deleteField()])) };
      if (Object.keys(maj).length) lot.update(doc(db, "cartes", carte.code), maj);
    },
  );
}

export interface LigneAImporter {
  nom: string;
  montantCents: number;
  dateAdhesion: string;
  categorieId: string;
}

/** Reprend l'ancienne liste : des fiches à compléter, avec l'adhésion déjà payée, sans versement ni recette. */
export function importerMembres(uid: string, lignes: LigneAImporter[], miseEnService: string): Membre[] {
  exigerConnexion();
  if (!miseEnService) throw new Error("La date de mise en service n'est pas réglée.");
  if (lignes.some((l) => l.dateAdhesion >= miseEnService)) throw new Error("Une adhésion n'est pas antérieure à la mise en service.");
  return lignes.map((l) =>
    enregistrer(
      uid,
      {
        annee: Number(l.dateAdhesion.slice(0, 4)),
        type: "personne", nom: l.nom, postnom: "", prenom: "", lieuNaissance: "", dateNaissance: null, sexe: "", etatCivil: "", profession: "", etudes: "",
        adresse: "", telephone: "", email: "", province: "", nationalite: "", qualite: "", statut: "actif", situations: [],
        categories: [{ categorieId: l.categorieId, depuis: moisDe(l.dateAdhesion) }],
        adhesionCents: l.montantCents,
        dateAdhesion: l.dateAdhesion,
        premierMoisDu: premierMoisApresAdhesion(l.dateAdhesion),
        sansCotisation: [],
        declarationLe: null,
        ancien: true,
        reprises: l.montantCents > 0 ? [{ type: "adhesion", cents: l.montantCents, date: l.dateAdhesion }] : [],
      },
      null,
    ),
  );
}

/** `photo` : indéfinie tant qu'elle est inconnue, null si le membre n'en a pas. `absente` : elle n'est pas sur cet appareil. */
export interface LecturePhoto {
  photo: string | null | undefined;
  absente: boolean;
}

/** Donne d'abord la photo gardée sur l'appareil, puis ce que répond le serveur, même s'il répond tard. */
export const suivrePhoto = (membreId: string, suite: (l: LecturePhoto) => void): (() => void) =>
  onSnapshot(
    doc(db, "photos", membreId),
    { includeMetadataChanges: true },
    (s) => suite(s.exists() ? { photo: s.data().image as string, absente: false } : s.metadata.fromCache ? { photo: undefined, absente: true } : { photo: null, absente: false }),
    () => suite({ photo: undefined, absente: true }),
  );

/** Une seule lecture, pour recopier la photo. Lève une erreur si la photo n'est ni sur l'appareil ni accessible. */
export async function lirePhoto(membreId: string): Promise<string | null> {
  const s = await getDoc(doc(db, "photos", membreId));
  return s.exists() ? (s.data().image as string) : null;
}

