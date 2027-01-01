import { champsModifiables, controlerModification, modificationsDeLaFiche, type ChampModifiable, type SaisieModification } from "./fiche";
import { changerStatut, STATUTS, type Membre, type Statut } from "./membre";
import { ajouterMois, formatDate, nomLong } from "./mois";
import { formatUsd, lireMontant } from "./montants";
import { categorieDuMois, type Periode } from "./repartition";
import type { Mois } from "./types";

/** Tout ce que l'écran « Modifier la fiche » peut changer, tel que c'est saisi. */
export interface SaisieDeFiche extends SaisieModification {
  statut: Statut;
  moisStatut: Mois;
  categorieId: string;
  moisCategorie: Mois;
  /** Annule un changement de catégorie déjà prévu pour un mois à venir. */
  annulerPrevu: boolean;
  situations: string[];
  dateAdhesion: string;
  /** Montant en dollars, tel qu'il est tapé. */
  adhesion: string;
  /** Indéfinie : inchangée. Nulle : retirée. */
  exemption: Periode | null | undefined;
}

export function saisieDepuis(m: Membre, moisCourant: Mois): SaisieDeFiche {
  return {
    ...champsModifiables(m),
    statut: m.statut, moisStatut: moisCourant,
    categorieId: categorieDuMois(m.categories, moisCourant), moisCategorie: moisCourant, annulerPrevu: false,
    situations: m.situations,
    dateAdhesion: m.dateAdhesion ?? "",
    adhesion: String(m.adhesionCents / 100).replace(".", ","),
    exemption: undefined,
  };
}

/** Les mois d'avant gardent leur catégorie ; un changement prévu à partir de ce mois est remplacé. */
export function changerCategorie(categories: Membre["categories"], categorieId: string, mois: Mois): Membre["categories"] {
  const avant = categories.filter((c) => c.depuis < mois);
  return avant.length && categorieDuMois(avant, mois) === categorieId ? avant : [...avant, { categorieId, depuis: mois }];
}

export const categoriePrevue = (m: Pick<Membre, "categories">, moisCourant: Mois) => m.categories.find((c) => c.depuis > moisCourant && c !== m.categories[0]);

export const exemptionEnCours = (exemptions: Periode[] | undefined, moisCourant: Mois): Periode | null =>
  exemptions?.find((p) => p.a === null || p.a >= moisCourant) ?? null;

export const accorderExemption = (exemptions: Periode[], de: Mois, a: Mois | null): Periode[] => [...exemptions, { de, a }];

/** Les mois déjà exemptés le restent : retirer une exemption ne crée pas de dette passée. */
export const retirerExemption = (exemptions: Periode[], moisCourant: Mois): Periode[] => {
  const p = exemptionEnCours(exemptions, moisCourant);
  return exemptions.flatMap((x) => (x !== p ? [x] : x.de >= moisCourant ? [] : [{ de: x.de, a: ajouterMois(moisCourant, -1) }]));
};

/** L'adhésion d'un ancien membre est notée aussi comme somme reçue avant la mise en service. */
export function changerAdhesion(m: Membre, dateAdhesion: string, adhesionCents: number): Partial<Membre> {
  const reprise = adhesionCents > 0 ? [{ type: "adhesion" as const, cents: adhesionCents, date: dateAdhesion }] : [];
  return { dateAdhesion, adhesionCents, ...(m.ancien && { reprises: [...reprise, ...m.reprises.filter((r) => r.type !== "adhesion")] }) };
}

const memesSituations = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();
const adhesionChangee = (depart: SaisieDeFiche, f: SaisieDeFiche) => f.dateAdhesion !== depart.dateAdhesion || f.adhesion.trim() !== depart.adhesion;

/** La saisie doit être contrôlée avant. */
export function champsDeLaModification(m: Membre, depart: SaisieDeFiche, f: SaisieDeFiche, moisCourant: Mois): Partial<Membre> {
  const exemptions = m.exemptions ?? [];
  return {
    ...modificationsDeLaFiche(depart, f),
    ...(f.statut !== depart.statut && changerStatut(m, f.statut, f.moisStatut)),
    ...(f.categorieId !== depart.categorieId ? { categories: changerCategorie(m.categories, f.categorieId, f.moisCategorie) } : f.annulerPrevu && { categories: changerCategorie(m.categories, f.categorieId, ajouterMois(moisCourant, 1)) }),
    ...(!memesSituations(f.situations, depart.situations) && { situations: f.situations }),
    ...(adhesionChangee(depart, f) && changerAdhesion(m, f.dateAdhesion, lireMontant(f.adhesion, "USD")!)),
    ...(f.exemption !== undefined && { exemptions: f.exemption ? accorderExemption(exemptions, f.exemption.de, f.exemption.a) : retirerExemption(exemptions, moisCourant) }),
  };
}

export function controlerSaisie(m: Membre, depart: SaisieDeFiche, f: SaisieDeFiche, r: { jour: string; miseEnService: string; moisCourant: Mois; peutModifierAdhesion: boolean }): string[] {
  const manque = controlerModification(f, m.type, r.jour);
  if ((f.statut !== depart.statut && f.moisStatut < r.moisCourant) || (f.categorieId !== depart.categorieId && f.moisCategorie < r.moisCourant)) manque.push("un mois d'effet qui n'est pas passé");
  if (!r.peutModifierAdhesion || !adhesionChangee(depart, f)) return manque;
  if (!f.dateAdhesion) manque.push("la date d'adhésion");
  else if (f.dateAdhesion > r.jour) manque.push("une date d'adhésion passée");
  else if (m.ancien && !r.miseEnService) manque.push("la date de mise en service, à régler par l'administrateur technique");
  else if (m.ancien && f.dateAdhesion >= r.miseEnService) manque.push(`une date d'adhésion antérieure au ${formatDate(r.miseEnService)}`);
  if (lireMontant(f.adhesion, "USD") === null) manque.push("le montant de l'adhésion");
  return manque;
}

export const LIBELLES_DES_CHAMPS: Record<ChampModifiable, string> = {
  nom: "Nom", postnom: "Post-nom", prenom: "Prénom", lieuNaissance: "Lieu de naissance", dateNaissance: "Date de naissance", sexe: "Sexe", etatCivil: "État civil", profession: "Profession",
  etudes: "Niveau d'études", province: "Province d'origine", nationalite: "Nationalité", qualite: "Qualité ou fonction", adresse: "Adresse", telephone: "Téléphone", email: "E-mail", declarationLe: "Déclaration signée le",
};

export const enToutesLettres = (m: Mois) => nomLong(m).toLowerCase();
/** « à partir d'avril 2027 » */
export const aPartirDe = (m: Mois) => `à partir ${/^[ao]/.test(enToutesLettres(m)) ? "d'" : "de "}${enToutesLettres(m)}`;
export const texteDExemption = (p: Periode) => `${aPartirDe(p.de)}${p.a ? ` jusqu'à ${enToutesLettres(p.a)} inclus` : ", sans date de fin"}`;

/** Récapitulatif affiché avant l'enregistrement. */
export function lignesDeChangements(m: Membre, depart: SaisieDeFiche, f: SaisieDeFiche, o: { nomDeCategorie: (id: string) => string; moisCourant: Mois; photo: boolean }): [string, string][] {
  const date = (k: string, v: string) => (!v ? "vide" : k.startsWith("date") || k === "declarationLe" ? formatDate(v) : v);
  const lignes: [string, string][] = (Object.keys(LIBELLES_DES_CHAMPS) as ChampModifiable[])
    .filter((k) => f[k].trim() !== depart[k])
    .map((k) => [LIBELLES_DES_CHAMPS[k], `${date(k, depart[k])} → ${date(k, f[k].trim())}`]);
  const bascule = (f.statut === "actif") !== (depart.statut === "actif");
  if (f.statut !== depart.statut) lignes.push(["Statut", `${STATUTS[depart.statut]} → ${STATUTS[f.statut]}${bascule ? `, ${aPartirDe(f.moisStatut)}` : ""}`]);
  if (f.categorieId !== depart.categorieId) lignes.push(["Catégorie", `${o.nomDeCategorie(depart.categorieId)} → ${o.nomDeCategorie(f.categorieId)}, ${aPartirDe(f.moisCategorie)}`]);
  else if (f.annulerPrevu) lignes.push(["Catégorie", `changement prévu annulé (${o.nomDeCategorie(categoriePrevue(m, o.moisCourant)?.categorieId ?? "")})`]);
  if (!memesSituations(f.situations, depart.situations)) lignes.push(["Situation", `${depart.situations.join(", ") || "aucune"} → ${f.situations.join(", ") || "aucune"}`]);
  if (f.dateAdhesion !== depart.dateAdhesion) lignes.push(["Date d'adhésion", `${date("date", depart.dateAdhesion)} → ${date("date", f.dateAdhesion)}`]);
  if (f.adhesion.trim() !== depart.adhesion) {
    const cents = lireMontant(f.adhesion, "USD");
    lignes.push(["Montant de l'adhésion", `${formatUsd(m.adhesionCents)} → ${cents === null ? "à corriger" : formatUsd(cents)}`]);
  }
  if (f.exemption !== undefined) lignes.push(["Exemption", f.exemption ? texteDExemption(f.exemption) : "retirée"]);
  if (o.photo) lignes.push(["Photo", "remplacée"]);
  return lignes;
}
