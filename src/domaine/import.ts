import { nomComplet, numeroDeFiche, type Membre } from "./membre";
import { formatDate, moisDe } from "./mois";
import { lireMontant } from "./montants";
import { simplifier } from "./recherche";
import { tarifDuMois } from "./tarifs";
import type { Categorie } from "./types";

export type Cellule = string | number | boolean | Date | null | undefined;

export interface LigneLue {
  /** Numéro de la ligne dans le fichier. */
  ligne: number;
  nom: string;
  montantLu: string;
  montantCents: number | null;
  dateLue: string;
  dateAdhesion: string | null;
}

/** Découpe un fichier CSV séparé par des points-virgules, des tabulations ou des virgules. */
export function lireCsv(csv: string): string[][] {
  const texte = csv.replace(/^\uFEFF/, "");
  const debut = texte.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const separateur = debut.includes(";") ? ";" : debut.includes("\t") ? "\t" : ",";
  const lignes: string[][] = [[""]];
  let entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i]!;
    const ligne = lignes.at(-1)!;
    const cellule = ligne.length - 1;
    if (entreGuillemets) {
      if (c !== '"') ligne[cellule] += c;
      else if (texte[i + 1] === '"') { ligne[cellule] += c; i++; }
      else entreGuillemets = false;
    } else if (c === '"' && !ligne[cellule]!.trim()) entreGuillemets = true;
    else if (c === separateur) ligne.push("");
    else if (c === "\n") lignes.push([""]);
    else if (c !== "\r") ligne[cellule] += c;
  }
  return lignes;
}

function lireDate(t: string): string | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  const iso = m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : t;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : null;
}

const lireCents = (t: string) => lireMontant(t.replace(/(usd|\$)$/i, ""), "USD");
const enTexte = (c: Cellule): string => (c instanceof Date ? c.toISOString().slice(0, 10) : c === null || c === undefined ? "" : String(c)).replace(/\s+/g, " ").trim();

/** Une personne par ligne : nom, montant en dollars, date. Une première ligne de titres donne l'ordre des colonnes. */
export function lireTableau(tableau: Cellule[][]): LigneLue[] {
  const lignes = tableau.map((cellules, i) => ({ ligne: i + 1, c: cellules.map(enTexte) })).filter(({ c }) => c.some(Boolean));
  let colonnes = { noms: [0], montant: 1, date: 2 };
  const titres = lignes[0]?.c.map(simplifier) ?? [];
  const trouver = (motif: RegExp) => titres.findIndex((t) => motif.test(t));
  const montant = trouver(/montant|somme|paye|usd/);
  const dates = titres.map((t, i) => ({ t, i })).filter(({ t }) => /date/.test(t) && !/naissance/.test(t));
  const date = (dates.find(({ t }) => t.includes("adhesion")) ?? dates[0])?.i ?? -1;
  // Un titre « Post-nom » ou « Prénom » seul est une colonne à part ; « Nom et prénom » est le nom entier.
  const [postnom, prenom] = [trouver(/^post[\s-]*noms?$/), trouver(/^prenoms?$/)];
  const nom = titres.findIndex((t, i) => i !== postnom && /\bnoms?\b|adherent|membre/.test(t) && !/^(n°|no(\W|$)|numero)/.test(t));
  if (nom >= 0 && montant >= 0 && montant !== nom && lireCents(lignes[0]!.c[montant]!) === null) {
    colonnes = { noms: [nom, postnom, prenom].filter((i) => i >= 0), montant, date };
    lignes.shift();
  }
  return lignes.map(({ ligne, c }) => {
    const montantLu = c[colonnes.montant] ?? "";
    const dateLue = c[colonnes.date] ?? "";
    return { ligne, nom: colonnes.noms.map((i) => c[i] ?? "").filter(Boolean).join(" "), montantLu, montantCents: lireCents(montantLu), dateLue, dateAdhesion: lireDate(dateLue) };
  });
}

const cleDuNom = (nom: string) => simplifier(nom).split(/[^a-z0-9]+/).filter(Boolean).sort().join(" ");
/** Mêmes mots, dans n'importe quel ordre, sans tenir compte des accents. */
export const memePersonne = (a: string, b: string): boolean => cleDuNom(a) === cleDuNom(b);

export interface Choix {
  date?: string;
  categorieId?: string;
  /** Deux personnes différentes portent le même nom : la ligne est gardée. */
  garder?: boolean;
}

export interface LigneClassee {
  ligne: number;
  nom: string;
  montantCents: number | null;
  dateAdhesion: string | null;
  categorieId: string;
  etat: string;
  cls: "ok" | "warn" | "bad" | "";
  info: string;
  pret: boolean;
  choisirDate: boolean;
  choisirCategorie: boolean;
  /** Le nom existe déjà : la ligne est ignorée, sauf si la personne la garde. */
  doublon: boolean;
}

/** Dit, pour chaque ligne, si elle peut devenir une fiche et ce qu'il y manque. */
export function classer(
  lignes: LigneLue[], choix: Record<number, Choix>,
  c: { categories: Categorie[]; miseEnService: string; membres: Pick<Membre, "nom" | "postnom" | "prenom" | "numero" | "annee">[] },
): LigneClassee[] {
  const presents = new Map(c.membres.map((m) => [cleDuNom(nomComplet(m)), `fiche ${numeroDeFiche(m)} déjà présente`]));
  return lignes.map((l) => {
    const { date = "", categorieId: choisie = "", garder = false } = choix[l.ligne] ?? {};
    const dateAdhesion = l.dateAdhesion ?? (date || null);
    const tropRecente = dateAdhesion !== null && dateAdhesion >= c.miseEnService;
    const parMontant = c.categories.filter((x) => x.active && l.montantCents !== null && tarifDuMois(x.tarifs, moisDe(dateAdhesion ?? c.miseEnService)).adhesionCents === l.montantCents);
    const horsTarif = parMontant.length !== 1;
    const categorieId = horsTarif ? choisie : parMontant[0]!.id;
    const deja = presents.get(cleDuNom(l.nom));
    const [etat, cls]: [string, LigneClassee["cls"]] =
      !l.nom ? ["nom absent", "bad"]
      : deja && !garder ? ["doublon, ignorée", ""]
      : l.montantCents === null ? ["montant illisible", "bad"]
      : tropRecente && l.dateAdhesion ? ["refusée", "bad"]
      : tropRecente ? ["date après la mise en service", "warn"]
      : !dateAdhesion ? ["date manquante", "warn"]
      : !categorieId ? ["catégorie à choisir", "warn"]
      : ["prête", "ok"];
    const pret = cls === "ok";
    const ouverte = pret || cls === "warn";
    if (l.nom && !deja) presents.set(cleDuNom(l.nom), `déjà à la ligne ${l.ligne} du fichier`);
    return {
      ligne: l.ligne, nom: l.nom, montantCents: l.montantCents, dateAdhesion, categorieId, etat, cls, pret,
      doublon: deja !== undefined,
      choisirDate: ouverte && !l.dateAdhesion,
      choisirCategorie: ouverte && horsTarif,
      info: [
        l.montantCents === null ? l.montantLu || "montant absent" : `${(l.montantCents / 100).toFixed(2).replace(".", ",")} $`,
        dateAdhesion ? formatDate(dateAdhesion) : l.dateLue ? `date illisible : ${l.dateLue}` : "date absente",
        deja && (garder ? `${deja}, gardée à votre demande` : deja),
        deja && !garder ? null : (etat === "refusée" ? "postérieure à la mise en service : à saisir comme nouvelle adhésion" : horsTarif && l.montantCents !== null ? "montant hors tarif, accepté pour un ancien membre" : parMontant[0]?.nom),
      ].filter(Boolean).join(" · "),
    };
  });
}
