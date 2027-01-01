import type { AuNomDe } from "./assistance";
import { lireMontant } from "./montants";
import type { Devise } from "./types";

export type EtatProjet = "prevu" | "en_cours" | "termine";
/** Un projet dont le début est arrivé naît en cours. Ensuite, son responsable tient l'état. */
export const etatDeDepart = (debut: string, aujourdhui: string): EtatProjet => (debut <= aujourdhui ? "en_cours" : "prevu");
export const ETATS_PROJET: Record<EtatProjet, string> = { prevu: "Prévu", en_cours: "En cours", termine: "Terminé" };

export interface LigneDeProjet {
  libelle: string;
  cents: number;
}
export interface Projet {
  id: string;
  nom: string;
  objectif: string;
  responsable: string;
  debut: string;
  fin: string | null;
  etat: EtatProjet;
  budget: LigneDeProjet[];
  bilan: string;
  creePar: string;
  creeLe: number;
}

interface Signe {
  id: string;
  par: string;
  parNom: string;
  le: number;
}
export interface Activite extends Signe, AuNomDe {
  projetId: string;
  titre: string;
  date: string;
  lieu: string;
  compteRendu: string;
  rang: number;
}
export type ValidationActivite = Signe & AuNomDe & { valide: boolean; motif: string; rang: number };
export interface Indicateur extends Signe {
  projetId: string;
  nom: string;
  unite: string;
  cible: number;
}
export interface Mesure extends Signe {
  indicateurId: string;
  projetId: string;
  date: string;
  valeur: number;
}
export interface DemandeDeFinancement extends Signe, AuNomDe {
  projetId: string;
  montant: number;
  devise: Devise;
  /** Taux du jour d'une demande en francs, et équivalent en cents de dollar. */
  taux: number | null;
  cents: number;
  objet: string;
}

export const controlerProjet = (p: Pick<Projet, "nom" | "debut" | "fin">): string[] => [
  ...(p.nom.trim() ? [] : ["Indiquez le nom du projet."]),
  ...(!p.debut ? ["Indiquez la date de début."] : p.fin && p.fin < p.debut ? ["La fin est avant le début."] : []),
];

/** Lignes saisies en dollars. Une ligne entièrement vide disparaît. */
export function lireBudgetProjet(saisie: { libelle: string; montant: string }[]): { lignes: LigneDeProjet[]; motifs: string[] } {
  const motifs: string[] = [];
  const lignes = saisie.filter((l) => l.libelle.trim() || l.montant.trim()).map((l) => {
    const cents = lireMontant(l.montant, "USD");
    if (!l.libelle.trim()) motifs.push("Une ligne n'a pas de libellé.");
    else if (cents === null) motifs.push(`Montant à corriger : ${l.libelle.trim()}.`);
    return { libelle: l.libelle.trim(), cents: cents ?? 0 };
  });
  return { lignes, motifs };
}
export const totalPrevu = (lignes: LigneDeProjet[]): number => lignes.reduce((t, l) => t + l.cents, 0);

export const sommeImputee = (projetId: string, ecritures: { id: string; projetId?: string; cents: number }[], annulees: { has: (id: string) => boolean }): number =>
  ecritures.filter((e) => e.projetId === projetId && !annulees.has(e.id)).reduce((t, e) => t + e.cents, 0);

export type EtatActivite = "a_valider" | "validee" | "renvoyee";
export const ETATS_ACTIVITE: Record<EtatActivite, string> = { a_valider: "À valider", validee: "Validée", renvoyee: "Renvoyée" };
export const etatActivite = (a: Pick<Activite, "rang">, v: Pick<ValidationActivite, "valide" | "rang"> | undefined): EtatActivite =>
  !v || v.rang < a.rang ? "a_valider" : v.valide ? "validee" : "renvoyee";

/** Dernier résultat constaté et part de la cible atteinte. */
export function resultat(i: Pick<Indicateur, "id" | "cible">, mesures: Pick<Mesure, "indicateurId" | "date" | "valeur" | "le">[]): { valeur: number | null; part: number } {
  const m = mesures.filter((x) => x.indicateurId === i.id).sort((a, b) => b.date.localeCompare(a.date) || b.le - a.le)[0];
  return { valeur: m?.valeur ?? null, part: m && i.cible ? m.valeur / i.cible : 0 };
}
