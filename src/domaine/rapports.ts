import type { AuNomDe } from "./assistance";
import { echapper, pageDesDepenses, type ListeDeDepenses } from "./depenses-projet";
import { ajouterMois, finDuMois, formatDate } from "./mois";

/** Rapport technique d'un projet, ou rapport périodique de la chargée genre. Il ne contient que des totaux. */
export interface Rapport {
  id: string;
  type: "projet" | "social";
  projetId: string | null;
  periode: string;
  texte: string;
  chiffres: Record<string, number | string>;
  par: string;
  parNom: string;
  le: number;
}
export type Reception = AuNomDe & { id: string; parNom: string; le: number };

export interface Periode {
  nom: string;
  de: string;
  a: string;
}

/** Trimestre en cours et les quatre précédents, puis l'année en cours et la précédente. */
export function periodesDeRapport(jour: string): Periode[] {
  const annee = Number(jour.slice(0, 4));
  const premier = `${annee}-${String(Math.floor((Number(jour.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, "0")}`;
  const trimestres = [0, 1, 2, 3, 4].map((n) => {
    const de = ajouterMois(premier, -3 * n);
    const rang = (Number(de.slice(5, 7)) + 2) / 3;
    return { nom: `${rang}${rang === 1 ? "er" : "e"} trimestre ${de.slice(0, 4)}`, de: `${de}-01`, a: finDuMois(ajouterMois(de, 2)) };
  });
  return [...trimestres, ...[annee, annee - 1].map((a) => ({ nom: `Année ${a}`, de: `${a}-01-01`, a: `${a}-12-31` }))];
}

/** Dépenses de la période, gardées telles qu'elles étaient à la transmission du rapport d'un projet. Même identifiant que lui. */
export type DepensesDuRapport = ListeDeDepenses & { id: string };

/** Page autonome : elle s'ouvre et s'imprime depuis tout navigateur ou traitement de texte. */
export function pageDuRapport(r: { titre: string; periode: string; auteur: string; date: string; chiffres: Record<string, number | string>; texte: string; depenses?: ListeDeDepenses }): string {
  const e = echapper;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${e(r.titre)}, ${e(r.periode)}</title><style>body{font-family:Arial,sans-serif;max-width:720px;margin:32px auto;line-height:1.5;color:#10242c}h1{font-size:22px;color:#083a4c}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ccc;padding:6px 0}td+td{text-align:right;font-weight:bold}.depenses{font-size:12px}.depenses td,.depenses th{text-align:left;font-weight:normal;padding:5px 6px 5px 0;vertical-align:top}.depenses th{font-weight:bold}</style></head><body><p>Fondation Georges Okanda</p><h1>${e(r.titre)}</h1><p>${e(r.periode)}</p><table>${Object.entries(r.chiffres).map(([k, v]) => `<tr><td>${e(k)}</td><td>${e(String(v))}</td></tr>`).join("")}</table>${r.texte.split("\n").filter((x) => x.trim()).map((x) => `<p>${e(x)}</p>`).join("")}${r.depenses ? pageDesDepenses(r.depenses) : ""}<p>Établi par ${e(r.auteur)}, le ${formatDate(r.date)}.</p></body></html>`;
}

export const nomDeFichier = (titre: string, periode: string): string => `${`${titre} ${periode}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.html`;

