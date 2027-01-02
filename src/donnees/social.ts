import { arrayUnion, doc, getDoc, runTransaction, serverTimestamp, setDoc, type WriteBatch } from "firebase/firestore";
import { formatDate } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { NATURES, numeroDeBeneficiaire, numeroDeDossier, type Accompagnement, type ActiviteSociale, type Aide, type AssociationFeminine, type Beneficiaire, type DossierInscrit, type DossierSensible, type Formation, type StatistiquesSociales } from "../domaine/social";
import { prochainNumero } from "./appareil";
import { auNom } from "./assistance";
import { envoyerLot, exigerConnexion, inscrire, nouvelId } from "./envoi";
import { db } from "./firebase";
import { signaler } from "./signaux";

const signe = (u: Utilisateur) => ({ par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });

export type SaisieBeneficiaire = Omit<Beneficiaire, "id" | "numero" | "creePar" | "creeLe">;

/** Le journal ne cite que le numéro. */
export function enregistrerBeneficiaire(u: Utilisateur, b: SaisieBeneficiaire, avant?: Beneficiaire): string {
  const id = avant?.id ?? nouvelId();
  const trace = { uid: u.uid, action: avant ? "bénéficiaire modifié" : "bénéficiaire enregistré", objet: `beneficiaires/${id}`, resume: avant ? `Bénéficiaire ${numeroDeBeneficiaire(avant)}` : "Bénéficiaire", donnees: b };
  void envoyerLot(trace, (lot) => {
    if (avant) return void lot.update(doc(db, "beneficiaires", id), { ...b });
    const numero = prochainNumero(lot, u.uid, "beneficiaire", id);
    trace.resume = `Bénéficiaire ${numeroDeBeneficiaire({ numero })}`;
    lot.set(doc(db, "beneficiaires", id), { ...b, numero, creePar: u.uid, creeLe: serverTimestamp() });
  });
  return id;
}

export function ajouterSuivi(u: Utilisateur, b: Beneficiaire, date: string, note: string): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "note de suivi ajoutée", objet: `suivis/${id}`, resume: `Bénéficiaire ${numeroDeBeneficiaire(b)}`, donnees: { date, note } }, (lot) =>
    lot.set(doc(db, "suivis", id), { beneficiaireId: b.id, date, note: note.trim(), ...signe(u) }));
}

export type SaisieAssociation = Pick<AssociationFeminine, "nom" | "membres" | "activite" | "referente" | "telephone" | "active">;
export function enregistrerAssociationFeminine(u: Utilisateur, a: SaisieAssociation, avant?: AssociationFeminine): void {
  const id = avant?.id ?? nouvelId();
  void envoyerLot({ uid: u.uid, action: avant ? "association féminine modifiée" : "association féminine enregistrée", objet: `associations_feminines/${id}`, resume: a.nom, donnees: a }, (lot) =>
    lot.set(doc(db, "associations_feminines", id), { ...a, ...signe(u) }));
}

/** L'aide ne nomme personne. Sauf don en nature, le comptable demande ensuite la dépense, au même identifiant. `piece` : son justificatif, s'il existe déjà. */
export function enregistrerAide(u: Utilisateur, a: Omit<Aide, "id" | "remiseLe" | "par" | "parNom" | "le">, piece: string | null = null): string {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "aide enregistrée", objet: `aides/${id}`, resume: `${NATURES[a.nature]} pour le bénéficiaire ${numeroDeBeneficiaire(a)}`, donnees: a, ...(piece ? { image: piece } : {}) }, (lot) => {
    lot.set(doc(db, "aides", id), { ...a, remiseLe: null, ...signe(u) });
    if (piece) lot.set(doc(db, "pieces_aides", id), { image: piece });
  });
  return id;
}

/** Le justificatif se joint ou se remplace tant que la dépense n'est pas demandée. */
export function joindrePieceDAide(u: Utilisateur, a: Aide, image: string): void {
  void envoyerLot({ uid: u.uid, action: "pièce jointe à une aide", objet: `aides/${a.id}`, resume: `${NATURES[a.nature]} pour le bénéficiaire ${numeroDeBeneficiaire(a)}`, image }, (lot) =>
    lot.set(doc(db, "pieces_aides", a.id), { image }));
}
export const lirePieceDAide = (id: string): Promise<string | null> => getDoc(doc(db, "pieces_aides", id)).then((s) => (s.exists() ? (s.data().image as string) : null), () => null);

/** La décharge signée part avec la remise. */
export function remettreAide(u: Utilisateur, a: Aide, date: string, decharge: string): void {
  void envoyerLot({ uid: u.uid, action: "aide remise", objet: `aides/${a.id}`, resume: `${NATURES[a.nature]} pour le bénéficiaire ${numeroDeBeneficiaire(a)}`, image: decharge }, (lot) => {
    lot.set(doc(db, "decharges", a.id), { image: decharge });
    lot.update(doc(db, "aides", a.id), { remiseLe: date });
  });
}

const NOMS: Record<ActiviteSociale, string> = { accompagnements: "accompagnement", formations: "formation ou sensibilisation" };
const action = (genre: ActiviteSociale, participe: string): string => `${NOMS[genre]} ${participe}${genre === "formations" ? "e" : ""}`;
type SaisieSociale = { accompagnements: Omit<Accompagnement, "id" | "rang" | "par" | "parNom" | "le">; formations: Omit<Formation, "id" | "rang" | "par" | "parNom" | "le"> };

/** `avant` : activité renvoyée que cette saisie corrige. */
export function enregistrerActiviteSociale<G extends ActiviteSociale>(u: Utilisateur, genre: G, s: SaisieSociale[G], avant?: { id: string; rang: number }): void {
  const id = avant?.id ?? nouvelId();
  void envoyerLot({ uid: u.uid, action: action(genre, avant ? "corrigé" : "enregistré"), objet: `${genre}/${id}`, resume: `Activité du ${formatDate(s.date)}`, donnees: s }, (lot) =>
    lot.set(doc(db, genre, id), { ...s, rang: (avant?.rang ?? 0) + 1, ...signe(u) }));
  signaler(u.uid, genre === "accompagnements" ? "accompagnement" : "formation", id);
}

export function validerActiviteSociale(u: Utilisateur, genre: ActiviteSociale, x: { id: string; rang: number; date: string; par: string }, valide: boolean, motif: string): void {
  void envoyerLot({ uid: u.uid, action: action(genre, valide ? "validé" : "renvoyé"), objet: `${genre}/${x.id}`, resume: `Activité du ${formatDate(x.date)}`, saisiePar: x.par }, (lot, lien) =>
    lot.set(doc(db, "validations_sociales", x.id), { genre, valide, motif: motif.trim(), rang: x.rang, ...signe(u), ...lien }));
  if (!valide) signaler(u.uid, genre === "accompagnements" ? "accompagnement_renvoye" : "formation_renvoyee", x.id);
}

// --- Dossiers d'enfants et de familles. Une transaction lit et écrit au serveur sans rien garder sur l'appareil :
// ni copie locale, ni file d'attente. Le journal ne cite que le numéro.

async function enDirect(u: Utilisateur, action: string, d: { id: string; numero?: string }, remplir: (lot: WriteBatch) => string | void): Promise<void> {
  exigerConnexion();
  await runTransaction(db, async (t) => {
    const numero = remplir(t as unknown as WriteBatch) ?? d.numero!;
    inscrire(t, nouvelId(), { uid: u.uid, action, objet: `dossiers_sensibles/${d.id}`, detail: `Dossier ${numeroDeDossier({ numero })}` });
  }, { maxAttempts: 1 });
}
const chemins = (id: string) => [doc(db, "dossiers_sensibles", id), doc(db, "registre_dossiers", id)] as const;

export function creerDossier(u: Utilisateur, d: Pick<DossierSensible, "type" | "nom" | "motif" | "tuteur" | "ouvertLe">): Promise<void> {
  const id = nouvelId();
  const [dossier, registre] = chemins(id);
  return enDirect(u, "dossier sensible créé", { id }, (lot) => {
    const numero = prochainNumero(lot, u.uid, "dossier", id);
    lot.set(dossier, { ...d, numero, closLe: null, notes: [], creePar: u.uid, creeLe: serverTimestamp() });
    lot.set(registre, { numero, type: d.type, ouvertLe: d.ouvertLe, closLe: null });
    return numero;
  });
}

/** L'ouverture s'inscrit au journal, puis le dossier est lu. */
export async function ouvrirDossier(u: Utilisateur, d: DossierInscrit): Promise<DossierSensible> {
  await enDirect(u, "dossier sensible consulté", d, () => {});
  const lu = await runTransaction(db, (t) => t.get(chemins(d.id)[0]));
  if (!lu.exists()) throw new Error("Ce dossier n'existe plus.");
  return { ...lu.data(), id: d.id } as DossierSensible;
}

export type NoteSensible = DossierSensible["notes"][number];
export const ajouterNoteSensible = (u: Utilisateur, d: DossierInscrit, note: NoteSensible): Promise<void> =>
  enDirect(u, "note ajoutée à un dossier sensible", d, (lot) => void lot.update(chemins(d.id)[0], { notes: arrayUnion(note) }));

export const cloreDossier = (u: Utilisateur, d: DossierInscrit, closLe: string | null): Promise<void> =>
  enDirect(u, closLe ? "dossier sensible clos" : "dossier sensible rouvert", d, (lot) => { for (const c of chemins(d.id)) lot.update(c, { closLe }); });

/** Totaux sans nom pour le Président. Sans ligne de journal : ce sont des chiffres recopiés. */
export const publierStatistiques = (s: StatistiquesSociales): Promise<void> => setDoc(doc(db, "statistiques_sociales", String(s.annee)), { ...s, le: serverTimestamp() });
