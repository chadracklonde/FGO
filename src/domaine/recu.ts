import { etatDuMembre, type EtatDuMembre } from "./cotisant";
import { civilite, nomComplet, type Membre } from "./membre";
import { formatUsd } from "./montants";
import { aujourdhui, finDuMois, formatDate, moisDe, nomLong } from "./mois";
import { partDuVersement, type PartDeMois } from "./repartition";
import type { Devise, Mois, Tarif } from "./types";
import type { Versement } from "./versement";

export interface Apercu {
  partAdhesionCents: number;
  surplusCents: number;
  resteAdhesionCents: number;
  vientDeSolder: boolean;
  parts: PartDeMois[];
  nonAffecteCents: number;
}

/** Effet d'un versement, par différence entre la situation avant et après. */
export function apercu(avant: EtatDuMembre, apres: EtatDuMembre, cents: number): Apercu {
  const partAdhesionCents = apres.adhesion.verseCents - avant.adhesion.verseCents;
  return {
    partAdhesionCents,
    surplusCents: cents - partAdhesionCents,
    resteAdhesionCents: apres.adhesion.resteCents,
    vientDeSolder: apres.adhesion.soldee && !avant.adhesion.soldee,
    parts: partDuVersement(avant.mois, apres.mois),
    nonAffecteCents: Math.max(0, apres.nonAffecteCents - avant.nonAffecteCents),
  };
}

export function resumeDesMois(parts: PartDeMois[]): string {
  const noms = parts.map((p) => nomLong(p.mois).toLowerCase() + (p.resteCents ? " (partiel)" : ""));
  return noms.length > 3 ? `${noms[0]} à ${noms.at(-1)}` : noms.join(", ");
}

export const libelleDuMotif = (a: Pick<Apercu, "surplusCents" | "parts">, adhesion: boolean, categorie: string): string =>
  adhesion ? `Adhésion, ${categorie}${a.surplusCents > 0 ? " et cotisations" : ""}` : `Cotisation : ${resumeDesMois(a.parts)}`;

/** Ce qu'un versement laisse sur un mois. */
export const detailDuMois = (p: PartDeMois) =>
  `${formatUsd(p.verseCents)}${p.resteCents ? ` · reste ${formatUsd(p.resteCents)}` : " · soldé"}${p.tolere ? " (petit reste toléré)" : ""}`;

/** Contenu d'un reçu, figé au moment du versement. */
export interface DonneesRecu {
  numero: string;
  codePublic: string;
  recuDe: string;
  montant: number;
  devise: Devise;
  taux: number;
  cents: number;
  motif: string;
  surplus: { adhesionCents: number; cotisationsCents: number; parts: PartDeMois[] } | null;
  /** Mois touchés par le versement. */
  parts: PartDeMois[];
  resteLibelle: string;
  resteCents: number;
  date: string;
  encaissePar: string;
}

type Situation = [m: Membre, versements: Versement[], annules: Set<string>, tarifs: Record<string, Tarif[]>, moisCourant: Mois];

/** Effet d'un reçu déjà enregistré, une fois placés les versements qui le précèdent. Un reçu annulé garde les mois qu'il payait. */
function effetDuRecu([m, versements, tousAnnules, tarifs, moisCourant]: Situation, recuId: string) {
  const annules = new Set([...tousAnnules].filter((id) => id !== recuId));
  const recu = versements.filter((v) => v.recuId === recuId);
  const premier = recu[0];
  if (!premier) return null;
  const avant = versements.filter((v) => v.recuId !== recuId && (v.date.localeCompare(premier.date) || v.numero.localeCompare(premier.numero)) < 0);
  const etat = (liste: Versement[]) => etatDuMembre(m, liste, annules, tarifs, moisCourant);
  const apres = etat([...avant, ...recu]);
  const cents = recu.reduce((t, v) => t + v.cents, 0);
  return { recu, premier, cents, apres, a: apercu(etat(avant), apres, cents), adhesion: recu.some((v) => v.type === "adhesion") };
}

export function motifDuRecu(
  m: Membre, versements: Versement[], annules: Set<string>, tarifs: Record<string, Tarif[]>, moisCourant: Mois, recuId: string, categorie: string,
): string {
  const e = effetDuRecu([m, versements, annules, tarifs, moisCourant], recuId);
  return e ? libelleDuMotif(e.a, e.adhesion, categorie) : "";
}

/** Libellé du reste à payer, tel qu'il figure sur un reçu. */
export const libelleDuReste = (adhesion: boolean, mois: Mois): string => (adhesion ? "Reste sur l'adhésion" : `Reste dû au ${formatDate(finDuMois(mois))}`);

/** Refait un reçu avec la situation du mois de son émission. Rend null s'il n'existe pas. */
export function reconstruireRecu(
  m: Membre, versements: Versement[], annules: Set<string>, tarifs: Record<string, Tarif[]>, recuId: string, categorie: string,
): DonneesRecu | null {
  const emis = versements.find((v) => v.recuId === recuId);
  if (!emis) return null;
  const mois = moisDe(emis.creeLe ? aujourdhui(new Date(emis.creeLe)) : emis.date);
  const { recu, premier: v, cents, apres, a, adhesion } = effetDuRecu([m, versements, annules, tarifs, mois], recuId)!;
  return {
    numero: v.numero, codePublic: v.codePublic, recuDe: civilite(m) + nomComplet(m), montant: recu.reduce((t, x) => t + x.montant, 0), devise: v.devise, taux: v.taux, cents,
    motif: libelleDuMotif(a, adhesion, categorie),
    surplus: adhesion && a.surplusCents > 0 ? { adhesionCents: a.partAdhesionCents, cotisationsCents: a.surplusCents, parts: a.parts } : null,
    parts: a.parts,
    resteLibelle: libelleDuReste(adhesion, mois),
    resteCents: adhesion ? a.resteAdhesionCents : apres.resteCents,
    date: v.date,
    encaissePar: v.encaisseParNom,
  };
}
