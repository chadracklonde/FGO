import { nomDuCompte } from "./comptes";
import type { Depense } from "./depenses";
import type { Ecriture } from "./livre";
import { formatDate } from "./mois";
import { formatMontant, formatUsd } from "./montants";
import { enTableurCsv } from "./tableur";
import type { Devise } from "./types";

export interface LigneDeDepense {
  date: string;
  libelle: string;
  beneficiaire: string;
  montant: number;
  devise: Devise;
  taux: number;
  cents: number;
  compte: string;
  justificatif: boolean;
}
export interface ListeDeDepenses {
  lignes: LigneDeDepense[];
  cents: number;
}

/** Une avance et une aide gardent leur destinataire pour les profils concernés : la liste sort de l'application. */
const beneficiaireDe = (d: Depense | undefined) => (!d ? "" : d.aide ? "Bénéficiaire suivi" : d.rubrique === "avance" ? "Agent" : d.beneficiaire);

/** Dépenses payées d'un projet, de la plus ancienne à la plus récente. `imputees` : sans les écritures annulées. Une borne vide ne limite rien. */
export function depensesDuProjet(projetId: string, imputees: Ecriture[], depenses: Depense[], periode: { de: string; a: string } = { de: "", a: "" }): ListeDeDepenses {
  const parId = new Map(depenses.map((d) => [d.id, d]));
  const lignes = imputees
    .filter((e) => e.type === "depense" && e.projetId === projetId && e.date >= periode.de && (!periode.a || e.date <= periode.a))
    .sort((x, y) => x.date.localeCompare(y.date) || (x.creeLe ?? 0) - (y.creeLe ?? 0))
    .map((e): LigneDeDepense => {
      const d = parId.get(e.depenseId ?? e.id);
      // Toute dépense est demandée avec sa pièce, sauf une avance et les anciens bons.
      return { date: e.date, libelle: e.libelle, beneficiaire: beneficiaireDe(d), montant: e.montant, devise: e.devise, taux: e.taux, cents: e.cents, compte: nomDuCompte(e.compte), justificatif: !!d && !d.bon && d.rubrique !== "avance" };
    });
  return { lignes, cents: lignes.reduce((t, l) => t + l.cents, 0) };
}

const ouiNon = (x: boolean) => (x ? "Oui" : "Non");
export const COLONNES = ["Date", "Libellé", "Bénéficiaire", "Montant", "Taux", "Équivalent", "Compte", "Justificatif"];
export const cellules = (l: LigneDeDepense): string[] => [formatDate(l.date), l.libelle, l.beneficiaire, formatMontant(l.montant, l.devise), String(l.taux).replace(".", ","), formatUsd(l.cents), l.compte, ouiNon(l.justificatif)];

export const tableurDesDepenses = (r: ListeDeDepenses): string => enTableurCsv(
  ["Date", "Libellé", "Bénéficiaire", "Montant", "Devise", "Taux", "Équivalent (USD)", "Compte", "Justificatif"],
  [
    ...r.lignes.map((l) => [formatDate(l.date), l.libelle, l.beneficiaire, l.devise === "USD" ? l.montant / 100 : l.montant, l.devise, l.taux, l.cents / 100, l.compte, ouiNon(l.justificatif)]),
    ["Total", "", "", "", "", "", r.cents / 100, "", ""],
  ],
);

export const nomDePeriode = ({ de, a }: { de: string; a: string }): string =>
  de && a ? `Du ${formatDate(de)} au ${formatDate(a)}` : de ? `À partir du ${formatDate(de)}` : a ? `Jusqu'au ${formatDate(a)}` : "Toutes les dépenses";

export const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Partie du rapport téléchargé qui donne la liste. */
export const pageDesDepenses = (r: ListeDeDepenses): string =>
  `<h2>Dépenses de la période</h2>${r.lignes.length
    ? `<table class="depenses"><thead><tr>${COLONNES.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${r.lignes.map((l) => `<tr>${cellules(l).map((c) => `<td>${echapper(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
    : "<p>Aucune dépense payée pendant la période.</p>"}<p><b>Total : ${formatUsd(r.cents)}</b></p>`;
