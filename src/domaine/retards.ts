import type { EtatDuMembre, StatutCotisation } from "./cotisant";
import { moisDeLAnnee, type CaseDeMois } from "./fiche";
import { nomComplet, numeroDeFiche, STATUTS, type Membre } from "./membre";
import { finDuMois, formatDate, nomCourt, nomLong, suiteDeMois } from "./mois";
import { formatUsd } from "./montants";
import { resteDuMois } from "./repartition";
import { tarifDuMois } from "./tarifs";
import type { Categorie, Mois } from "./types";

export interface LigneDeCotisation {
  m: Membre;
  e: EtatDuMembre;
  statut: StatutCotisation;
  etat: string;
  categorieId: string;
  categorie: string;
  tarifCents: number;
}

export const ligneDeCotisation = (m: Membre, e: EtatDuMembre, statut: StatutCotisation, c: Categorie | undefined, moisCourant: Mois): LigneDeCotisation => ({
  m, e, statut,
  etat: statut.cle === "aucun" ? STATUTS[m.statut] : statut.texte,
  categorieId: c?.id ?? "",
  categorie: c?.nom ?? "",
  tarifCents: c ? tarifDuMois(c.tarifs, moisCourant).cotisationCents : 0,
});

/** Les adhésions non soldées sont à part : aucune cotisation n'est due avant leur solde. */
export function bilanDesCotisations(toutes: LigneDeCotisation[]) {
  const lignes = toutes
    .filter((l) => l.e.adhesion.soldee || l.m.statut !== "actif")
    .sort((a, b) => b.e.resteCents - a.e.resteCents || nomComplet(a.m).localeCompare(nomComplet(b.m), "fr"));
  const compter = (...cles: StatutCotisation["cle"][]) => lignes.filter((l) => cles.includes(l.statut.cle)).length;
  return {
    lignes,
    adhesions: toutes.filter((l) => !l.e.adhesion.soldee && l.m.statut === "actif").sort((a, b) => nomComplet(a.m).localeCompare(nomComplet(b.m), "fr")),
    resteCents: lignes.reduce((t, l) => t + l.e.resteCents, 0),
    enRetard: compter("retard", "partiel"),
    aJour: compter("jour"),
    sansDu: compter("aucun"),
  };
}

export type FiltreCotisations = "" | "du" | "retard" | "partiel" | "jour";

export const filtrerCotisations = (lignes: LigneDeCotisation[], f: FiltreCotisations, categorieId: string): LigneDeCotisation[] =>
  lignes.filter((l) => (!f || (f === "du" ? l.e.resteCents > 0 : l.statut.cle === f)) && (!categorieId || l.categorieId === categorieId));

export function texteDuRappel(association: string, l: LigneDeCotisation, moisCourant: Mois): string {
  const premier = nomLong(l.e.mois.find((m) => resteDuMois(m) > 0)!.mois).toLowerCase();
  return `${association} : au ${formatDate(finDuMois(moisCourant))}, il vous reste ${formatUsd(l.e.resteCents)} de cotisation à payer, à partir ${/^[aeiou]/.test(premier) ? "d'" : "de "}${premier}. Merci.`;
}

const nombre = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** Texte d'une case : « dû 5 », « reste 2,50 » ; les centimes nuls s'omettent dans une grille serrée. */
export function texteDeCase(c: CaseDeMois, court = false): string {
  const reste = court ? nombre(c.resteCents).replace(",00", "") : nombre(c.resteCents);
  return { paye: "payé", reste: `reste ${reste}`, du: `dû ${reste}`, rien: "non dû", avenir: "" }[c.cle];
}

/** Fichier CSV lisible par un tableur réglé en français. */
export function enTableur(lignes: LigneDeCotisation[], annee: string, moisCourant: Mois): string {
  const cellule = (x: string) => {
    // Un texte qui commence comme une formule serait exécuté par le tableur.
    const t = /^[=+\-@\t\r]/.test(x) ? `'${x}` : x;
    return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const tete = ["Membre", "Numéro", "Catégorie", "Cotisation par mois (USD)", "État", "Reste à payer (USD)", ...suiteDeMois(`${annee}-01`, `${annee}-12`).map(nomCourt)];
  const corps = lignes.map((l) => [
    nomComplet(l.m), numeroDeFiche(l.m), l.categorie, nombre(l.tarifCents), l.etat, nombre(l.e.resteCents), ...moisDeLAnnee(l.e, annee, moisCourant).map((c) => texteDeCase(c)),
  ]);
  return "\uFEFF" + [tete, ...corps].map((r) => r.map(cellule).join(";")).join("\r\n");
}
