import type { AuNomDe } from "./assistance";
import { COMPTES, deviseDuCompte, estSpecial, nomDuCompte, type CompteDeTresorerie, type CompteId } from "./comptes";
import { parRubrique, soldes, totaux, type Exercice, type LigneDuLivre, type Totaux } from "./livre";
import { equivalentCents } from "./montants";
import type { Sens } from "./rubriques";
import { enTableurCsv } from "./tableur";

/** Poste officiel de chaque rubrique, fourni par un comptable. */
export type Correspondance = Record<string, string>;

export interface TresorerieDuCompte {
  compte: CompteId;
  ouverture: number;
  entrees: number;
  sorties: number;
  /** Change et virements : ni recette ni dépense. */
  internes: number;
  cloture: number;
}

export interface EtatAnnuel {
  annee: number;
  tresorerie: TresorerieDuCompte[];
  recettes: Totaux;
  depenses: Totaux;
  postes: (Totaux & { poste: string; sens: Sens })[];
  /** Rubriques mouvementées que le comptable n'a pas encore classées. */
  sansPoste: string[];
  ouvertureCents: number;
  resultatCents: number;
  /** Effet des variations du taux sur les francs gardés en caisse. */
  ecartDeChangeCents: number;
  clotureCents: number;
}

/** Chiffres d'une année, sans la mise en forme officielle. Le taux de clôture évalue les francs restants. */
export function etatAnnuel(d: {
  annee: number;
  lignes: LigneDuLivre[];
  comptes: CompteDeTresorerie[];
  exercices: Exercice[];
  correspondance: Correspondance;
  /** Vide tant qu'aucune opération n'a donné de taux : les francs comptent alors pour zéro. */
  tauxCloture: number | null;
}): EtatAnnuel {
  const annee = d.lignes.filter((l) => l.annee === d.annee);
  const fin = soldes(d.lignes, d.comptes, { annee: d.annee });
  const somme = (lignes: LigneDuLivre[]) => lignes.reduce((t, l) => t + l.montant, 0);

  // Un compte spécial sans argent ni mouvement dans l'année n'y figure pas.
  const speciaux = d.comptes.map((c) => c.id).filter((c) => estSpecial(c) && (fin[c] !== 0 || annee.some((l) => l.compte === c)));
  const tresorerie = [...COMPTES, ...speciaux].map((compte): TresorerieDuCompte => {
    const miennes = annee.filter((l) => l.compte === compte);
    return {
      compte,
      // Un compte ouvert en cours d'année commence par sa somme d'ouverture.
      ouverture: fin[compte] - somme(miennes),
      entrees: somme(miennes.filter((l) => l.source === "recette")),
      sorties: 0 - somme(miennes.filter((l) => l.source === "depense")),
      internes: somme(miennes.filter((l) => l.source !== "recette" && l.source !== "depense")),
      cloture: fin[compte],
    };
  });

  const precedent = d.exercices.find((e) => e.annee === d.annee - 1);
  const enDollars = (compte: CompteId, montant: number, taux: number | null) =>
    deviseDuCompte(compte) === "USD" ? montant : !montant || !taux ? 0 : Math.sign(montant) * equivalentCents(Math.abs(montant), "CDF", taux);
  const tauxDOuverture = (compte: CompteId) => {
    const c = d.comptes.find((x) => x.id === compte);
    const ouvertDansLAnnee = c?.ouvertLe?.slice(0, 4) === String(d.annee);
    return (ouvertDansLAnnee ? c?.taux : precedent?.taux) ?? c?.taux ?? d.tauxCloture;
  };
  const ouvertureCents = tresorerie.reduce((t, x) => t + enDollars(x.compte, x.ouverture, tauxDOuverture(x.compte)), 0);
  const clotureCents = tresorerie.reduce((t, x) => t + enDollars(x.compte, x.cloture, d.tauxCloture), 0);

  const { recettes, depenses } = totaux(annee);
  const resultatCents = recettes.cents - depenses.cents;

  const postes = new Map<string, EtatAnnuel["postes"][number]>();
  const sansPoste: string[] = [];
  for (const { rubrique, sens, ...t } of parRubrique(annee)) {
    const poste = d.correspondance[rubrique];
    if (!poste) {
      sansPoste.push(rubrique);
      continue;
    }
    const cle = `${sens}/${poste}`;
    const p = postes.get(cle) ?? { poste, sens, USD: 0, CDF: 0, cents: 0 };
    postes.set(cle, { ...p, USD: p.USD + t.USD, CDF: p.CDF + t.CDF, cents: p.cents + t.cents });
  }

  return { annee: d.annee, tresorerie, recettes, depenses, postes: [...postes.values()], sansPoste, ouvertureCents, resultatCents, ecartDeChangeCents: clotureCents - ouvertureCents - resultatCents, clotureCents };
}

/** Lignes du compte de résultat, système minimal de trésorerie. Source : docs/modeles-comptables.md, 1.5. */
export const POSTES: { ref: string; sens: Sens; nom: string }[] = [
  { ref: "KA", sens: "recette", nom: "Revenus encaissés" },
  { ref: "KB", sens: "recette", nom: "Autres recettes sur activités" },
  { ref: "JA", sens: "depense", nom: "Dépenses sur achats" },
  { ref: "JB", sens: "depense", nom: "Dépenses sur loyers" },
  { ref: "JC", sens: "depense", nom: "Dépenses sur salaires" },
  { ref: "JD", sens: "depense", nom: "Dépenses sur impôts et taxes" },
  { ref: "JE", sens: "depense", nom: "Charges d'intérêts" },
  { ref: "JF", sens: "depense", nom: "Autres dépenses sur activités" },
];

/** Classement proposé, à confirmer par un comptable. Les rubriques absentes restent à trancher. */
export const PROPOSITIONS: Correspondance = { cotisation: "KA", don: "KA", loyer: "JB", remuneration: "JC", fournitures: "JA", aide: "JF", transport: "JF", communication: "JF", frais_bancaires: "JF" };

/** Réglages du modèle, dans `parametres/etats`. */
export interface ReglagesEtats {
  referentiel: string;
  titres: { recettes: string; tresorerie: string };
  /** Libellé de chaque poste, par référence. */
  postes: Record<string, string>;
  /** Référence du poste de chaque rubrique. */
  correspondance: Correspondance;
  signataires: string[];
  /** Un comptable a validé ce modèle. */
  valide: boolean;
}

export const lireReglagesEtats = (d: Record<string, unknown>): ReglagesEtats => {
  const r = d as Partial<ReglagesEtats>;
  return {
    referentiel: "SYCEBNL, système minimal de trésorerie",
    correspondance: {},
    signataires: ["Le Comptable", "Le Directeur Exécutif", "Pour le Conseil d'Administration"],
    valide: false,
    ...r,
    titres: { recettes: "État des recettes et des dépenses", tresorerie: "Situation de trésorerie", ...r.titres },
    postes: { ...Object.fromEntries(POSTES.map((p) => [p.ref, p.nom])), ...r.postes },
  };
};

export type EtapeDesEtats = "verifies" | "signes";

/** Étape faite après la clôture. L'identifiant est « 2026_verifies ». */
export interface MarqueDesEtats extends AuNomDe {
  id: string;
  annee: number;
  etape: EtapeDesEtats;
  par: string;
  parNom: string;
  le: number;
}

/** Ce qui empêche une impression officielle. Liste vide : la mention « modèle provisoire » disparaît. */
export const manquesDesEtats = (d: { clos: boolean; verifie: boolean; sansPoste: string[]; reglages: ReglagesEtats }): string[] => [
  ...(d.clos ? [] : ["L'année n'est pas close."]),
  ...(d.sansPoste.length ? [`Rubriques sans poste officiel : ${d.sansPoste.join(", ")}.`] : []),
  ...(d.reglages.valide ? [] : ["Le modèle n'est pas encore validé par un comptable."]),
  ...(d.verifie ? [] : ["Les états ne sont pas encore vérifiés par le Trésorier général."]),
];

export interface LigneDEtat {
  ref: string;
  nom: string;
  cents: number;
}

/** Recettes et dépenses de l'année, par poste du modèle, dans l'ordre des rubriques. */
export function lignesDesEtats(livre: LigneDuLivre[], annee: number, rubriques: { id: string; nom: string }[], r: Pick<ReglagesEtats, "correspondance" | "postes">): { recettes: LigneDEtat[]; depenses: LigneDEtat[] } {
  const rang = (id: string) => (rubriques.findIndex((x) => x.id === id) + 1 || Infinity);
  const totauxTries = parRubrique(livre.filter((l) => l.annee === annee)).sort((a, b) => rang(a.rubrique) - rang(b.rubrique));
  const lignes = (sens: Sens) => {
    const t = new Map<string, LigneDEtat>();
    for (const x of totauxTries.filter((y) => y.sens === sens)) {
      const ref = r.correspondance[x.rubrique] ?? "";
      const nom = ref ? r.postes[ref] ?? ref : rubriques.find((y) => y.id === x.rubrique)?.nom ?? x.rubrique;
      const l = t.get(ref || nom) ?? { ref, nom, cents: 0 };
      t.set(ref || nom, { ...l, cents: l.cents + x.cents });
    }
    return [...t.values()];
  };
  return { recettes: lignes("recette"), depenses: lignes("depense") };
}

export function etatsEnTableur(e: EtatAnnuel, l: ReturnType<typeof lignesDesEtats>): string {
  const dollars = (cents: number) => cents / 100;
  const unite = (compte: CompteId, montant: number) => (deviseDuCompte(compte) === "USD" ? montant / 100 : montant);
  const vides = ["", "", "", ""];
  return enTableurCsv(["Partie", "Référence", "Libellé", "Montant (USD)", ...vides], [
    ...l.recettes.map((x) => ["Recettes", x.ref, x.nom, dollars(x.cents), ...vides]),
    ["Recettes", "", "Total", dollars(e.recettes.cents), ...vides],
    ...l.depenses.map((x) => ["Dépenses", x.ref, x.nom, dollars(x.cents), ...vides]),
    ["Dépenses", "", "Total", dollars(e.depenses.cents), ...vides],
    ["Résultat", "", e.resultatCents < 0 ? "Déficit" : "Excédent", dollars(e.resultatCents), ...vides],
    ["Trésorerie", "Devise", "Compte", "Ouverture", "Entrées", "Sorties", "Change et virements", "Clôture"],
    ...e.tresorerie.map((t) => ["Trésorerie", deviseDuCompte(t.compte), nomDuCompte(t.compte), unite(t.compte, t.ouverture), unite(t.compte, t.entrees), unite(t.compte, t.sorties), unite(t.compte, t.internes), unite(t.compte, t.cloture)]),
  ]);
}
