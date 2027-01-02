import type { Agent } from "./agents";
import { numeroDAgent } from "./agents";
import type { Recu } from "./annulations";
import type { EtatDeCarte } from "./carte";
import type { DecisionDuCircuit } from "./circuit";
import { nomDuDonateur, numeroDeDon, texteDuDon, type Don, type Donateur } from "./dons";
import { numeroDeBien, situationDuBien, type Bien, type Sortie } from "./inventaire";
import { nomComplet, numeroDeFiche, STATUTS, type Membre } from "./membre";
import { formatDate } from "./mois";
import { ETATS_PROJET, type Projet } from "./projets";
import { simplifier, telephoneContient } from "./recherche";
import { peutChercherBeneficiaires, peutVoirAgents, peutVoirCartes, peutVoirDons, peutVoirInventaire, peutVoirMembres, peutVoirProjets, type Utilisateur } from "./roles";
import { numeroDeBeneficiaire, type Beneficiaire } from "./social";

export type Genre = "membres" | "cartes" | "recus" | "dons" | "donateurs" | "agents" | "biens" | "projets" | "beneficiaires";

/** Listes que l'application n'écoute pas en permanence : elles se lisent à la validation de la recherche. */
export interface Listes {
  dons: Don[];
  donateurs: Donateur[];
  agents: Agent[];
  biens: Bien[];
  sorties: Sortie[];
  decisions_sorties: DecisionDuCircuit[];
  decisions_finances: { id: string; approuve: boolean }[];
  projets: Projet[];
  beneficiaires: Beneficiaire[];
}

/** Dans l'ordre d'affichage. Une recherche n'ouvre aucun droit : chaque groupe suit celui de son écran. */
const GENRES: { genre: Genre; nom: string; ouvert: (u: Utilisateur) => boolean; listes: (keyof Listes)[]; prefixe?: string }[] = [
  { genre: "membres", nom: "Membres", ouvert: peutVoirMembres, listes: [] },
  { genre: "cartes", nom: "Cartes", ouvert: peutVoirCartes, listes: [] },
  { genre: "recus", nom: "Reçus de cotisation et d'adhésion", ouvert: peutVoirMembres, listes: [] },
  { genre: "dons", nom: "Reçus de don", ouvert: peutVoirDons, listes: ["dons", "decisions_finances"], prefixe: "don-" },
  { genre: "donateurs", nom: "Donateurs", ouvert: peutVoirDons, listes: ["donateurs", "dons", "decisions_finances"] },
  { genre: "agents", nom: "Agents", ouvert: peutVoirAgents, listes: ["agents"], prefixe: "ag-" },
  { genre: "biens", nom: "Biens de l'inventaire", ouvert: peutVoirInventaire, listes: ["biens", "sorties", "decisions_sorties", "decisions_finances"], prefixe: "inv-" },
  { genre: "projets", nom: "Projets", ouvert: peutVoirProjets, listes: ["projets"] },
  { genre: "beneficiaires", nom: "Bénéficiaires", ouvert: peutChercherBeneficiaires, listes: ["beneficiaires"], prefixe: "ben-" },
];

const ouverts = (u: Utilisateur) => GENRES.filter((g) => g.ouvert(u));
export const genresPour = (u: Utilisateur): Genre[] => ouverts(u).map((g) => g.genre);

export const MINIMUM = 2;
export const tropCourt = (texte: string): boolean => texte.replace(/\s/g, "").length < MINIMUM;

/** Un numéro DON-, INV-, AG- ou BEN- ne concerne qu'un registre, et un numéro de téléphone entier que les membres : les autres listes ne sont pas lues. */
function aChercher(u: Utilisateur, texte: string) {
  const t = simplifier(texte.trim());
  const vise = GENRES.find((g) => g.prefixe && t.startsWith(g.prefixe));
  const telephone = /^[\d\s+().-]+$/.test(t) && t.replace(/\D/g, "").length >= 9;
  return ouverts(u).filter((g) => (vise ? g === vise : !telephone || !g.listes.length));
}

/** Listes à lire pour cette recherche, chacune une fois. */
export const listesPour = (u: Utilisateur, texte: string): (keyof Listes)[] => (tropCourt(texte) ? [] : [...new Set(aChercher(u, texte).flatMap((g) => g.listes))]);

export interface Resultat {
  id: string;
  titre: string;
  detail: string;
  a: string;
}
export interface Groupe {
  genre: Genre;
  nom: string;
  resultats: Resultat[];
}

/** Ce que l'appareil suit déjà : chercher dedans ne coûte aucune lecture. */
export interface DejaSuivi {
  membres: Membre[];
  recus: Recu[];
  categorieDe: (m: Membre) => { nom: string } | undefined;
  carteDe: (m: Membre) => { code: string; etat: EtatDeCarte } | undefined;
}

const ETATS_DE_CARTE: Record<EtatDeCarte, string> = { avalider: "à valider", aimprimer: "validée, à imprimer", imprimee: "imprimée" };
/** Chiffres à partir desquels un nombre se cherche aussi dans les téléphones. */
const CHIFFRES_DU_TELEPHONE = 4;
const joindre = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Résultats par groupe, sans les groupes vides. Une liste pas encore arrivée ne donne rien. */
export function chercher(u: Utilisateur, texte: string, d: DejaSuivi, l: Partial<Listes>): Groupe[] {
  if (tropCourt(texte)) return [];
  const mots = simplifier(texte).split(/\s+/).filter(Boolean);
  const va = (...textes: string[]) => { const t = simplifier(textes.join(" ")); return mots.every((m) => t.includes(m)); };
  const parNom = <T>(liste: T[], nom: (x: T) => string) => [...liste].sort((a, b) => nom(a).localeCompare(nom(b), "fr"));
  const annules = new Set((l.decisions_finances ?? []).filter((x) => x.approuve).map((x) => x.id));
  const membres = parNom(d.membres, nomComplet);

  const trouver: Record<Genre, () => Resultat[]> = {
    membres: () => membres.flatMap((m) => {
      const direct = va(nomComplet(m), numeroDeFiche(m));
      if (!direct && !telephoneContient(m.telephone, texte, CHIFFRES_DU_TELEPHONE)) return [];
      return [{ id: m.id, titre: nomComplet(m), detail: joindre(`N° ${numeroDeFiche(m)}`, d.categorieDe(m)?.nom, STATUTS[m.statut].toLowerCase(), !direct && `tél. ${m.telephone}`), a: `/fiche?membre=${m.id}` }];
    }),
    // L'écran des cartes ne montre que les membres actifs.
    cartes: () => membres.flatMap((m) => {
      const c = m.statut === "actif" && va(nomComplet(m), numeroDeFiche(m)) ? d.carteDe(m) : undefined;
      return c ? [{ id: c.code, titre: `Carte de membre ${numeroDeFiche(m)}`, detail: joindre(nomComplet(m), ETATS_DE_CARTE[c.etat]), a: `/cartes?membre=${m.id}` }] : [];
    }),
    recus: () => {
      const noms = new Map(d.membres.map((m) => [m.id, nomComplet(m)]));
      return d.recus.filter((r) => va(noms.get(r.v.membreId) ?? "", r.v.numero, r.carnet ?? "")).map((r) => ({
        id: r.recuId, titre: `Reçu ${r.v.numero}`, a: `/versements?q=${encodeURIComponent(r.v.numero)}`,
        detail: joindre(noms.get(r.v.membreId), r.somme, formatDate(r.v.date), r.carnet !== null && `carnet ${r.carnet}`, r.etat === "annule" && "annulé", r.etat === "demande" && "annulation demandée"),
      }));
    },
    dons: () => (l.dons ?? []).filter((x) => va(nomDuDonateur(x), numeroDeDon(x), x.description)).sort((a, b) => b.creeLe - a.creeLe).map((x) => ({
      id: x.id, titre: `Reçu ${numeroDeDon(x)}`, detail: joindre(nomDuDonateur(x), texteDuDon(x), formatDate(x.date), annules.has(x.id) && "annulé"), a: `/dons/recu?don=${x.id}`,
    })),
    donateurs: () => parNom(l.donateurs ?? [], (x) => x.nom).filter((x) => va(x.nom, x.contact)).map((x) => {
      const n = (l.dons ?? []).filter((y) => y.donateurId === x.id && !annules.has(y.id)).length;
      return { id: x.id, titre: x.nom, detail: joindre(`${n} don${n > 1 ? "s" : ""}`, x.contact && `contact : ${x.contact}`), a: `/dons/donateur?donateur=${x.id}` };
    }),
    agents: () => parNom(l.agents ?? [], nomComplet).filter((x) => va(nomComplet(x), numeroDAgent(x.matricule))).map((x) => ({ id: x.id, titre: nomComplet(x), detail: joindre(numeroDAgent(x.matricule), x.fonction, x.service), a: `/agents/fiche?agent=${x.id}` })),
    biens: () => parNom(l.biens ?? [], (x) => x.designation).filter((x) => va(x.designation, numeroDeBien(x))).map((x) => {
      const { etat } = situationDuBien(x, { sorties: l.sorties ?? [], avis: [], decisions: l.decisions_sorties ?? [], annules });
      const situation = { service: "En service", demandee: "Sortie demandée", sorti: "Sorti de l'inventaire", annule: "Annulé" }[etat];
      return { id: x.id, titre: `${numeroDeBien(x)} · ${x.designation}`, detail: joindre(situation, (etat === "service" || etat === "demandee") && x.emplacement), a: `/inventaire/bien?bien=${x.id}` };
    }),
    projets: () => parNom(l.projets ?? [], (x) => x.nom).filter((x) => va(x.nom)).map((x) => ({ id: x.id, titre: x.nom, detail: ETATS_PROJET[x.etat], a: `/projets/fiche?projet=${x.id}` })),
    beneficiaires: () => parNom(l.beneficiaires ?? [], (x) => x.nom).filter((x) => va(x.nom, numeroDeBeneficiaire(x))).map((x) => ({ id: x.id, titre: x.nom, detail: joindre(numeroDeBeneficiaire(x), x.situation), a: `/beneficiaires/fiche?beneficiaire=${x.id}` })),
  };
  return aChercher(u, texte).map(({ genre, nom }) => ({ genre, nom, resultats: trouver[genre]() })).filter((g) => g.resultats.length > 0);
}
