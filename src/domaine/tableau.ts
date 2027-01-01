import type { CompteDeTresorerie } from "./comptes";
import type { EtatDepense } from "./depenses";
import { soldes, totaux, type LigneDuLivre } from "./livre";
import type { Statut } from "./membre";
import { ajouterMois, moisDe, suiteDeMois } from "./mois";
import { resteDuMois } from "./repartition";
import type { LigneDeCotisation } from "./retards";
import type { Souche } from "./souches";
import type { Mois } from "./types";
import type { Versement } from "./versement";

const dateDAdhesion = (l: LigneDeCotisation) => l.m.dateAdhesion ?? l.e.adhesion.dateSolde;
const somme = <T,>(liste: T[], f: (x: T) => number) => liste.reduce((t, x) => t + f(x), 0);
const repartir = (noms: string[]) => [...Map.groupBy(noms, (n) => n)].map(([nom, x]) => ({ nom, n: x.length })).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr"));

const estExempte = (l: LigneDeCotisation, mois: Mois) => (l.m.exemptions ?? []).some((x) => x.de <= mois && (!x.a || x.a >= mois));

/** Catégories et situations des membres actifs. Une personne peut avoir plusieurs situations. */
export function tableauDesMembres(lignes: LigneDeCotisation[], jour: string) {
  const actifs = lignes.filter((l) => l.m.statut === "actif");
  const compter = (s: Statut) => lignes.filter((l) => l.m.statut === s).length;
  const adhesions = (debut: string) => lignes.filter((l) => dateDAdhesion(l)?.startsWith(debut)).length;
  return {
    actifs: actifs.length,
    parStatut: { actif: compter("actif"), suspendu: compter("suspendu"), sorti: compter("sorti") },
    /** Parmi les actifs, ceux qui ne cotisent pas ce mois-ci. */
    exemptes: actifs.filter((l) => estExempte(l, moisDe(jour))).length,
    parCategorie: repartir(actifs.map((l) => l.categorie)),
    parSituation: repartir(actifs.flatMap((l) => l.m.situations)),
    adhesionsDuMois: adhesions(jour.slice(0, 7)),
    adhesionsDeLAnnee: adhesions(jour.slice(0, 4)),
  };
}

/** L'attendu est le dû des mois écoulés, mois courant compris. L'encaissé suit la date du versement, quel que soit le mois payé. */
export function tableauDesCotisations(lignes: LigneDeCotisation[], versements: Versement[], annules: Set<string>, jour: string) {
  const mois = moisDe(jour);
  const annee = jour.slice(0, 4);
  const dus = lignes.flatMap((l) => l.e.mois).filter((m) => m.mois <= mois);
  const verses = versements.filter((v) => v.type === "cotisation" && !annules.has(v.recuId));
  const periode = (debut: string) => ({
    attenduCents: somme(dus.filter((m) => m.mois.startsWith(debut)), (m) => m.duCents),
    encaisseCents: somme(verses.filter((v) => v.date.startsWith(debut)), (v) => v.cents),
  });
  const compter = (cle: LigneDeCotisation["statut"]["cle"]) => lignes.filter((l) => l.e.adhesion.soldee && l.statut.cle === cle).length;
  return {
    mois: periode(mois),
    annee: periode(annee),
    arrieresCents: somme(dus.filter((m) => m.mois < `${annee}-01`), resteDuMois),
    resteAnneeCents: somme(dus.filter((m) => m.mois.startsWith(annee)), resteDuMois),
    aJour: compter("jour"),
    partiels: compter("partiel"),
    enRetard: compter("retard"),
  };
}

/** Le jour et le mois suivent la date réelle ; l'année suit l'exercice, qui reçoit aussi les opérations arrivées après une clôture. */
export function tableauDeLArgent(livre: LigneDuLivre[], comptes: CompteDeTresorerie[], jour: string) {
  const annee = livre.filter((l) => l.annee === Number(jour.slice(0, 4)));
  return {
    jour: totaux(livre.filter((l) => l.date === jour)),
    mois: totaux(livre.filter((l) => l.date.startsWith(jour.slice(0, 7)))),
    annee: totaux(annee),
    soldes: soldes(livre, comptes),
    /** Seul chiffre de la paie que voit le conseil d'administration. */
    remunerationsDuMoisCents: totaux(livre.filter((l) => l.rubrique === "remuneration" && l.date.startsWith(jour.slice(0, 7)))).depenses.cents,
    remunerationsCents: totaux(annee.filter((l) => l.rubrique === "remuneration")).depenses.cents,
  };
}

export function aControler(d: {
  souches: Pick<Souche, "etat">[];
  cartes: { code: string; active: boolean }[];
  cartesValidees: { code: string }[];
  depenses: EtatDepense[];
}) {
  const validees = new Set(d.cartesValidees.map((c) => c.code));
  const souches = (e: Souche["etat"]) => d.souches.filter((s) => s.etat === e).length;
  const depenses = (...etats: EtatDepense[]) => d.depenses.filter((e) => etats.includes(e)).length;
  return {
    souchesAVerifier: souches("a_verifier"),
    souchesManquantes: souches("souche_manquante"),
    ecarts: souches("ecart"),
    cartesAValider: d.cartes.filter((c) => c.active && !validees.has(c.code)).length,
    depensesAApprouver: depenses("a_approuver", "au_president"),
    depensesARegulariser: depenses("a_regulariser"),
  };
}

export interface PointDEvolution {
  mois: Mois;
  adhesions: number;
  /** Total des inscrits à la fin du mois. Les départs n'en sont pas retirés : leur date n'est pas sur la fiche. */
  inscrits: number;
  recettesCents: number;
  depensesCents: number;
}

/** Les douze mois qui finissent par `dernier`. */
export function evolution(d: { lignes: LigneDeCotisation[]; livre: LigneDuLivre[] }, dernier: Mois): PointDEvolution[] {
  const adhesions = d.lignes.flatMap((l) => dateDAdhesion(l)?.slice(0, 7) ?? []);
  const argent = Map.groupBy(d.livre, (l) => moisDe(l.date));
  return suiteDeMois(ajouterMois(dernier, -11), dernier).map((mois) => {
    const t = totaux(argent.get(mois) ?? []);
    return { mois, adhesions: adhesions.filter((m) => m === mois).length, inscrits: adhesions.filter((m) => m <= mois).length, recettesCents: t.recettes.cents, depensesCents: t.depenses.cents };
  });
}
