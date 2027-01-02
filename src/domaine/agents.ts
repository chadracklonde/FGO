import { finDuMois } from "./mois";
import type { Devise, Mois } from "./types";

export type StatutAgent = "salarie" | "benevole_indemnise" | "stagiaire" | "benevole";
export const STATUTS_AGENT: Record<StatutAgent, string> = {
  salarie: "Salarié", benevole_indemnise: "Bénévole indemnisé", stagiaire: "Stagiaire", benevole: "Bénévole",
};

export interface Agent {
  id: string;
  matricule: string;
  nom: string;
  postnom: string;
  prenom: string;
  sexe: string;
  lieuNaissance: string;
  dateNaissance: string | null;
  adresse: string;
  telephone: string;
  email: string;
  fonction: string;
  service: string;
  statut: StatutAgent;
  debut: string;
  /** Dernier jour de l'engagement. */
  fin: string | null;
  /** Fiche de membre de la même personne. */
  membreId: string | null;
  creePar: string;
}

/** Numéro affiché d'un agent. La fiche garde « A-000001 » : les fiches plus anciennes restent lisibles sans reprise. */
export const numeroDAgent = (matricule: string): string => `AG-${matricule}`;

export type FicheAgent = Omit<Agent, "id" | "matricule" | "creePar">;

export const AGENT_VIDE: FicheAgent = {
  nom: "", postnom: "", prenom: "", sexe: "", lieuNaissance: "", dateNaissance: null, adresse: "", telephone: "", email: "", fonction: "", service: "",
  statut: "salarie", debut: "", fin: null, membreId: null,
};

export interface Somme {
  montant: number;
  devise: Devise;
}

/** Salaire et primes de chaque mois à partir de `depuis`. Gardés à part de la fiche. */
export interface Conditions {
  depuis: Mois;
  salaire: Somme | null;
  primes: (Somme & { libelle: string })[];
}

/** Ajoute des conditions, ou remplace celles du même mois. */
export const ajouterConditions = (liste: Conditions[], nouvelles: Conditions): Conditions[] =>
  [...liste.filter((c) => c.depuis !== nouvelles.depuis), nouvelles].sort((a, b) => a.depuis.localeCompare(b.depuis));

export const conditionsDuMois = (liste: Conditions[], mois: Mois): Conditions | null =>
  [...liste].sort((a, b) => a.depuis.localeCompare(b.depuis)).findLast((c) => c.depuis <= mois) ?? null;

/** Nouveau salaire, ou prime du même nom. Le reste des conditions du mois ne change pas ; un montant nul retire l'élément. */
export function changerConditions(liste: Conditions[], depuis: Mois, prime: string | null, s: Somme): Conditions {
  const { salaire, primes } = conditionsDuMois(liste, depuis) ?? { salaire: null, primes: [] };
  if (prime === null) return { depuis, salaire: s.montant ? s : null, primes };
  const nom = prime.trim();
  const autres = primes.filter((p) => p.libelle.toLowerCase() !== nom.toLowerCase());
  return { depuis, salaire, primes: s.montant ? [...autres, { libelle: nom, ...s }] : autres };
}

/** Le dernier jour de l'engagement est arrivé. */
export const engagementTermine = (a: Pick<Agent, "fin">, jour: string): boolean => a.fin !== null && a.fin <= jour;

/** Vrai si l'engagement couvre au moins un jour du mois. */
export const enService = (a: Pick<Agent, "debut" | "fin">, mois: Mois): boolean =>
  a.debut <= finDuMois(mois) && (a.fin === null || a.fin >= `${mois}-01`);

export function controlerAgent(a: FicheAgent): string[] {
  const motifs: string[] = [];
  if (!a.nom.trim()) motifs.push("Saisissez le nom.");
  if (!a.prenom.trim()) motifs.push("Saisissez le prénom.");
  if (!a.fonction.trim()) motifs.push("Saisissez la fonction.");
  if (!a.debut) motifs.push("Saisissez la date de début.");
  else if (a.fin && a.fin < a.debut) motifs.push("La fin de l'engagement précède son début.");
  return motifs;
}

const positif = (s: Somme) => Number.isInteger(s.montant) && s.montant > 0;

export function controlerConditions(c: Conditions): string[] {
  const motifs: string[] = [];
  if (!c.depuis) motifs.push("Choisissez le premier mois.");
  if (!c.salaire && !c.primes.length) motifs.push("Saisissez un salaire ou une prime.");
  if (c.salaire && !positif(c.salaire)) motifs.push("Saisissez le montant du salaire.");
  if (c.primes.some((p) => !p.libelle.trim())) motifs.push("Nommez chaque prime.");
  if (c.primes.some((p) => !positif(p))) motifs.push("Saisissez le montant de chaque prime.");
  return motifs;
}

/** Les congés sont notés ; ils ne changent pas la paie. */
export interface Conge {
  id: string;
  agentId: string;
  de: string;
  a: string;
  motif: string;
  par: string;
}

export const controlerConge = (c: Pick<Conge, "de" | "a" | "motif">): string[] => [
  ...(!c.de || !c.a ? ["Saisissez les deux dates."] : c.a < c.de ? ["La fin du congé précède son début."] : []),
  ...(c.motif.trim() ? [] : ["Indiquez le motif."]),
];
