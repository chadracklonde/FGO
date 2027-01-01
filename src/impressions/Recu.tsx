import { CodeQr, lienRecu } from "../composants/CodeQr";
import { Logo } from "../composants/Logo";
import type { Association } from "../domaine/association";
import { formatDate, nomLong } from "../domaine/mois";
import { formatCdf, formatMontant, formatUsd } from "../domaine/montants";
import type { PartDeMois } from "../domaine/repartition";
import type { Devise } from "../domaine/types";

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
  resteLibelle: string;
  resteCents: number;
  date: string;
  encaissePar: string;
}

export const detailDuMois = (p: PartDeMois) =>
  `${formatUsd(p.verseCents)}${p.resteCents ? ` · reste ${formatUsd(p.resteCents)}` : " · soldé"}${p.tolere ? " (petit reste toléré)" : ""}`;

export const lignesDuRecu = (r: DonneesRecu, a: Association): [string, string][] => [
  ["Reçu de", r.recuDe],
  ["Somme", formatMontant(r.montant, r.devise)],
  ["Taux", `1 USD = ${formatCdf(r.taux)}`],
  ["Équivalent", formatUsd(r.cents)],
  ["Motif", r.motif],
  ...(r.surplus
    ? [
        ["Adhésion", formatUsd(r.surplus.adhesionCents)] as [string, string],
        ["Cotisations", formatUsd(r.surplus.cotisationsCents)] as [string, string],
        ...r.surplus.parts.map((p): [string, string] => [nomLong(p.mois), detailDuMois(p)]),
      ]
    : []),
  [r.resteLibelle, formatUsd(r.resteCents)],
  ["Fait à", `${a.lieu}, le ${formatDate(r.date)}`],
  ["Encaissé par", r.encaissePar],
];

export const texteDuRecu = (r: DonneesRecu, a: Association): string =>
  [a.nom, `Reçu n° ${r.numero}`, ...lignesDuRecu(r, a).map(([k, v]) => `${k} : ${v}`)].join("\n");

export function Recu({ recu: r, association: a }: { recu: DonneesRecu; association: Association }) {
  return (
    <div className="recu">
      <Logo source={a.logo} />
      <strong>{a.nom.toUpperCase()} asbl</strong>
      <span className="centre num">Reçu n° {r.numero}</span>
      {lignesDuRecu(r, a).map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}
      <CodeQr texte={lienRecu(r.codePublic)} taille={84} titre="Code QR du reçu" />
    </div>
  );
}
