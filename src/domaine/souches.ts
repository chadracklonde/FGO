import type { AuNomDe } from "./assistance";
import { doublonsCarnet, etatRecu, normaliserCarnet } from "./carnet";
import { formatCdf, formatMontant, formatUsd, lireMontant } from "./montants";
import type { Devise } from "./types";
import type { Nature, Versement } from "./versement";

export type EtatSouche = "a_verifier" | "souche_manquante" | "ecart" | "verifie";

export interface Souche extends Pick<AuNomDe, "pour"> {
  recuId: string;
  numero: string;
  numeroCarnet: string;
  /** Personne qui a encaissé : elle seule ajoute la photo, avec le super administrateur. */
  par: string;
  encaisseParNom: string;
  membreId: string;
  type: Nature;
  date: string;
  /** Total du reçu, surplus d'adhésion compris. */
  montant: number;
  cents: number;
  devise: Devise;
  etat: EtatSouche;
  /** Un autre reçu porte le même numéro de carnet. */
  doublon: boolean;
}

export function lireSouches(d: {
  versements: Versement[];
  carnets: { recuId: string; numeroCarnet: string; par: string; photo: boolean }[];
  verifications: { recuId: string }[];
  ecarts: { recuId: string }[];
  annules: Set<string>;
}): Souche[] {
  const parRecu = Map.groupBy(d.versements, (v) => v.recuId);
  const verifies = new Set(d.verifications.map((v) => v.recuId));
  const ecarts = new Set(d.ecarts.map((e) => e.recuId));
  const doublons = new Set(doublonsCarnet(d.carnets));
  return d.carnets
    .flatMap((c): Souche[] => {
      const parts = parRecu.get(c.recuId);
      const premier = parts?.find((v) => v.id === c.recuId);
      if (!parts || !premier || d.annules.has(c.recuId)) return [];
      const { numero, encaisseParNom, membreId, type, date, devise, pour } = premier;
      const total = (k: "montant" | "cents") => parts.reduce((t, v) => t + v[k], 0);
      return [{
        recuId: c.recuId, numero, numeroCarnet: c.numeroCarnet, par: c.par, pour, encaisseParNom, membreId, type, date, devise,
        montant: total("montant"), cents: total("cents"),
        etat: ecarts.has(c.recuId) ? "ecart" : (etatRecu({ recu: "manuel" }, c.photo, verifies.has(c.recuId)) as EtatSouche),
        doublon: doublons.has(normaliserCarnet(c.numeroCarnet)),
      }];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.numero.localeCompare(a.numero));
}

/** Compare le montant lu sur la souche au montant saisi. Null si rien de lisible n'est tapé. */
export function montantCorrespond(texte: string, s: Pick<Souche, "montant" | "devise">): boolean | null {
  const lu = lireMontant(texte, s.devise);
  return lu === null ? null : lu === s.montant;
}

export const sommeDuRecu = (s: Pick<Souche, "montant" | "devise" | "cents">): string =>
  s.devise === "CDF" ? `${formatCdf(s.montant)} = ${formatUsd(s.cents)}` : formatMontant(s.montant, s.devise);
