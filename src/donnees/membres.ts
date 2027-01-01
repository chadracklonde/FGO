import { deleteField, doc, getDoc } from "firebase/firestore";
import { champsARetirer } from "../domaine/carte";
import { adhesionALInscription, changerStatut, nomComplet, numeroDeFiche, premierMoisApresAdhesion, type Membre, type SaisieFiche } from "../domaine/membre";
import type { LigneImportee } from "../domaine/import";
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

/** Modifie seulement les champs changés ; le journal garde les anciennes valeurs. */
export function modifierMembre(uid: string, m: Membre, champs: Partial<Omit<Membre, "id" | "numero" | "creePar">>, codeCarte: string | null, nomPublic = false): void {
  const change = Object.entries(champs).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(m[k as keyof Membre]));
  if (!change.length) return;
  void envoyerLot(
    {
      uid,
      action: "fiche modifiée",
      objet: `membres/${m.id}`,
      resume: `Modification de la fiche ${numeroDeFiche(m)}`,
      donnees: Object.fromEntries(change),
      avant: Object.fromEntries(change.map(([k]) => [k, m[k as keyof Membre] ?? null])),
    },
    (lot) => {
      lot.update(doc(db, "membres", m.id), Object.fromEntries(change));
      if (!codeCarte) return;
      // La carte d'un membre suspendu ou sorti n'est plus valable ; elle le redevient à son retour.
      if (champs.statut && champs.statut !== m.statut) lot.update(doc(db, "cartes", codeCarte), { active: champs.statut === "actif" });
      const nom = nomComplet({ ...m, ...champs });
      if (nomPublic && nom !== nomComplet(m)) lot.update(doc(db, "cartes", codeCarte), { nom });
      // Une fiche corrigée en mineur, ou sans date de naissance : la page publique perd photo, historique et reste à payer.
      const retirer = champsARetirer(m, { ...m, ...champs }, aujourdhui());
      if (retirer.length) lot.update(doc(db, "cartes", codeCarte), Object.fromEntries(retirer.map((k) => [k, deleteField()])));
    },
  );
}

/**
 * Reprend l'ancienne liste : des fiches à compléter, sans versement ni recette.
 * Une adhésion qui n'est pas antérieure à la mise en service est rendue.
 * La catégorie est celle dont l'adhésion correspond au montant ; sinon la ligne est rendue.
 */
export function importerMembres(uid: string, lignes: LigneImportee[], categories: Categorie[], miseEnService: string): { crees: Membre[]; sansCategorie: LigneImportee[]; tropRecentes: LigneImportee[] } {
  exigerConnexion();
  if (!miseEnService) throw new Error("La date de mise en service n'est pas réglée.");
  const crees: Membre[] = [];
  const sansCategorie: LigneImportee[] = [];
  const tropRecentes: LigneImportee[] = [];
  for (const l of lignes) {
    if (l.dateAdhesion >= miseEnService) {
      tropRecentes.push(l);
      continue;
    }
    const mois = moisDe(l.dateAdhesion);
    const c = categories.find((x) => x.active && tarifDuMois(x.tarifs, mois).adhesionCents === l.montantCents);
    if (!c) {
      sansCategorie.push(l);
      continue;
    }
    crees.push(
      enregistrer(
        uid,
        {
          annee: Number(l.dateAdhesion.slice(0, 4)),
          type: "personne", nom: l.nom, postnom: "", prenom: "", lieuNaissance: "", dateNaissance: null, sexe: "", etatCivil: "", profession: "", etudes: "",
          adresse: "", telephone: "", email: "", province: "", nationalite: "", qualite: "", statut: "actif", situations: [],
          categories: [{ categorieId: c.id, depuis: mois }],
          adhesionCents: l.montantCents,
          dateAdhesion: l.dateAdhesion,
          premierMoisDu: premierMoisApresAdhesion(l.dateAdhesion),
          sansCotisation: [],
          declarationLe: null,
          ancien: true,
          reprises: [{ type: "adhesion", cents: l.montantCents, date: l.dateAdhesion }],
        },
        null,
      ),
    );
  }
  return { crees, sansCategorie, tropRecentes };
}

/** Lève une erreur si la photo n'est ni sur l'appareil ni accessible. */
export async function lirePhoto(membreId: string): Promise<string | null> {
  const s = await getDoc(doc(db, "photos", membreId));
  return s.exists() ? (s.data().image as string) : null;
}

