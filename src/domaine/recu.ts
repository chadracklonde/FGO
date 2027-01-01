import { etatDuMembre, type EtatDuMembre } from "./cotisant";
import type { Membre } from "./membre";
import { nomLong } from "./mois";
import { partDuVersement, type PartDeMois } from "./repartition";
import type { Mois, Tarif } from "./types";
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

/** Motif d'un reçu déjà enregistré : son effet une fois placés les versements qui le précèdent. */
export function motifDuRecu(
  m: Membre, versements: Versement[], annules: Set<string>, tarifs: Record<string, Tarif[]>, moisCourant: Mois, recuId: string, categorie: string,
): string {
  const recu = versements.filter((v) => v.recuId === recuId);
  const premier = recu[0];
  if (!premier) return "";
  const avant = versements.filter((v) => v.recuId !== recuId && (v.date.localeCompare(premier.date) || v.numero.localeCompare(premier.numero)) < 0);
  const etat = (liste: Versement[]) => etatDuMembre(m, liste, annules, tarifs, moisCourant);
  const a = apercu(etat(avant), etat([...avant, ...recu]), recu.reduce((t, v) => t + v.cents, 0));
  return libelleDuMotif(a, recu.some((v) => v.type === "adhesion"), categorie);
}
