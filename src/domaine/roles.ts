export type Role = "superadmin" | "ca_ecriture" | "ca_lecture" | "secretaire" | "comptable" | "directeur" | "secretaire_general";

export interface Utilisateur {
  uid: string;
  nom: string;
  email: string;
  role: Role;
  actif: boolean;
  /** Dernier jour (inclus) où la personne remplace le comptable. */
  remplacantJusquau: string | null;
}

export const LIBELLES: Record<Role, string> = {
  superadmin: "Super admin",
  ca_ecriture: "Conseil d'administration, modification",
  ca_lecture: "Conseil d'administration, lecture",
  secretaire: "Secrétaire",
  comptable: "Comptable",
  directeur: "Directeur exécutif",
  secretaire_general: "Secrétaire général",
};

const parmi = (u: Utilisateur, ...roles: Role[]) => u.actif && roles.includes(u.role);

export const peutEncaisser = (u: Utilisateur, date: string): boolean =>
  parmi(u, "superadmin", "ca_ecriture", "comptable") || (u.actif && u.remplacantJusquau !== null && date <= u.remplacantJusquau);

export const peutEditerFiches = (u: Utilisateur): boolean => parmi(u, "superadmin", "ca_ecriture", "secretaire");

/** Date et montant de l'adhésion, une fois la fiche créée. */
export const peutModifierAdhesion = (u: Utilisateur): boolean => parmi(u, "superadmin", "ca_ecriture");

/**
 * Le super admin a tous les droits. Ses actes qui portent un nom, et ses décisions, se font au nom d'une personne
 * qui en a elle-même le droit (voir donnees/assistance.ts) ; lui peut avoir fait la saisie d'origine.
 */
const assiste = (u: Utilisateur) => parmi(u, "superadmin");

/** L'exemption de cotisation se décide par le Directeur exécutif. */
export const peutExempter = (u: Utilisateur): boolean => assiste(u) || parmi(u, "directeur");

/** Le secrétaire général agit en l'absence du Directeur exécutif. */
const dirige = (u: Utilisateur) => parmi(u, "directeur", "secretaire_general");

/** Lit toutes les souches ; les autres personnes ne voient que les leurs. */
export const voitToutesLesSouches = (u: Utilisateur): boolean =>
  parmi(u, "superadmin", "ca_ecriture", "ca_lecture", "comptable", "directeur", "secretaire_general");

/** Un remplaçant garde l'accès à ses souches après son dernier jour, pour ajouter une photo manquante. */
export const peutVoirSouches = (u: Utilisateur): boolean => voitToutesLesSouches(u) || (u.actif && u.remplacantJusquau !== null);

/** `auteurs` : qui a fait la saisie, et la personne au nom de qui elle a été faite. */
const decide = (u: Utilisateur, permis: boolean, auteurs: (string | undefined)[]) => assiste(u) || (permis && !auteurs.includes(u.uid));

export const peutVerifier = (u: Utilisateur, ...auteurs: (string | undefined)[]): boolean => decide(u, dirige(u), auteurs);

/** La photo vient de la personne qui a encaissé, ou du super admin. */
export const peutPhotographier = (u: Utilisateur, encaissePar: string): boolean => assiste(u) || (u.actif && u.uid === encaissePar);

/** Un remplaçant ne demande que pour ses propres encaissements. */
export const peutDemanderAnnulation = (u: Utilisateur, encaissePar: string): boolean =>
  parmi(u, "superadmin", "ca_ecriture", "comptable") || (u.actif && u.remplacantJusquau !== null && u.uid === encaissePar);

export const peutApprouverAnnulation = (u: Utilisateur, ...auteurs: (string | undefined)[]): boolean => decide(u, dirige(u), auteurs);

export const peutValiderCarte = (u: Utilisateur): boolean => assiste(u) || dirige(u);

export const peutVoirCartes = (u: Utilisateur): boolean => peutValiderCarte(u);

/** Chacun enregistre sa propre signature, depuis son compte. Le super admin ne signe jamais. */
export const peutSigner = (u: Utilisateur): boolean => dirige(u);
export const peutReglerSceau = (u: Utilisateur): boolean => parmi(u, "superadmin", "directeur");

export const ouvreSignature = (u: Utilisateur): boolean => peutSigner(u) || peutReglerSceau(u);

/** La signature sort pour la personne au nom de qui la carte est validée, et pour le super admin. */
export const peutImprimerSignee = (u: Utilisateur, validation: { par?: string; pour?: string } | undefined): boolean =>
  !!validation && (parmi(u, "superadmin") || (dirige(u) && u.uid === (validation.pour ?? validation.par)));

/** Le super admin règle les paramètres ; le conseil d'administration en modification les lit. */
export const peutRegler = (u: Utilisateur): boolean => parmi(u, "superadmin");
export const peutVoirParametres = (u: Utilisateur): boolean => parmi(u, "superadmin", "ca_ecriture");

export const peutPreparerCarte = (u: Utilisateur, date: string): boolean =>
  peutEncaisser(u, date) || peutEditerFiches(u) || peutValiderCarte(u);

// --- Deuxième lot : finances, agents, tableau de bord

export const peutVoirFinances = (u: Utilisateur): boolean =>
  parmi(u, "superadmin", "ca_ecriture", "ca_lecture", "comptable", "directeur", "secretaire_general");

/** Recettes, dépenses, change et budget. Un remplaçant n'enregistre que des cotisations. */
export const peutSaisirFinances = (u: Utilisateur): boolean => parmi(u, "superadmin", "ca_ecriture", "comptable");

const approuve = (u: Utilisateur) => parmi(u, "comptable", "directeur", "secretaire_general");

export const peutApprouverDepense = (u: Utilisateur, ...auteurs: (string | undefined)[]): boolean => decide(u, approuve(u), auteurs);

export const peutCloturer = (u: Utilisateur): boolean => parmi(u, "superadmin");

export const peutVerifierEtats = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable");

/** Le conseil d'administration ne voit que le total des rémunérations. */
export const peutVoirAgents = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable", "directeur", "secretaire_general");
export const peutGererAgents = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable");
export const peutApprouverPaie = (u: Utilisateur, ...auteurs: (string | undefined)[]): boolean => decide(u, approuve(u), auteurs);

export const partieDuTableau = (u: Utilisateur): "tout" | "membres" | null =>
  peutVoirFinances(u) ? "tout" : parmi(u, "secretaire") ? "membres" : null;

const MODULES: Record<Role, string[]> = {
  superadmin: ["Finances", "Cartes et QR", "Tableau de bord", "Paramètres", "Utilisateurs", "Journal", "Sauvegarde", "Agents", "Bénéficiaires", "Projets", "Dons", "Inventaire", "Communication", "États annuels"],
  ca_ecriture: ["Finances", "Tableau de bord", "Paramètres (lecture)"],
  ca_lecture: ["Finances", "Tableau de bord"],
  secretaire: ["Tableau de bord (membres)", "Bénéficiaires", "Communication"],
  comptable: ["Finances", "Tableau de bord", "Agents", "Dons", "États annuels"],
  directeur: ["Finances", "Cartes et QR", "Tableau de bord", "Agents", "Bénéficiaires", "États annuels"],
  secretaire_general: ["Finances", "Tableau de bord", "Agents", "Bénéficiaires", "États annuels"],
};

/** Modules déjà utilisables dans cette version, avec leur écran d'entrée. */
export const ECRANS_DES_MODULES: Record<string, string> = {
  Membres: "/membres",
  "Cotisations et reçus": "/cotisations",
  "Cartes et QR": "/cartes",
  Paramètres: "/parametres",
  "Paramètres (lecture)": "/parametres",
  Utilisateurs: "/parametres/utilisateurs",
  Journal: "/parametres/journal",
  Sauvegarde: "/parametres/sauvegarde",
  Messagerie: "/messages",
  Finances: "/finances",
  "États annuels": "/finances/etats",
  "Tableau de bord": "/tableau",
  "Tableau de bord (membres)": "/tableau",
  Agents: "/agents",
};

export const modulesDuRole = (u: Utilisateur): string[] => ["Membres", "Cotisations et reçus", "Messagerie", ...MODULES[u.role]];
