import { COLLECTIONS_SAUVEGARDEES } from "./administration";
import { numeroDAgent } from "./agents";
import { deviseDuCompte, nomDuCompte, type CompteId } from "./comptes";
import { nomDuDonateur, numeroDeDon, type Don } from "./dons";
import { numeroDeBien, type Bien } from "./inventaire";
import { nomComplet, numeroDeFiche, type Membre } from "./membre";
import { formatDate } from "./mois";
import { formatMontant } from "./montants";
import { numeroDeBeneficiaire } from "./social";

/** Document lié : par son chemin, par un champ qui porte l'identifiant, ou par un autre genre à parcourir. */
export type Lien = { chemin: string } | { dans: string; champ: string; vaut: string | number } | { genre: string; id: string };
type Donnees = Record<string, unknown>;

const memes = (id: string, ...collections: string[]): Lien[] => collections.map((c) => ({ chemin: `${c}/${id}` }));
const lies = (champ: string, vaut: string, ...collections: string[]): Lien[] => collections.map((dans) => ({ dans, champ, vaut }));
const controles = (id: string) => lies("objet", id, "controles");

/** Ce qui disparaît avec chaque document. Les numéros restent pris : un numéro supprimé ne ressert pas. */
const LIENS: Record<string, (id: string, d: Donnees) => Lien[]> = {
  membres: (id) => [...memes(id, "photos"), ...lies("membreId", id, "versements", "cartes_membres")],
  cartes_membres: (id) => memes(id, "cartes", "validations_cartes", "impressions_cartes"),
  versements: (id, d) => [...(d.codePublic ? memes(d.codePublic as string, "recus_publics") : []), { genre: "recus", id: (d.recuId as string) ?? id }],
  recus: (id) => [...lies("recuId", id, "versements", "ecritures"), ...memes(id, "carnets", "justificatifs", "annulations", "approbations", "refus_annulations", "verifications", "ecarts")],
  depenses: (id) => [...lies("depenseId", id, "pieces"), ...memes(id, "avis_depenses", "decisions_depenses", "ecritures", "demandes_finances", "decisions_finances", "achats", "biens"), ...controles(id)],
  comptes_speciaux: (id, d) => [...memes(id, "decisions_comptes"), ...memes(d.cle as string, "noms_comptes"), ...lies("vers", id, "virements", "mouvements"), ...lies("de", id, "virements", "mouvements"), ...lies("compte", id, "ecritures", "comptages")],
  virements: (id) => memes(id, "pieces_virements", "decisions_virements", "mouvements"),
  ecritures: (id) => [...memes(id, "pieces_recettes", "demandes_finances", "decisions_finances"), ...controles(id)],
  mouvements: (id) => [...memes(id, "virements", "demandes_finances", "decisions_finances"), ...controles(id)],
  comptages: (id) => [...memes(id, "copies_comptages"), ...controles(id)],
  agents: (id) => [...memes(id, "remunerations", "photos_agents", "contrats"), ...lies("agentId", id, "conges", "avances", "cartes_service", "agents_comptes")],
  avances: (id) => memes(id, "depenses"),
  cartes_service: (id) => [...memes(id, "services_publics", "validations_service"), ...lies("code", id, "impressions_service")],
  paies: (id) => [...memes(id, "avis_paies", "approbations_paies", "refus_paies"), ...memes(`paie_${id}_usd`, "ecritures"), ...memes(`paie_${id}_cdf`, "ecritures"), ...controles(id)],
  projets: (id) => lies("projetId", id, "activites", "indicateurs", "mesures", "rapports", "demandes_financement"),
  activites: (id) => memes(id, "validations_activites"),
  accompagnements: (id) => memes(id, "validations_sociales"),
  formations: (id) => memes(id, "validations_sociales"),
  rapports: (id) => [...memes(id, "receptions_rapports", "depenses_rapports"), ...controles(id)],
  demandes_financement: (id) => [...memes(id, "avis_financements", "decisions_financements"), ...controles(id)],
  beneficiaires: (id) => lies("beneficiaireId", id, "suivis", "aides"),
  aides: (id) => memes(id, "pieces_aides", "decharges", "depenses"),
  proces_verbaux: (id) => [...memes(id, "copies_conseil"), ...lies("pv", id, "actes")],
  actes: (id) => memes(id, "validations_actes"),
  courriers: (id) => memes(id, "copies_courriers"),
  donateurs: (id) => lies("donateurId", id, "dons"),
  dons: (id, d) => [...memes(id, "pieces_dons", "ecritures", "biens", "demandes_finances", "decisions_finances"), ...(d.codePublic ? memes(d.codePublic as string, "recus_publics") : [])],
  biens: (id) => lies("bienId", id, "sorties", "pointages"),
  sorties: (id) => memes(id, "avis_sorties", "decisions_sorties"),
  inventaires: (id) => [{ dans: "pointages", champ: "annee", vaut: Number(id) }],
  archives: (id) => memes(id, "copies_archives"),
};
export const liensDe = (collection: string, id: string, d: Donnees): Lien[] => LIENS[collection]?.(id, d) ?? [];

/** Ce que le super administrateur peut choisir de supprimer. `par` : champ qui identifie l'ensemble, à défaut du document. */
export interface Genre {
  nom: string;
  collection: string;
  par?: string;
  titre: (d: Donnees & { id: string }) => string;
}
const t = (x: unknown) => String(x ?? "");
const somme = (d: Donnees) => formatMontant(d.montant as number, d.devise as "USD" | "CDF");
const jour = (x: unknown) => (x ? formatDate(t(x)) : "");

export const GENRES: Genre[] = [
  { nom: "Fiche de membre, avec ses reçus et ses cartes", collection: "membres", titre: (d) => `${numeroDeFiche(d as unknown as Membre)} · ${nomComplet(d as unknown as Membre)}` },
  { nom: "Reçu", collection: "versements", par: "recuId", titre: (d) => `${t(d.numero)} · ${jour(d.date)} · ${somme(d)}` },
  { nom: "Dépense, avec son paiement", collection: "depenses", titre: (d) => `${t(d.numero)} · ${t(d.libelle)} · ${somme(d)}` },
  { nom: "Autre écriture", collection: "ecritures", titre: (d) => `${jour(d.date)} · ${t(d.libelle)} · ${somme(d)}` },
  { nom: "Change ou virement", collection: "mouvements", titre: (d) => `${jour(d.date)} · ${t(d.libelle) || t(d.type)}` },
  { nom: "Compte spécial, avec ses écritures et ses virements", collection: "comptes_speciaux", titre: (d) => t(d.nom) },
  { nom: "Virement vers ou depuis un compte spécial", collection: "virements", titre: (d) => `${formatMontant(d.montant as number, deviseDuCompte(d.de as CompteId))} · ${nomDuCompte(d.de as CompteId)}` },
  { nom: "Rapprochement", collection: "comptages", titre: (d) => `${jour(d.date)} · ${nomDuCompte(d.compte as CompteId)}` },
  { nom: "Agent, avec ses avances et ses cartes", collection: "agents", titre: (d) => `${numeroDAgent(t(d.matricule))} · ${t(d.nom)} ${t(d.postnom)} ${t(d.prenom)}` },
  { nom: "Liste de paie", collection: "paies", titre: (d) => `${t(d.mois)}, liste ${t(d.rang)}` },
  { nom: "Projet", collection: "projets", titre: (d) => t(d.nom) },
  { nom: "Bénéficiaire, avec ses aides", collection: "beneficiaires", titre: (d) => `${numeroDeBeneficiaire({ numero: t(d.numero) })} · ${t(d.nom)}` },
  { nom: "Association féminine", collection: "associations_feminines", titre: (d) => t(d.nom) },
  { nom: "Accompagnement", collection: "accompagnements", titre: (d) => `${jour(d.date)} · ${t(d.participantes)} participantes` },
  { nom: "Formation ou sensibilisation", collection: "formations", titre: (d) => `${jour(d.date)} · ${t(d.theme)}` },
  { nom: "Procès-verbal, avec ses actes", collection: "proces_verbaux", titre: (d) => `${d.id} · ${jour(d.date)}` },
  { nom: "Acte ou décision", collection: "actes", titre: (d) => `${t(d.numero)} · ${t(d.titre)}` },
  { nom: "Courrier", collection: "courriers", titre: (d) => `${d.id} · ${t(d.objet)}` },
  { nom: "Document d'archives", collection: "archives", titre: (d) => `${d.id} · ${t(d.titre)}` },
  { nom: "Donateur, avec ses dons", collection: "donateurs", titre: (d) => t(d.nom) },
  { nom: "Don, avec sa recette ou son bien", collection: "dons", titre: (d) => `${numeroDeDon(d as unknown as Don)} · ${nomDuDonateur(d as unknown as Don)}` },
  { nom: "Bien de l'inventaire, avec ses sorties", collection: "biens", titre: (d) => `${numeroDeBien(d as unknown as Bien)} · ${t(d.designation)}` },
  { nom: "Inventaire annuel", collection: "inventaires", titre: (d) => d.id },
  { nom: "Envoi de messages", collection: "envois", titre: (d) => t(d.modele) },
  { nom: "Sujet du forum", collection: "sujets", titre: (d) => t(d.titre) },
];
/** Une écriture née d'un reçu, d'une dépense ou d'une paie se supprime avec eux. */
export const supprimableSeule = (g: Genre, d: Donnees & { id: string }): boolean => g.collection !== "ecritures" || !(d.recuId || d.depenseId || d.versementId || d.donId || d.id.startsWith("paie_"));

const GARDEES = ["parametres", "categories", "rubriques", "utilisateurs", "annuaire", "appareils", "journal", "assistances"];
/** Collections vidées par la remise à zéro. Les dossiers sensibles et les numéros suivent à part. */
export const VIDEES: string[] = [...COLLECTIONS_SAUVEGARDEES.filter((c) => !GARDEES.includes(c)), "recus_publics", "cartes", "services_publics"];

/** Documents qu'une suppression peut effacer d'un coup une fois la fondation en service. Le même plafond est dans les règles. */
export const PLAFOND_EN_SERVICE = 50;

export const CONFIRMATION_REMISE = "TOUT EFFACER";
export const controlerRemise = (motif: string, phrase: string): string[] => [
  ...(motif.trim() ? [] : ["Écrivez le motif."]),
  ...(phrase.trim() === CONFIRMATION_REMISE ? [] : [`Tapez ${CONFIRMATION_REMISE} pour confirmer.`]),
];

export const parPaquets = <T,>(liste: T[], taille: number): T[][] => Array.from({ length: Math.ceil(liste.length / taille) }, (_, i) => liste.slice(i * taille, (i + 1) * taille));
