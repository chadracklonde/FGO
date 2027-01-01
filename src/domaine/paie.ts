import type { AuNomDe } from "./assistance";
import { conditionsDuMois, enService, type Agent, type Conditions } from "./agents";
import { controlerDepense, type SaisieDepense } from "./depenses";
import type { Ecriture } from "./livre";
import { nomComplet } from "./membre";
import type { Devise, Mois } from "./types";

const DEVISES: Devise[] = ["USD", "CDF"];

/** Une avance est une dépense au même identifiant. Seul son détail nomme l'agent. */
export interface Avance {
  id: string;
  agentId: string;
  montant: number;
  devise: Devise;
  date: string;
  motif: string;
  /** Retenue prévue chaque mois. */
  mensualite: number;
  creePar: string;
}

export const LIBELLE_AVANCE = "Avance au personnel";

export interface ElementDePaie {
  nature: "salaire" | "prime" | "avance" | "retenue";
  libelle: string;
  /** Toujours positif ; la nature dit s'il s'ajoute ou se retranche. */
  montant: number;
  devise: Devise;
  avanceId?: string;
}

export interface LigneDePaie {
  matricule: string;
  nom: string;
  fonction: string;
  elements: ElementDePaie[];
  net: Record<Devise, number>;
}

/** Liste du mois. Une liste refusée, ou un oubli, donne une nouvelle liste au rang suivant. */
export interface Paie extends AuNomDe {
  /** « 2027-01_1 » : mois et rang. */
  id: string;
  mois: Mois;
  rang: number;
  lignes: Record<string, LigneDePaie>;
  totaux: Record<Devise, number>;
  /** Taux du jour, si la liste contient des francs, et total équivalent en cents de dollar. */
  taux: number | null;
  cents: number;
  prepareePar: string;
  prepareeParNom: string;
  creeLe?: number;
}

const estGain = (e: ElementDePaie) => e.nature === "salaire" || e.nature === "prime";

export function netDe(elements: ElementDePaie[]): Record<Devise, number> {
  const net = { USD: 0, CDF: 0 };
  for (const e of elements) net[e.devise] += estGain(e) ? e.montant : -e.montant;
  return net;
}

export const totauxDePaie = (lignes: Record<string, LigneDePaie>): Record<Devise, number> =>
  Object.values(lignes).reduce((t, l) => ({ USD: t.USD + l.net.USD, CDF: t.CDF + l.net.CDF }), { USD: 0, CDF: 0 });

/** L'écriture ne porte que le total du mois : une par devise. */
export const ecritureDePaie = (paieId: string, devise: Devise): string => `paie_${paieId}_${devise.toLowerCase()}`;

const annuleeEnEntier = (p: Paie, annulees: Set<string>) => {
  const payees = DEVISES.filter((d) => p.totaux[d] > 0);
  return payees.length > 0 && payees.every((d) => annulees.has(ecritureDePaie(p.id, d)));
};

/** Agents déjà inscrits sur une liste du mois qui n'est ni refusée ni annulée. */
export const agentsDejaListes = (mois: Mois, paies: Paie[], refusees: Set<string>, annulees: Set<string>): Set<string> =>
  new Set(paies.filter((p) => p.mois === mois && !refusees.has(p.id) && !annuleeEnEntier(p, annulees)).flatMap((p) => Object.keys(p.lignes)));

/**
 * Reste à retenir sur chaque avance. Une liste encore à approuver compte déjà, pour ne pas retenir deux fois.
 * Une avance qui n'est pas sortie de la caisse ne se retient pas.
 */
export function restesDesAvances(avances: Avance[], paies: Paie[], refusees: Set<string>, ecritures: Pick<Ecriture, "id" | "type" | "avanceId" | "montant">[], annulees: Set<string>): Map<string, number> {
  const sorties = new Set(ecritures.filter((e) => e.type === "depense" && !annulees.has(e.id)).map((e) => e.id));
  const restes = new Map(avances.map((a) => [a.id, sorties.has(a.id) && !annulees.has(a.id) ? a.montant : 0]));
  const retrancher = (id: string, montant: number) => restes.set(id, Math.max(0, (restes.get(id) ?? 0) - montant));
  for (const p of paies) {
    if (refusees.has(p.id)) continue;
    for (const e of Object.values(p.lignes).flatMap((l) => l.elements)) if (e.avanceId && !annulees.has(ecritureDePaie(p.id, e.devise))) retrancher(e.avanceId, e.montant);
  }
  for (const e of ecritures) if (e.type === "recette" && e.avanceId && !annulees.has(e.id)) retrancher(e.avanceId, e.montant);
  return restes;
}

/** Propose la liste du mois. Les retenues sociales et les primes exceptionnelles s'y ajoutent à la main. */
export function preparerLignes(d: {
  mois: Mois;
  agents: Agent[];
  conditions: Record<string, Conditions[]>;
  avances: Avance[];
  restes: Map<string, number>;
  deja: Set<string>;
}): Record<string, LigneDePaie> {
  const lignes: Record<string, LigneDePaie> = {};
  for (const a of d.agents) {
    const c = conditionsDuMois(d.conditions[a.id] ?? [], d.mois);
    if (!c || d.deja.has(a.id) || !enService(a, d.mois)) continue;
    const elements: ElementDePaie[] = [
      ...(c.salaire ? [{ nature: "salaire" as const, libelle: "Salaire", ...c.salaire }] : []),
      ...c.primes.map((p) => ({ nature: "prime" as const, ...p })),
    ];
    for (const v of d.avances.filter((x) => x.agentId === a.id)) {
      const montant = Math.min(v.mensualite, d.restes.get(v.id) ?? 0, netDe(elements)[v.devise]);
      if (montant > 0) elements.push({ nature: "avance", libelle: "Retenue sur avance", montant, devise: v.devise, avanceId: v.id });
    }
    lignes[a.id] = { matricule: a.matricule, nom: nomComplet(a), fonction: a.fonction, elements, net: netDe(elements) };
  }
  return lignes;
}

/** À vérifier avant l'envoi, et de nouveau par la personne qui approuve : le serveur ne sait pas refaire ces sommes. */
export function controlerPaie(p: Pick<Paie, "lignes" | "totaux">): string[] {
  const lignes = Object.values(p.lignes);
  if (!lignes.length) return ["La liste est vide."];
  const motifs: string[] = [];
  for (const l of lignes) {
    const net = netDe(l.elements);
    if (l.elements.some((e) => !Number.isInteger(e.montant) || e.montant <= 0 || !e.libelle.trim())) motifs.push(`${l.nom} : un montant ou un libellé manque.`);
    if (net.USD < 0 || net.CDF < 0) motifs.push(`${l.nom} : les retenues dépassent les gains.`);
    if (DEVISES.some((d) => net[d] !== l.net[d])) motifs.push(`${l.nom} : le net ne correspond pas au détail.`);
  }
  const t = totauxDePaie(p.lignes);
  if (DEVISES.some((d) => t[d] !== p.totaux[d])) motifs.push("Le total ne correspond pas aux lignes.");
  return motifs;
}

/** Une liste où figure le Directeur exécutif va au Président. `liens` : agent de chaque compte. */
export const concerneLeDirecteur = (p: Pick<Paie, "lignes">, liens: { id: string; agentId: string }[], comptes: { uid: string; role: string | null; actif: boolean }[]): boolean =>
  liens.some((l) => l.agentId in p.lignes && comptes.some((c) => c.uid === l.id && c.actif && c.role === "directeur"));

export const sommesDePaie = (totaux: Record<Devise, number>) => DEVISES.map((devise) => ({ montant: totaux[devise], devise }));

export type EtatPaie = "a_approuver" | "au_president" | "approuvee" | "payee" | "refusee" | "annulee";

export const ETATS_PAIE: Record<EtatPaie, string> = {
  a_approuver: "Chez le Directeur exécutif",
  au_president: "Chez le Président",
  approuvee: "Approuvée, à payer",
  payee: "Payée",
  refusee: "Refusée",
  annulee: "Annulée",
};

export function etatPaie(p: Paie, d: { avis: unknown; decision: { approuve: boolean } | undefined; ecritures: Set<string>; annulees: Set<string> }): EtatPaie {
  const sorties = DEVISES.filter((x) => p.totaux[x] > 0);
  if (d.decision?.approuve === false) return "refusee";
  if (annuleeEnEntier(p, d.annulees)) return "annulee";
  if (sorties.length && sorties.every((x) => d.ecritures.has(ecritureDePaie(p.id, x)))) return "payee";
  if (d.decision) return sorties.length ? "approuvee" : "payee";
  return d.avis ? "au_president" : "a_approuver";
}

export interface Bulletin extends Omit<LigneDePaie, "elements"> {
  mois: Mois;
  gains: ElementDePaie[];
  retenues: ElementDePaie[];
}

export function bulletin(p: Paie, agentId: string): Bulletin | null {
  const l = p.lignes[agentId];
  if (!l) return null;
  const { elements, ...reste } = l;
  return { mois: p.mois, ...reste, gains: elements.filter(estGain), retenues: elements.filter((e) => !estGain(e)) };
}

export type SaisieAvance = Pick<SaisieDepense, "montant" | "devise" | "taux" | "tauxConfirme" | "date"> & { motif: string; mensualite: number | null };

/** `devises` : celles où l'agent est payé. L'avance se retient dans sa devise. */
export function controlerAvance(s: SaisieAvance, aujourdhui: string, devises: Devise[]): string[] {
  const motifs = controlerDepense({ ...s, rubrique: "avance", libelle: LIBELLE_AVANCE, beneficiaire: "" }, aujourdhui, true);
  if (!devises.includes(s.devise)) motifs.push(`L'agent n'est pas payé en ${s.devise === "USD" ? "dollars" : "francs"} : l'avance ne pourrait pas être retenue.`);
  if (!s.mensualite || s.mensualite < 0 || (s.montant && s.mensualite > s.montant)) motifs.push("Saisissez une retenue mensuelle, au plus égale à l'avance.");
  return motifs;
}
