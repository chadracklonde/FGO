import { CodeQr, lienRecu } from "../composants/CodeQr";
import { Logo } from "../composants/Logo";
import type { Association } from "../domaine/association";
import { nomDuCompte } from "../domaine/comptes";
import { nomDuDonateur, numeroDeDon, type Don } from "../domaine/dons";
import { formatDate } from "../domaine/mois";
import { formatCdf, formatMontant, formatUsd } from "../domaine/montants";

/** `bien` : numéro à l'inventaire. `projet` : nom du projet à qui le don est réservé. */
export interface DetailDuDon {
  bien?: string;
  projet?: string;
}

export const lignesDuDon = (d: Don, x: DetailDuDon, a: Association): [string, string][] => [
  ["Date", formatDate(d.date)],
  ["Reçu de", nomDuDonateur(d)],
  ...((d.nature === "argent" ? [["Somme", formatMontant(d.montant, d.devise)]] : [["Don en nature", d.description], ["Valeur estimée", formatMontant(d.montant, d.devise)]]) as [string, string][]),
  ...((d.devise === "CDF" ? [["Taux", `1 USD = ${formatCdf(d.taux)}`], ["Équivalent", formatUsd(d.cents)]] : []) as [string, string][]),
  ...((d.durable && x.bien ? [["Inventaire", x.bien]] : []) as [string, string][]),
  ...((d.compte ? [["Reçu dans", nomDuCompte(d.compte)]] : []) as [string, string][]),
  ["Réservé à", x.projet ?? "Non réservé"],
  ["Fait à", a.lieu],
];

const MERCI = "La Fondation Georges Okanda atteste avoir reçu ce don et vous en remercie.";

export const texteDuRecuDeDon = (d: Don, x: DetailDuDon, a: Association): string =>
  [a.nom, `Reçu de don n° ${numeroDeDon(d)}`, ...lignesDuDon(d, x, a).map(([k, v]) => `${k} : ${v}`), MERCI, `Enregistré par : ${d.parNom}`, `Vérifier : ${lienRecu(d.codePublic)}`].join("\n");

/** Demi-page, sans signature ni sceau : le code QR permet de vérifier le reçu. */
export const RecuDeDon = ({ don: d, detail, association: a }: { don: Don; detail: DetailDuDon; association: Association }) => (
  <div className="recu-don">
    <header>
      <Logo variante="complet" source={a.logo} />
      <div><strong className="nom-fondation">{a.nom.toUpperCase()} asbl</strong><span>{a.adresse}</span></div>
    </header>
    <h1>REÇU DE DON N° {numeroDeDon(d)}</h1>
    <div>{lignesDuDon(d, detail, a).map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}</div>
    <p>{MERCI}</p>
    <div className="bas">
      <div><span className="note">Enregistré par</span><br /><b>{d.parNom}</b></div>
      <div className="qr"><CodeQr texte={lienRecu(d.codePublic)} taille={96} titre="Code QR du reçu de don" /><span className="note">Scanner pour vérifier ce reçu</span></div>
    </div>
  </div>
);
