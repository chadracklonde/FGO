import type { Saisie } from "../donnees/rejets";
import { carnetDejaUtilise } from "./carnet";
import type { SaisieDepense } from "./depenses";
import type { Membre } from "./membre";
import { formatDate } from "./mois";
import { ecartDeTaux } from "./montants";
import type { SaisieVersement } from "./versement";

/** Versement refusé, avec l'identité du reçu déjà remis au membre. */
export type VersementRefuse = SaisieVersement & { montant: number; membreId: string; recuId: string; numero: string; codePublic: string };

export type ChampACorriger = "date" | "montant" | "taux" | "numeroCarnet" | "dateAdhesion" | "adhesionCents";

export function lireVersementRefuse(s: Pick<Saisie, "action" | "donnees">): VersementRefuse | null {
  const d = s.donnees as VersementRefuse | null;
  return s.action === "versement" && d?.recuId && d.numero && d.montant ? d : null;
}

export function lireFicheRefusee(s: Pick<Saisie, "action" | "donnees">): Membre | null {
  const d = s.donnees as Membre | null;
  return s.action === "fiche créée" && d?.id && d.numero ? d : null;
}

/** Dépense refusée, à reprendre dans son formulaire. */
export function lireDepenseRefusee(s: Pick<Saisie, "action" | "donnees">): (SaisieDepense & { montant: number }) | null {
  const d = s.donnees as (SaisieDepense & { montant: number; aide?: string }) | null;
  return s.action === "dépense saisie" && d?.montant && d.rubrique !== "avance" ? d : null;
}

export function champsACorriger(s: Saisie): ChampACorriger[] {
  const v = lireVersementRefuse(s);
  if (v) return ["date", "montant", "taux", ...(v.recu === "manuel" ? (["numeroCarnet"] as const) : [])];
  return lireFicheRefusee(s)?.ancien ? ["dateAdhesion", "adhesionCents"] : [];
}

interface Contexte {
  jour: string;
  miseEnService: string;
  membres: { id: string }[];
  carnets: { recuId: string; numeroCarnet: string }[];
  dernierTaux: number | null;
}

/** Le serveur ne dit pas quelle règle a refusé : l'application retrouve les causes qu'elle peut vérifier. */
export function diagnostiquer(s: Saisie, c: Contexte): { motif: string; champ: ChampACorriger | null } {
  const v = lireVersementRefuse(s);
  const f = lireFicheRefusee(s);
  if (v) {
    if (!c.membres.some((m) => m.id === v.membreId)) return { motif: "La fiche de ce membre n'est pas enregistrée. Renvoyez d'abord sa fiche.", champ: null };
    if (v.date > c.jour) return { motif: `La date du versement (${formatDate(v.date)}) est dans le futur.`, champ: "date" };
    if (v.numeroCarnet && carnetDejaUtilise(c.carnets, v.numeroCarnet, v.recuId)) return { motif: `Le numéro de carnet ${v.numeroCarnet} est déjà enregistré.`, champ: "numeroCarnet" };
    if (ecartDeTaux(v.taux, c.dernierTaux)) return { motif: `Le taux saisi (${v.taux}) s'écarte de plus de 10 % du dernier taux.`, champ: "taux" };
  }
  if (f?.ancien && c.miseEnService && (f.dateAdhesion ?? "") >= c.miseEnService)
    return { motif: `La date d'adhésion n'est pas antérieure à la mise en service (${formatDate(c.miseEnService)}).`, champ: "dateAdhesion" };
  return { motif: s.motif ?? "Motif inconnu.", champ: null };
}
