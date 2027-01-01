import type { AuNomDe } from "./assistance";
import type { EtatDuMembre } from "./cotisant";
import { nomComplet, numeroDeFiche, type Membre } from "./membre";
import { aujourdhui, formatDate, nomLong } from "./mois";
import { formatUsd } from "./montants";
import { resteDuMois } from "./repartition";
import { lireSouches, sommeDuRecu, type EtatSouche } from "./souches";
import type { Mois } from "./types";
import type { Annulation, Versement } from "./versement";

/** Décision du Directeur exécutif, ou du secrétaire général en son absence. */
export interface Decision extends AuNomDe {
  le: number;
  absenceDirecteur: boolean;
}

export const signataire = (c: Decision | undefined): string =>
  c ? `par le ${c.absenceDirecteur ? "secrétaire général" : "Directeur exécutif"}, ${formatDate(aujourdhui(new Date(c.le)))}` : "";

type DecisionSurRecu = Decision & { recuId: string; rang: number };

export interface Recu {
  recuId: string;
  /** Premier versement du reçu. */
  v: Versement;
  somme: string;
  carnet: string | null;
  souche: EtatSouche | null;
  etat: "valable" | "demande" | "refus" | "annule";
  demande: Annulation | undefined;
  decision: Decision | undefined;
}

/** Tous les reçus, du plus récent au plus ancien. Une demande refusée peut être refaite : son rang augmente. */
export function lireRecus(d: Omit<Parameters<typeof lireSouches>[0], "annules"> & {
  annules: Set<string>; annulations: Annulation[]; approbations: DecisionSurRecu[]; refus_annulations: DecisionSurRecu[];
}): Recu[] {
  const par = <T extends { recuId: string }>(liste: T[]) => new Map(liste.map((x) => [x.recuId, x]));
  const souches = par(lireSouches(d)), carnets = par(d.carnets), demandes = par(d.annulations), approbations = par(d.approbations), refus = par(d.refus_annulations);
  return [...Map.groupBy(d.versements, (v) => v.recuId)]
    .map(([recuId, parts]): Recu => {
      const v = parts.find((p) => p.id === recuId) ?? parts[0]!;
      const total = (k: "montant" | "cents") => parts.reduce((t, p) => t + p[k], 0);
      const demande = demandes.get(recuId);
      const annule = d.annules.has(recuId);
      const refusee = !!demande && refus.get(recuId)?.rang === demande.rang;
      return {
        recuId, v, demande,
        somme: sommeDuRecu({ montant: total("montant"), cents: total("cents"), devise: v.devise }),
        carnet: carnets.get(recuId)?.numeroCarnet ?? null,
        souche: souches.get(recuId)?.etat ?? null,
        etat: annule ? "annule" : !demande ? "valable" : refusee ? "refus" : "demande",
        decision: annule ? approbations.get(recuId) : refusee ? refus.get(recuId) : undefined,
      };
    })
    .sort((a, b) => b.v.date.localeCompare(a.v.date) || b.v.numero.localeCompare(a.v.numero));
}

export type FiltreRecus = "tous" | "elec" | "carnet" | "demande" | "annule";

export function filtrerRecus(recus: Recu[], f: FiltreRecus, recherche: string, membreDe: (id: string) => Membre | undefined): Recu[] {
  const q = recherche.trim().toLowerCase();
  return recus.filter((r) => {
    if (f === "elec" ? r.carnet !== null : f === "carnet" ? r.carnet === null : f !== "tous" && r.etat !== f) return false;
    if (!q) return true;
    const m = membreDe(r.v.membreId);
    return `${m ? `${nomComplet(m)} ${numeroDeFiche(m)}` : ""} ${r.v.numero} ${r.carnet ? `carnet ${r.carnet}` : "électronique"}`.toLowerCase().includes(q);
  });
}

const enumerer = (mois: Mois[]): string => {
  const noms = mois.map((m) => nomLong(m).toLowerCase());
  return noms.length > 3 ? `${noms[0]} à ${noms.at(-1)}` : noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0]!;
};
const majuscule = (t: string) => t[0]!.toUpperCase() + t.slice(1);

/** Ce que devient la situation du membre sans ce reçu. */
export function effetDeLAnnulation(avant: EtatDuMembre, apres: EtatDuMembre, moisCourant: Mois): string {
  const reste = formatUsd(apres.adhesion.resteCents);
  if (avant.adhesion.soldee && !apres.adhesion.soldee) return `L'adhésion n'est plus soldée : il reste ${reste} à payer. Une carte déjà préparée est à reprendre.`;
  const phrases = apres.adhesion.resteCents !== avant.adhesion.resteCents ? [`Le reste sur l'adhésion repasse à ${reste}.`] : [];
  const ensuite = new Map(apres.mois.map((m) => [m.mois, m]));
  const touches = avant.mois
    .map((m) => ({ mois: m.mois, perdu: m.payeCents - (ensuite.get(m.mois)?.payeCents ?? 0), paye: ensuite.get(m.mois)?.payeCents ?? 0, reste: ensuite.has(m.mois) ? resteDuMois(ensuite.get(m.mois)!) : m.duCents }))
    .filter((m) => m.perdu > 0 && m.reste > 0);
  const entiers = touches.filter((m) => m.paye === 0 && m.mois <= moisCourant);
  const futurs = touches.filter((m) => m.paye === 0 && m.mois > moisCourant);
  if (entiers.length)
    phrases.push(`${majuscule(enumerer(entiers.map((m) => m.mois)))} ${entiers.length > 1 ? "redeviennent dus" : "redevient dû"} (${formatUsd(entiers.reduce((t, m) => t + m.reste, 0))}).`);
  if (futurs.length) phrases.push(`${majuscule(enumerer(futurs.map((m) => m.mois)))} ${futurs.length > 1 ? "repassent" : "repasse"} à venir.`);
  for (const m of touches.filter((x) => x.paye > 0)) phrases.push(`${nomLong(m.mois)} : le reste repasse à ${formatUsd(m.reste)}.`);
  return phrases.join(" ") || `Le reste à payer de ${nomLong(moisCourant).toLowerCase()} ne change pas.`;
}
