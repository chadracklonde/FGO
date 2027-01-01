import { STATUTS, premierMoisApresAdhesion, type Membre } from "./membre";
import { nomCourt, nomLong } from "./mois";
import { formatUsd } from "./montants";
import { ordreDesApports, repartirEnDetail, resteDu, resteDuMois, type Apport, type MoisReparti } from "./repartition";
import type { Mois, Tarif } from "./types";
import { dateSoldeAdhesion, type Nature, type Versement } from "./versement";

export interface EtatDuMembre {
  adhesion: { duCents: number; verseCents: number; resteCents: number; soldee: boolean; dateSolde: string | null };
  premierMois: Mois | null;
  mois: MoisReparti[];
  /** Somme versée qu'aucun mois ne peut recevoir (adhésion non soldée, membre suspendu). */
  nonAffecteCents: number;
  /** Dû jusqu'au mois courant inclus. */
  resteCents: number;
}

/** Calcule la situation d'un membre à partir de tous ses versements, sans rien enregistrer. */
export function etatDuMembre(m: Membre, versements: Versement[], annules: Set<string>, tarifs: Record<string, Tarif[]>, moisCourant: Mois): EtatDuMembre {
  const tous: (Apport & { type: Nature })[] = [
    ...m.reprises.map((r, i) => ({ id: `reprise-${i}`, numero: "", date: r.date, cents: r.cents, annule: false, type: r.type })),
    ...versements
      .filter((v) => v.membreId === m.id && !annules.has(v.recuId))
      .map((v) => ({ id: v.id, numero: v.numero, date: v.date, cents: v.cents, annule: false, toleranceCents: v.toleranceCents, type: v.type })),
  ].sort(ordreDesApports);

  const adhesions = tous.filter((a) => a.type === "adhesion");
  const cotisations: Apport[] = tous.filter((a) => a.type === "cotisation");
  const du = m.adhesionCents;
  const dateSolde = m.ancien ? (m.dateAdhesion ?? adhesions.at(-1)?.date ?? null) : du === 0 ? m.dateAdhesion : dateSoldeAdhesion(adhesions, du);
  const soldee = m.ancien || du === 0 || dateSolde !== null;

  // Deux appareils hors ligne peuvent solder la même adhésion : l'excédent passe aux cotisations.
  let verse = 0;
  for (const a of adhesions) {
    const pris = Math.min(a.cents, du - verse);
    verse += pris;
    if (a.cents > pris) cotisations.push({ ...a, cents: a.cents - pris });
  }

  const premierMois = !soldee ? null : (m.premierMoisDu ?? (dateSolde ? premierMoisApresAdhesion(dateSolde) : m.categories[0]!.depuis));
  const r = premierMois
    ? repartirEnDetail({ premierMoisDu: premierMois, categories: m.categories, sansCotisation: [...m.sansCotisation, ...(m.exemptions ?? [])] }, tarifs, cotisations, moisCourant, 0)
    : { mois: [], nonAffecteCents: cotisations.reduce((t, a) => t + a.cents, 0) };

  return {
    adhesion: { duCents: du, verseCents: verse, resteCents: soldee ? 0 : du - verse, soldee, dateSolde },
    premierMois,
    ...r,
    resteCents: resteDu(r.mois, moisCourant),
  };
}

export interface StatutCotisation {
  cle: "jour" | "partiel" | "retard" | "aucun" | "adhesion";
  texte: string;
}

/** Le mois courant impayé n'est pas un retard : il le devient le mois suivant. */
export function statutDeCotisation(m: Membre, e: EtatDuMembre, moisCourant: Mois): StatutCotisation {
  if (m.statut !== "actif" && e.resteCents === 0) return { cle: "aucun", texte: `Rien de dû (${STATUTS[m.statut].toLowerCase()})` };
  if (!e.adhesion.soldee)
    return e.adhesion.verseCents > 0
      ? { cle: "partiel", texte: `Adhésion · reste ${formatUsd(e.adhesion.resteCents)}` }
      : { cle: "adhesion", texte: "Adhésion à payer" };
  const impayes = e.mois.filter((x) => x.mois <= moisCourant && x.etat !== "paye");
  const passes = impayes.filter((x) => x.mois < moisCourant);
  if (passes.some((x) => x.etat === "du")) return { cle: "retard", texte: `En retard · ${passes.length} mois` };
  const partiel = impayes.find((x) => x.etat === "partiel");
  if (partiel) return { cle: "partiel", texte: `Partiel · ${formatUsd(resteDuMois(partiel))} en ${nomCourt(partiel.mois).toLowerCase()}` };
  if (impayes.length) return { cle: "jour", texte: `À jour · ${nomLong(moisCourant).split(" ")[0]!.toLowerCase()} à payer` };
  const dernier = e.mois.filter((x) => x.etat === "paye").at(-1);
  return { cle: "jour", texte: dernier && dernier.mois > moisCourant ? `Payé jusqu'en ${nomLong(dernier.mois).toLowerCase()}` : "À jour" };
}
