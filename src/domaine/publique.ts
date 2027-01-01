import type { Association } from "./association";
import { estProtege } from "./carte";
import { nomDuCompte } from "./comptes";
import { nomDuDonateur, numeroDeDon, type Don, type NatureDeDon } from "./dons";
import { numeroDeBien, type Bien } from "./inventaire";
import { civilite, nomComplet, numeroDeFiche, type Membre } from "./membre";
import { formatDate, moisDe, nomLong } from "./mois";
import { formatCdf, formatMontant, formatUsd } from "./montants";
import { detailDuMois, libelleDuMotif, libelleDuReste, type DonneesRecu } from "./recu";
import type { PartDeMois } from "./repartition";
import type { Devise, Mois } from "./types";
import type { Nature, Versement } from "./versement";

export interface RecuPublic {
  numero: string;
  date: string;
  montant: number;
  devise: Devise;
  annule: boolean;
  /** Présent pour un reçu de don. */
  don?: NatureDeDon;
  /** Absent d'un ancien reçu et d'un reçu annulé : la page reste courte. */
  detail?: DetailDeVersement | DetailDeDon;
}

/** Coordonnées de la fondation au moment du reçu. */
type Coordonnees = Pick<Association, "lieu" | "adresse" | "telephone">;

/** Détail du reçu imprimé. Les règles comparent chaque champ aux données réelles, sauf `mois`, `resteCents` et `moisCourant`. */
export interface DetailDeVersement extends Pick<Membre, "nom" | "postnom" | "prenom" | "sexe" | "type" | "annee"> {
  /** Personne mineure, ou d'âge inconnu : les noms sont réduits à leur première lettre. */
  initiales: boolean;
  /** Numéro de la fiche. */
  membre: string;
  categorie: string;
  /** Place de la catégorie dans la fiche. */
  rang: number;
  objet: Nature;
  caisse: Versement["caisse"];
  taux: number;
  /** Part du premier versement ; le surplus d'une adhésion va aux cotisations. */
  cents: number;
  surplusCents: number;
  mois: PartDeMois[];
  resteCents: number;
  moisCourant: Mois;
  par: string;
  fondation: Coordonnees;
}

export interface DetailDeDon extends Pick<Don, "compte" | "taux" | "cents" | "description"> {
  /** Vide pour un donateur anonyme. */
  donateur: string;
  projet: string;
  bien: string;
  etat: string;
  par: string;
  fondation: Coordonnees;
}

const coordonnees = ({ lieu, adresse, telephone }: Association): Coordonnees => ({ lieu, adresse, telephone });

export function detailDeVersement(m: Membre, categorie: string, versements: Versement[], r: Pick<DonneesRecu, "parts" | "resteCents">, a: Association, jour: string): DetailDeVersement {
  const initiales = estProtege(m, jour);
  const lettres = (t: string) => (initiales ? t.slice(0, 1) : t);
  const moisCourant = moisDe(jour);
  const [v, surplus] = versements as [Versement, Versement?];
  return {
    initiales, nom: lettres(m.nom), postnom: lettres(m.postnom), prenom: lettres(m.prenom), sexe: initiales ? "" : m.sexe, type: m.type,
    membre: m.numero, annee: m.annee, categorie, rang: Math.max(0, m.categories.findLastIndex((c) => c.depuis <= moisCourant)),
    objet: v.type, caisse: v.caisse, taux: v.taux, cents: v.cents, surplusCents: surplus?.cents ?? 0,
    mois: r.parts, resteCents: r.resteCents, moisCourant, par: v.encaisseParNom, fondation: coordonnees(a),
  };
}

export const detailDeDon = (d: Don, bien: Bien | null, projet: string, a: Association): DetailDeDon => ({
  donateur: d.donateurNom, compte: d.compte, taux: d.taux, cents: d.cents, description: d.description, projet,
  bien: bien?.numero ?? "", etat: bien?.etat ?? "", par: d.parNom, fondation: coordonnees(a),
});

export interface BlocPublic {
  titre: string;
  lignes: [string, string][];
}

const MODES: Record<Versement["caisse"], string> = { caisse: "Espèces à la caisse", banque: "Banque", mobile: "Monnaie mobile" };
const si = (condition: unknown, ...l: [string, string][]): [string, string][] => (condition ? l : []);
const change = (x: { taux: number; cents: number }): [string, string][] => [["Taux du jour", `1 USD = ${formatCdf(x.taux)}`], ["Équivalent", formatUsd(x.cents)]];
const blocFondation = (f: Coordonnees): BlocPublic => ({ titre: "Fondation Georges Okanda", lignes: [...si(f.adresse, ["Adresse", f.adresse]), ...si(f.telephone, ["Téléphone", f.telephone])] });

/** La répartition par mois ne s'affiche que si elle correspond à la somme versée, que les règles ont vérifiée. */
const repartitionExacte = (d: DetailDeVersement): boolean =>
  d.mois.every((p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p.mois) && p.verseCents >= 0 && p.resteCents >= 0)
  && d.mois.reduce((t, p) => t + p.verseCents, 0) === (d.objet === "cotisation" ? d.cents : d.surplusCents);

function blocsDuVersement(r: RecuPublic, d: DetailDeVersement): BlocPublic[] {
  const adhesion = d.objet === "adhesion";
  const parts = repartitionExacte(d) ? d.mois : [];
  const objet = adhesion || parts.length ? libelleDuMotif({ surplusCents: d.surplusCents, parts }, adhesion, d.categorie) : "Cotisation";
  const nom = d.initiales ? [d.nom, d.postnom, d.prenom].filter((x) => x.trim()).map((x) => `${x.toUpperCase()}.`).join(" ") : civilite(d) + nomComplet(d);
  return [
    { titre: "Membre", lignes: [["Reçu de", nom], ["Numéro de membre", numeroDeFiche({ numero: d.membre, annee: d.annee })], ["Catégorie", d.categorie]] },
    { titre: "Paiement", lignes: [
      ["Numéro du reçu", r.numero], ["Date", formatDate(r.date)], ["Objet", objet], ["Somme", formatMontant(r.montant, r.devise)], ["Mode de paiement", MODES[d.caisse]],
      ...change({ taux: d.taux, cents: d.cents + d.surplusCents }),
      ...si(d.surplusCents, ["Adhésion", formatUsd(d.cents)], ["Cotisations", formatUsd(d.surplusCents)]),
    ] },
    { titre: parts.length ? "Mois payés" : "Situation", lignes: [...parts.map((p): [string, string] => [nomLong(p.mois), detailDuMois(p)]), [libelleDuReste(adhesion, d.moisCourant), formatUsd(d.resteCents)]] },
    { titre: "Enregistrement", lignes: [["Fait à", `${d.fondation.lieu}, le ${formatDate(r.date)}`], ["Encaissé par", d.par]] },
    blocFondation(d.fondation),
  ];
}

function blocsDuDon(r: RecuPublic, d: DetailDeDon): BlocPublic[] {
  const argent = r.don === "argent";
  return [
    { titre: "Donateur", lignes: [["Reçu de", nomDuDonateur({ donateurNom: d.donateur })]] },
    { titre: "Don", lignes: [
      ["Numéro du reçu", numeroDeDon(r)], ["Date", formatDate(r.date)], ["Objet", argent ? "Don en argent" : "Don en nature"],
      ...si(!argent, ["Désignation", d.description]), ...si(d.etat, ["État", d.etat]),
      [argent ? "Somme" : "Valeur estimée", formatMontant(r.montant, r.devise)],
      ...si(d.compte, ["Mode de paiement", d.compte ? nomDuCompte(d.compte) : ""]),
      ...(argent || r.devise === "CDF" ? change(d) : []),
      ...si(d.bien, ["Numéro à l'inventaire", numeroDeBien({ numero: d.bien })]),
      ["Affectation", d.projet ? `Projet « ${d.projet} »` : "Non réservé"],
    ] },
    { titre: "Enregistrement", lignes: [["Fait à", d.fondation.lieu], ["Enregistré par", d.par]] },
    blocFondation(d.fondation),
  ];
}

/** Contenu de la page détaillée, ou null pour la page courte : ancien reçu, ou reçu annulé. */
export function blocsPublics(r: RecuPublic): BlocPublic[] | null {
  if (!r.detail || r.annule) return null;
  const blocs = r.don ? blocsDuDon(r, r.detail as DetailDeDon) : blocsDuVersement(r, r.detail as DetailDeVersement);
  return blocs.filter((b) => b.lignes.length);
}

/** Lien d'un code QR : /c/CODE pour une carte, /r/CODE pour un reçu. Un code mal formé est rendu vide. */
export function codeDuLien(chemin: string): { type: "carte" | "recu"; code: string } | null {
  const m = /^\/([cr])\/([^/]*)\/?$/.exec(chemin);
  return m && { type: m[1] === "c" ? "carte" : "recu", code: /^[0-9a-f]{32}$/.test(m[2]!) ? m[2]! : "" };
}
