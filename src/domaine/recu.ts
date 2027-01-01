import type { EtatDuMembre } from "./cotisant";
import { nomLong } from "./mois";
import { partDuVersement, type PartDeMois } from "./repartition";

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
