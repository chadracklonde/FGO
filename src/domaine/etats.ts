import { COMPTES, deviseDuCompte, type CompteDeTresorerie, type CompteId } from "./comptes";
import { parRubrique, soldes, totaux, type Exercice, type LigneDuLivre, type Totaux } from "./livre";
import { equivalentCents } from "./montants";
import type { Sens } from "./rubriques";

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
  tauxCloture: number;
}): EtatAnnuel {
  const annee = d.lignes.filter((l) => l.annee === d.annee);
  const fin = soldes(d.lignes, d.comptes, { annee: d.annee });
  const somme = (lignes: LigneDuLivre[]) => lignes.reduce((t, l) => t + l.montant, 0);

  const tresorerie = COMPTES.map((compte): TresorerieDuCompte => {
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
  const enDollars = (compte: CompteId, montant: number, taux: number) => Math.sign(montant) * equivalentCents(Math.abs(montant), deviseDuCompte(compte), taux);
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
