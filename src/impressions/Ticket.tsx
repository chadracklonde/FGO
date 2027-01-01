import { CodeQr, lienRecu } from "../composants/CodeQr";
import { Logo } from "../composants/Logo";
import type { Association } from "../domaine/association";
import { formatDate, nomLong } from "../domaine/mois";
import { formatCdf, formatMontant, formatUsd } from "../domaine/montants";
import type { DonneesRecu } from "../domaine/recu";
import { detailDuMois } from "./Recu";

export type Papier = 58 | 80;

export const lignesDuTicket = (r: DonneesRecu, a: Pick<Association, "lieu">): [string, string][] => [
  ["Date", formatDate(r.date)],
  ["Reçu de", r.recuDe],
  ["Somme", formatMontant(r.montant, r.devise)],
  ...(r.devise === "CDF" ? [["Taux", `1 USD = ${formatCdf(r.taux)}`], ["Équivalent", formatUsd(r.cents)]] as [string, string][] : []),
  ["Motif", r.motif],
  ...(r.surplus ? [["Adhésion", formatUsd(r.surplus.adhesionCents)], ["Cotisations", formatUsd(r.surplus.cotisationsCents)]] as [string, string][] : []),
  ...r.parts.map((p): [string, string] => [nomLong(p.mois), detailDuMois(p)]),
  [r.resteLibelle, formatUsd(r.resteCents)],
  ["Fait à", a.lieu],
  ["Encaissé par", r.encaissePar],
];

/** Reçu étroit. Une imprimante de 58 mm imprime 48 mm de large, une de 80 mm en imprime 72. */
export function Ticket({ recu: r, association: a, papier }: { recu: DonneesRecu; association: Association; papier: Papier }) {
  return (
    <div className="ticket" style={{ width: papier === 58 ? "48mm" : "72mm" }}>
      <Logo source={a.logo} />
      <strong>{a.nom.toUpperCase()} asbl</strong>
      {(a.adresse || a.telephone) && <small>{[a.adresse, a.telephone].filter(Boolean).join(" · ")}</small>}
      <strong className="numero">REÇU N° {r.numero}</strong>
      {lignesDuTicket(r, a).map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}
      <CodeQr texte={lienRecu(r.codePublic)} taille={116} titre="Code QR du reçu" />
      <small>Scanner pour vérifier ce reçu</small>
    </div>
  );
}
