export type Role =
  | "superadmin" | "admin_technique" | "president" | "tresorier" | "secretaire_general" | "directeur" | "comptable" | "secretaire" | "charge_projets" | "chargee_genre" | "ca_lecture";

export interface Utilisateur {
  uid: string;
  nom: string;
  email: string;
  role: Role;
  actif: boolean;
  /** Dernier jour (inclus) où le secrétaire administratif remplace le comptable. */
  remplacantJusquau: string | null;
}

export const LIBELLES: Record<Role, string> = {
  president: "Président du conseil d'administration",
  tresorier: "Trésorier général",
  secretaire_general: "Secrétaire général",
  directeur: "Directeur exécutif",
  comptable: "Comptable",
  secretaire: "Secrétaire administratif",
  charge_projets: "Chargé des projets",
  chargee_genre: "Chargée genre, famille, enfant et associations féminines",
  ca_lecture: "Membre du conseil d'administration",
  admin_technique: "Administrateur technique",
  superadmin: "Super administrateur",
};

/** L'ancien rôle « conseil d'administration, modification » ne donne plus que la lecture. */
export const lireRole = (role: string | null): Role | null => (role === "ca_ecriture" ? "ca_lecture" : (role as Role | null));

/** Rôles que cette personne peut attribuer. L'administrateur technique ne crée pas de compte de secours. */
export const rolesAttribuables = (u: Utilisateur): Role[] =>
  (Object.keys(LIBELLES) as Role[]).filter((r) => parmi(u, "superadmin") || (parmi(u, "admin_technique") && r !== "superadmin"));

/** L'administrateur technique ne touche ni à son propre compte, ni à un compte de secours. */
export const peutModifierCompte = (u: Utilisateur, compte: { id: string; role: Role | null }): boolean =>
  parmi(u, "superadmin") || (parmi(u, "admin_technique") && compte.id !== u.uid && compte.role !== "superadmin");

const parmi = (u: Utilisateur, ...roles: Role[]) => u.actif && roles.includes(u.role);

export const peutEncaisser = (u: Utilisateur, date: string): boolean =>
  parmi(u, "superadmin", "comptable") || (u.actif && u.remplacantJusquau !== null && date <= u.remplacantJusquau);

/** Le chargé des projets, la chargée genre et l'administrateur technique n'ont pas les membres. */
export const peutVoirMembres = (u: Utilisateur): boolean => u.actif && !parmi(u, "admin_technique", "charge_projets", "chargee_genre");

export const peutEditerFiches = (u: Utilisateur): boolean => parmi(u, "superadmin", "secretaire");

/** Date et montant de l'adhésion, une fois la fiche créée. */
export const peutModifierAdhesion = (u: Utilisateur): boolean => parmi(u, "superadmin", "directeur");

/**
 * Le super administrateur a tous les droits. Ses actes qui portent un nom, et ses décisions, se font au nom d'une personne
 * qui en a elle-même le droit (voir donnees/assistance.ts) ; lui peut avoir fait la saisie d'origine.
 */
const assiste = (u: Utilisateur) => parmi(u, "superadmin");

/** L'exemption de cotisation se décide par le Directeur exécutif. */
export const peutExempter = (u: Utilisateur): boolean => assiste(u) || parmi(u, "directeur");

/** Le secrétaire général agit en l'absence du Directeur exécutif. */
const dirige = (u: Utilisateur) => parmi(u, "directeur", "secretaire_general");

/** Lit toutes les souches ; les autres personnes ne voient que les leurs. */
export const voitToutesLesSouches = (u: Utilisateur): boolean =>
  parmi(u, "superadmin", "president", "tresorier", "ca_lecture", "comptable", "directeur", "secretaire_general");

/** Un remplaçant garde l'accès à ses souches après son dernier jour, pour ajouter une photo manquante. */
export const peutVoirSouches = (u: Utilisateur): boolean => voitToutesLesSouches(u) || (u.actif && u.remplacantJusquau !== null);

/** `auteurs` : qui a fait la saisie, et la personne au nom de qui elle a été faite. */
const decide = (u: Utilisateur, permis: boolean, auteurs: (string | undefined)[]) => assiste(u) || (permis && !auteurs.includes(u.uid));

export const peutVerifier = (u: Utilisateur, ...auteurs: (string | undefined)[]): boolean => decide(u, dirige(u), auteurs);

/** La photo vient de la personne qui a encaissé, ou du super administrateur. */
export const peutPhotographier = (u: Utilisateur, encaissePar: string): boolean => assiste(u) || (u.actif && u.uid === encaissePar);

/** Un remplaçant ne demande que pour ses propres encaissements. */
export const peutDemanderAnnulation = (u: Utilisateur, encaissePar: string): boolean =>
  parmi(u, "superadmin", "comptable") || (u.actif && u.remplacantJusquau !== null && u.uid === encaissePar);

export const peutApprouverAnnulation = (u: Utilisateur, ...auteurs: (string | undefined)[]): boolean => decide(u, dirige(u), auteurs);

export const peutValiderCarte = (u: Utilisateur): boolean => assiste(u) || dirige(u);

export const peutVoirCartes = (u: Utilisateur): boolean => peutValiderCarte(u);

/** Chacun enregistre sa propre signature, depuis son compte. Le super administrateur ne signe jamais. */
export const peutSigner = (u: Utilisateur): boolean => dirige(u);
export const peutReglerSceau = (u: Utilisateur): boolean => parmi(u, "superadmin", "directeur");

export const ouvreSignature = (u: Utilisateur): boolean => peutSigner(u) || peutReglerSceau(u);

/** La signature sort pour la personne au nom de qui la carte est validée, et pour le super administrateur. */
export const peutImprimerSignee = (u: Utilisateur, validation: { par?: string; pour?: string } | undefined): boolean =>
  !!validation && (parmi(u, "superadmin") || (dirige(u) && u.uid === (validation.pour ?? validation.par)));

/** Paramètres, comptes, appareils, journal et sauvegarde. */
export const peutRegler = (u: Utilisateur): boolean => parmi(u, "superadmin", "admin_technique");

/** La liste des comptes, super administrateur compris, est ouverte au Président. */
export const peutVoirComptes = (u: Utilisateur): boolean => peutRegler(u) || parmi(u, "president");

/** Le seuil d'approbation du Directeur exécutif appartient au Président. */
export const peutReglerSeuil = (u: Utilisateur): boolean => parmi(u, "superadmin", "president");
export const peutVoirDevises = (u: Utilisateur): boolean => peutRegler(u) || peutReglerSeuil(u);

/** Seul le compte de secours supprime. */
export const peutSupprimer = (u: Utilisateur): boolean => parmi(u, "superadmin");

export const peutPreparerCarte = (u: Utilisateur, date: string): boolean =>
  peutEncaisser(u, date) || peutEditerFiches(u) || peutValiderCarte(u);

// --- Deuxième lot : finances, agents, tableau de bord

export const peutVoirFinances = (u: Utilisateur): boolean =>
  parmi(u, "superadmin", "president", "tresorier", "ca_lecture", "comptable", "directeur", "secretaire_general");

/** Recettes, demandes de dépense, paiements, rapprochements, budget, clôture. Un remplaçant n'enregistre que des cotisations. */
export const peutSaisirFinances = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable");

/** Une annulation dans les finances se décide par le Directeur exécutif, ou par le secrétaire général en son absence. */
export const peutDiriger = (u: Utilisateur): boolean => assiste(u) || dirige(u);

/** Marques et observations du Trésorier général. Le conseil n'y a pas accès. */
export const peutVoirControle = (u: Utilisateur): boolean => peutVoirFinances(u) && !parmi(u, "ca_lecture");

/** Le Trésorier général contrôle sans saisir ni approuver. */
export const peutControler = (u: Utilisateur): boolean => parmi(u, "superadmin", "tresorier");

/** Le conseil d'administration ne voit que le total des rémunérations. */
export const peutVoirPaie = (u: Utilisateur): boolean => parmi(u, "superadmin", "president", "tresorier", "comptable", "directeur", "secretaire_general");
/** Le secrétaire administratif tient les fiches, les contrats et les congés, sans voir les sommes. */
export const peutVoirAgents = (u: Utilisateur): boolean => peutVoirPaie(u) || parmi(u, "secretaire");
export const peutGererAgents = (u: Utilisateur): boolean => parmi(u, "superadmin", "secretaire");
/** Conditions de paie, avances et listes. */
export const peutGererPaie = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable");
export const peutPreparerService = (u: Utilisateur): boolean => parmi(u, "superadmin", "secretaire", "directeur", "secretaire_general");

/** Les membres du conseil lisent les membres, les cotisations, les finances et les actes : ni tableau de bord, ni projets, ni bénéficiaires. */
export const partieDuTableau = (u: Utilisateur): "tout" | "membres" | null =>
  peutVoirFinances(u) && !parmi(u, "ca_lecture") ? "tout" : parmi(u, "secretaire") ? "membres" : null;

// --- Projets, bénéficiaires, conseil, courrier

export const peutVoirProjets = (u: Utilisateur): boolean => u.actif && !parmi(u, "secretaire", "admin_technique", "ca_lecture");
export const peutTenirProjets = (u: Utilisateur): boolean => parmi(u, "superadmin", "charge_projets");

/** Noms des bénéficiaires et associations. Le Président n'en voit que des chiffres. */
export const peutVoirBeneficiaires = (u: Utilisateur): boolean => parmi(u, "superadmin", "chargee_genre", "directeur");
export const peutVoirChiffresSociaux = (u: Utilisateur): boolean => peutVoirBeneficiaires(u) || parmi(u, "president", "tresorier", "secretaire_general");
/** La recherche ne montre les bénéficiaires qu'à ces deux profils, pas au super administrateur. */
export const peutChercherBeneficiaires = (u: Utilisateur): boolean => parmi(u, "chargee_genre", "directeur");
/** Dossiers d'enfants et de familles : fermés au super administrateur aussi. */
export const peutVoirDossiersSensibles = (u: Utilisateur): boolean => parmi(u, "chargee_genre", "directeur");

export const peutVoirConseil = (u: Utilisateur): boolean => parmi(u, "superadmin", "president", "tresorier", "secretaire_general", "ca_lecture");
/** Le Directeur exécutif lit les actes qu'il exécute, pas les procès-verbaux. */
export const peutVoirActes = (u: Utilisateur): boolean => peutVoirConseil(u) || parmi(u, "directeur");
export const peutTenirConseil = (u: Utilisateur): boolean => parmi(u, "superadmin", "secretaire_general");

export const peutVoirCourrier = (u: Utilisateur): boolean => parmi(u, "superadmin", "president", "secretaire_general", "directeur", "secretaire");
export const peutTenirCourrier = (u: Utilisateur): boolean => parmi(u, "superadmin", "secretaire");

// --- Dons, inventaire, communication

export const peutVoirDons = (u: Utilisateur): boolean => peutVoirControle(u);
export const peutTenirDons = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable");
export const peutVoirInventaire = (u: Utilisateur): boolean => peutVoirDons(u) || parmi(u, "secretaire");
export const peutTenirInventaire = (u: Utilisateur): boolean => parmi(u, "superadmin", "secretaire");
/** Messages aux membres. Le secrétaire général n'y figure pas : il ne remplace personne pour un envoi. */
export const peutVoirEnvois = (u: Utilisateur): boolean => parmi(u, "superadmin", "president", "tresorier", "directeur", "comptable", "secretaire");
export const peutEnvoyer = (u: Utilisateur): boolean => parmi(u, "superadmin", "comptable", "secretaire");

/** Modules avec leur écran d'entrée. */
const MODULES: [nom: string, ecran: string, ouvert: (u: Utilisateur) => boolean][] = [
  ["Membres", "/membres", peutVoirMembres],
  ["Cotisations et reçus", "/cotisations", peutVoirMembres],
  ["Cartes et QR", "/cartes", peutVoirCartes],
  ["Finances", "/finances", peutVoirFinances],
  ["Contrôle", "/controle", peutVoirControle],
  ["Tableau de bord", "/tableau", (u) => partieDuTableau(u) !== null],
  ["Agents", "/agents", peutVoirAgents],
  ["Projets", "/projets", peutVoirProjets],
  ["Bénéficiaires", "/beneficiaires", peutVoirChiffresSociaux],
  ["Conseil", "/conseil", peutVoirActes],
  ["Courrier", "/courrier", peutVoirCourrier],
  ["Dons", "/dons", peutVoirDons],
  ["Inventaire", "/inventaire", peutVoirInventaire],
  ["Communication", "/communication", peutVoirEnvois],
  ["Messagerie", "/messages", (u) => u.actif],
  ["Paramètres", "/parametres", peutRegler],
  ["Utilisateurs", "/parametres/utilisateurs", peutVoirComptes],
  ["Journal", "/parametres/journal", peutRegler],
  ["Sauvegarde", "/parametres/sauvegarde", peutRegler],
];

export const modulesDuRole = (u: Utilisateur): { nom: string; ecran: string }[] => MODULES.filter(([, , ouvert]) => ouvert(u)).map(([nom, ecran]) => ({ nom, ecran }));
