import type { Carnet } from "../donnees/souches";
import type { EtatDuMembre } from "./cotisant";
import { manquesDIdentite, type Membre } from "./membre";
import { ajouterMois, formatDate, nomLong, suiteDeMois } from "./mois";
import { formatUsd } from "./montants";
import { resteDuMois, type MoisReparti } from "./repartition";
import { sommeDuRecu } from "./souches";
import type { Mois } from "./types";
import type { Versement } from "./versement";

export interface CaseDeMois {
  mois: Mois;
  cle: "paye" | "reste" | "du" | "rien" | "avenir";
  resteCents: number;
}

/** Les douze mois d'une année. Un mois absent de la répartition ne doit rien, ou n'est pas encore dû. */
export function moisDeLAnnee(e: Pick<EtatDuMembre, "mois">, annee: string, moisCourant: Mois): CaseDeMois[] {
  const parMois = new Map(e.mois.map((m) => [m.mois, m]));
  return suiteDeMois(`${annee}-01`, `${annee}-12`).map((mois) => {
    const m = parMois.get(mois);
    if (!m) return { mois, cle: mois > moisCourant ? "avenir" : "rien", resteCents: 0 };
    return { mois, cle: m.etat === "partiel" ? "reste" : m.etat, resteCents: resteDuMois(m) };
  });
}

/** « Septembre : 2,00 $. Octobre, novembre : 5,00 $ chacun. » */
export function detailDuReste(mois: MoisReparti[], moisCourant: Mois): string {
  const groupes: { mois: Mois[]; cents: number }[] = [];
  for (const m of mois.filter((x) => x.mois <= moisCourant && resteDuMois(x) > 0)) {
    const g = groupes.at(-1);
    if (g && g.cents === resteDuMois(m) && ajouterMois(g.mois.at(-1)!, 1) === m.mois) g.mois.push(m.mois);
    else groupes.push({ mois: [m.mois], cents: resteDuMois(m) });
  }
  return groupes
    .map((g) => {
      const passe = g.mois[0]!.slice(0, 4) !== moisCourant.slice(0, 4);
      const noms = g.mois.map((m) => (passe ? nomLong(m) : nomLong(m).split(" ")[0]!).toLowerCase());
      const texte = noms.length > 3 ? `${noms[0]} à ${noms.at(-1)}` : noms.join(", ");
      return `${texte[0]!.toUpperCase()}${texte.slice(1)} : ${formatUsd(g.cents)}${noms.length > 1 ? " chacun" : ""}.`;
    })
    .join(" ");
}

export interface LigneDeVersement {
  cle: string;
  motif: string;
  somme: string;
  annule: boolean;
  reference: string;
}

/** Un reçu par ligne, du plus récent au plus ancien, puis les sommes notées avant la mise en service. */
export function lignesDeVersements(
  m: Membre, versements: Versement[], annules: Set<string>, carnets: Pick<Carnet, "recuId" | "numeroCarnet" | "photo">[], motifDe: (recuId: string) => string,
): LigneDeVersement[] {
  const recus = [...Map.groupBy(versements.filter((v) => v.membreId === m.id), (v) => v.recuId)]
    .map(([recuId, parts]) => ({ recuId, parts, v: parts.find((p) => p.id === recuId) ?? parts[0]! }))
    .sort((a, b) => b.v.date.localeCompare(a.v.date) || b.v.numero.localeCompare(a.v.numero));
  return [
    ...recus.map(({ recuId, parts, v }) => {
      const annule = annules.has(recuId);
      const carnet = carnets.find((c) => c.recuId === recuId);
      const total = (k: "montant" | "cents") => parts.reduce((t, p) => t + p[k], 0);
      return {
        cle: recuId,
        motif: annule ? `${v.type === "adhesion" ? "Adhésion" : "Cotisation"} (annulé)` : motifDe(recuId),
        somme: sommeDuRecu({ montant: total("montant"), cents: total("cents"), devise: v.devise }),
        annule,
        reference: [formatDate(v.date), `reçu ${v.numero}`, carnet && `carnet ${carnet.numeroCarnet}`, carnet && !carnet.photo && !annule && "souche manquante"].filter(Boolean).join(" · "),
      };
    }),
    ...m.reprises.map((r, i) => ({
      cle: `reprise-${i}`, motif: `${r.type === "adhesion" ? "Adhésion" : "Cotisation"}, avant la mise en service`, somme: formatUsd(r.cents), annule: false, reference: `${formatDate(r.date)} · sans reçu`,
    })),
  ];
}

const TEXTES = ["nom", "postnom", "prenom", "sexe", "lieuNaissance", "etatCivil", "profession", "etudes", "province", "nationalite", "qualite", "adresse", "telephone", "email"] as const;
const DATES = ["dateNaissance", "declarationLe"] as const;
export type ChampModifiable = (typeof TEXTES)[number] | (typeof DATES)[number];
export type SaisieModification = Record<ChampModifiable, string>;

export const champsModifiables = (m: Membre): SaisieModification =>
  Object.fromEntries([...TEXTES, ...DATES].map((k) => [k, m[k] ?? ""])) as SaisieModification;

/** Champs changés depuis l'ouverture du formulaire : la saisie faite entre-temps par une autre personne reste intacte. */
export function modificationsDeLaFiche(depart: SaisieModification, f: SaisieModification): Partial<Membre> {
  const change = (k: ChampModifiable) => f[k].trim() !== depart[k];
  return Object.fromEntries([
    ...TEXTES.filter(change).map((k) => [k, f[k].trim()]),
    ...DATES.filter(change).map((k) => [k, f[k] || null]),
  ]);
}

export function controlerModification(f: SaisieModification, type: Membre["type"], aujourdhui: string): string[] {
  return [...manquesDIdentite({ ...f, type }, aujourdhui), ...(f.declarationLe > aujourdhui ? ["une date de déclaration passée"] : [])];
}
