import type { Versement } from "./versement";

export type EtatRecu = "electronique" | "souche_manquante" | "a_verifier" | "verifie";

export function etatRecu(v: Pick<Versement, "recu">, aSouche: boolean, verifie: boolean): EtatRecu {
  if (v.recu === "electronique") return "electronique";
  if (!aSouche) return "souche_manquante";
  return verifie ? "verifie" : "a_verifier";
}

type AvecCarnet = Pick<Versement, "recuId" | "numeroCarnet">;
export const normaliserCarnet = (n: string | null) => (n ?? "").trim().replace(/^0+(?=.)/, "");

/** Numéros de carnet portés par plusieurs reçus. « 0012 » et « 12 » sont le même numéro. */
export function doublonsCarnet(liste: AvecCarnet[]): string[] {
  const recus = new Map<string, Set<string>>();
  for (const v of liste) {
    const n = normaliserCarnet(v.numeroCarnet);
    if (n) recus.set(n, (recus.get(n) ?? new Set()).add(v.recuId));
  }
  return [...recus].filter(([, ids]) => ids.size > 1).map(([n]) => n);
}

export const carnetDejaUtilise = (liste: AvecCarnet[], numero: string, saufRecu?: string): boolean =>
  normaliserCarnet(numero) !== "" && liste.some((v) => v.recuId !== saufRecu && normaliserCarnet(v.numeroCarnet) === normaliserCarnet(numero));
