import type { Annulation, Versement } from "./versement";
import type { Decision } from "./annulations";
import { versionDuBudget, AVIS_DU_TRESORIER, suivreBudget, type SuiviDuBudget } from "./budget";
import { carteAProposer, type CarteMembre, type Validation } from "./carte";
import { actionPermise, auDessus, etatDelegation, PREROGATIVES, qualiteDePresidence, titreDuCircuit, type Avis as AvisDuDirecteur, type DecisionDuCircuit, type Delegation, type Qualite, type Seuils } from "./circuit";
import type { Comptage } from "./cloture";
import { estReversement, texteDuVirement, type CompteSpecial, type Virement } from "./comptes-speciaux";
import type { Acte, ValidationActe } from "./conseil";
import { etatActe } from "./conseil";
import { etatDuControle, marqueDe, recettesParJour, type CibleDeControle, type Controle } from "./controle";
import { etatDepense, type Depense } from "./depenses";
import { numeroDeBien, type Bien, type Sortie } from "./inventaire";
import type { Ecriture, Exercice, Mouvement } from "./livre";
import { nomComplet, type Membre } from "./membre";
import type { Personne } from "./messagerie";
import { aujourdhui, formatDate, nomLong } from "./mois";
import { formatMontant } from "./montants";
import { datesDAnnulation, etatDemande, type Cible, type DecisionFinance, type DemandeFinance } from "./operations";
import { concerneLeDirecteur, etatPaie, type Avance, type Paie } from "./paie";
import { etatActivite, type Activite, type DemandeDeFinancement, type Projet, type ValidationActivite } from "./projets";
import type { Rapport } from "./rapports";
import { peutApprouverAnnulation, peutEditerFiches, peutEncaisser, peutValiderCarte, type Utilisateur } from "./roles";
import type { CarteDeService } from "./service";
import { etatAide, numeroDeBeneficiaire, type Accompagnement, type Aide, type Formation, type ValidationSociale } from "./social";

/** Action qui attend la personne. Elle disparaît quand l'action est faite, par elle ou par une autre. */
export interface Tache {
  id: string;
  /** Les tâches d'un même genre se regroupent au-delà de cinq. */
  genre: string;
  /** Entrée du menu qui porte le badge. */
  module: string;
  titre: string;
  sous?: string;
  a: string;
  n: number;
  /** Ligne unique du groupe : son titre et l'écran qui montre toute la liste. */
  groupe: { titre: string; a: string };
}

/** Avis « Pour information » : il ne demande rien et ne compte dans aucun badge. */
export interface AvisRecu {
  id: string;
  texte: string;
  le: number;
  a?: string;
}

/** Ce que l'accueil lit, selon le rôle. Une liste absente est vide. */
export interface SourcesDesTaches extends SuiviDuBudget {
  depenses: Depense[];
  avis_depenses: AvisDuDirecteur[];
  decisions_depenses: DecisionDuCircuit[];
  ecritures: Ecriture[];
  mouvements: Mouvement[];
  comptages: Comptage[];
  exercices: Exercice[];
  demandes_finances: DemandeFinance[];
  decisions_finances: DecisionFinance[];
  comptes_speciaux: CompteSpecial[];
  decisions_comptes: DecisionDuCircuit[];
  virements: Virement[];
  decisions_virements: DecisionDuCircuit[];
  paies: Paie[];
  avis_paies: AvisDuDirecteur[];
  approbations_paies: DecisionDuCircuit[];
  refus_paies: DecisionDuCircuit[];
  agents_comptes: { id: string; agentId: string }[];
  avances: Avance[];
  projets: Projet[];
  activites: Activite[];
  validations_activites: (ValidationActivite & { qualite?: Qualite })[];
  demandes_financement: DemandeDeFinancement[];
  avis_financements: AvisDuDirecteur[];
  decisions_financements: DecisionDuCircuit[];
  rapports: Rapport[];
  accompagnements: Accompagnement[];
  formations: Formation[];
  validations_sociales: ValidationSociale[];
  aides: Aide[];
  biens: Bien[];
  sorties: Sortie[];
  avis_sorties: AvisDuDirecteur[];
  decisions_sorties: DecisionDuCircuit[];
  cartes_service: (CarteDeService & { id: string })[];
  validations_service: (Validation & { id: string })[];
  actes: Acte[];
  validations_actes: (ValidationActe & { qualite?: Qualite })[];
  controles: Controle[];
  delegations: Delegation[];
  annuaire: Personne[];
}

type DecisionSurRecu = Decision & { recuId: string; rang: number; par?: string };
/** Ce que le magasin tient déjà. */
export interface FichesEtRecus {
  membres: Membre[];
  versements: Versement[];
  annulations: Annulation[];
  approbations: DecisionSurRecu[];
  refus_annulations: DecisionSurRecu[];
  annules: Set<string>;
  carnets: { recuId: string; numeroCarnet: string; par: string; photo: boolean }[];
  verifications: (Decision & { recuId: string })[];
  ecarts: (Decision & { recuId: string })[];
  cartes_membres: CarteMembre[];
  validations_cartes: (Validation & { code: string })[];
  adhesionSoldee: (m: Membre) => boolean;
}

export interface Situation {
  utilisateur: Utilisateur;
  jour: string;
  seuils: Seuils;
  sources: SourcesDesTaches;
  fiches: FichesEtRecus;
}

const VIDES: SourcesDesTaches = {
  budgets: [], transmissions_budgets: [], avis_budgets: [], decisions_budgets: [], depenses: [], avis_depenses: [], decisions_depenses: [], ecritures: [], mouvements: [], comptages: [], exercices: [], demandes_finances: [], decisions_finances: [], comptes_speciaux: [], decisions_comptes: [], virements: [], decisions_virements: [],
  paies: [], avis_paies: [], approbations_paies: [], refus_paies: [], agents_comptes: [], avances: [], projets: [], activites: [], validations_activites: [], demandes_financement: [], avis_financements: [], decisions_financements: [], rapports: [], accompagnements: [], formations: [], validations_sociales: [], aides: [],
  biens: [], sorties: [], avis_sorties: [], decisions_sorties: [], cartes_service: [], validations_service: [], actes: [], validations_actes: [], controles: [], delegations: [], annuaire: [],
};
export const completer = (s: Partial<SourcesDesTaches>): SourcesDesTaches => ({ ...VIDES, ...s });

/** Qui répond de l'acte : la personne assistée, à défaut celle qui a saisi. */
const auteurDe = (x: { par?: string; pour?: string }) => x.pour ?? x.par;
const minuscule = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const parId = <T extends { id: string }>(liste: T[]) => new Map(liste.map((x) => [x.id, x]));
const entreGuillemets = (t: string) => `« ${t.trim()} »`;
const avecMotif = (motif: string | undefined) => (motif?.trim() ? ` Motif : ${motif.trim()}` : "");

/** Demande qui attend le Directeur exécutif, puis parfois le Président. */
interface Demande {
  genre: string;
  id: string;
  /** « Dépense », et le même mot avec son article : « la dépense ». */
  nom: string;
  article: string;
  pluriel: string;
  feminin: boolean;
  /** Ce qui distingue cette demande, sans le montant quand il figure dans `sous`. */
  objet: string;
  sous: string;
  auteurs: (string | undefined)[];
  auteur: string | undefined;
  haut: boolean;
  cents: number;
  avis?: AvisDuDirecteur;
  decision?: DecisionDuCircuit;
  /** La demande concerne cette personne : elle ne peut que la transmettre. */
  concerne?: (uid: string) => boolean;
  annulee?: boolean;
  module: string;
  a: string;
  liste: string;
  /** Écran du Président, quand il diffère. */
  president?: { module: string; a: string; liste: string };
  /** L'accord se voit déjà dans « À faire » : seul le refus donne un avis au demandeur. */
  sansAccord?: boolean;
  apresRefus?: string;
}

function lesDemandes({ seuils, sources: s }: Situation): Demande[] {
  const annulees = new Set(s.decisions_finances.filter((x) => x.approuve).map((x) => x.id));
  const projet = (id: string) => s.projets.find((p) => p.id === id)?.nom ?? "projet";
  const agentDe = (uid: string) => s.agents_comptes.find((c) => c.id === uid)?.agentId;
  const seuil = { module: "/controle", a: "/controle/seuil", liste: "/controle/seuil" };
  const avis = { d: parId(s.avis_depenses), p: parId(s.avis_paies), f: parId(s.avis_financements), s: parId(s.avis_sorties) };
  const decisions = { d: parId(s.decisions_depenses), p: parId([...s.approbations_paies, ...s.refus_paies.map((x) => ({ ...x, approuve: false }))]), f: parId(s.decisions_financements), s: parId(s.decisions_sorties), c: parId(s.decisions_comptes), v: parId(s.decisions_virements) };
  const avances = parId(s.avances), biens = parId(s.biens);
  return [
    ...s.depenses.map((d): Demande => ({
      genre: "depenses", id: d.id, nom: "Dépense", article: "la dépense", pluriel: "Dépenses", feminin: true, objet: entreGuillemets(d.libelle), sous: [formatMontant(d.montant, d.devise), d.saisiParNom, formatDate(d.date)].join(" · "),
      auteurs: [d.saisiPar, d.pour], auteur: d.pour ?? d.saisiPar, haut: auDessus(d.cents, seuils), cents: d.cents, avis: avis.d.get(d.id), decision: decisions.d.get(d.id), annulee: annulees.has(d.id),
      concerne: (uid) => !!avances.get(d.id) && avances.get(d.id)!.agentId === agentDe(uid),
      module: "/finances", a: "/finances/approbations", liste: "/finances/approbations", president: seuil, sansAccord: true, apresRefus: "/finances/depense",
    })),
    ...s.paies.map((p): Demande => ({
      genre: "paies", id: p.id, nom: "Liste de paie", article: "la liste de paie", pluriel: "Listes de paie", feminin: true, objet: nomLong(p.mois).toLowerCase(), sous: [...(["USD", "CDF"] as const).filter((x) => p.totaux[x]).map((x) => formatMontant(p.totaux[x], x)), p.prepareeParNom].join(" · "),
      auteurs: [p.prepareePar, p.pour], auteur: p.pour ?? p.prepareePar, haut: auDessus(p.cents, seuils) || concerneLeDirecteur(p, s.agents_comptes, s.annuaire), cents: p.cents, avis: avis.p.get(p.id), decision: decisions.p.get(p.id),
      concerne: (uid) => (agentDe(uid) ?? "") in p.lignes, module: "/agents", a: "/agents/paie", liste: "/agents/paie", sansAccord: true,
    })),
    ...s.demandes_financement.map((d): Demande => ({
      genre: "demandes_financement", id: d.id, nom: "Demande de financement", article: "la demande de financement", pluriel: "Demandes de financement", feminin: true, objet: projet(d.projetId), sous: [formatMontant(d.montant, d.devise), d.objet, d.parNom].join(" · "),
      auteurs: [d.par, d.pour], auteur: auteurDe(d), haut: auDessus(d.cents, seuils), cents: d.cents, avis: avis.f.get(d.id), decision: decisions.f.get(d.id),
      module: "/projets", a: `/projets/fiche?projet=${d.projetId}`, liste: "/projets", president: seuil,
    })),
    ...s.sorties.map((x): Demande => {
      const b = biens.get(x.bienId);
      return {
        genre: "sorties", id: x.id, nom: "Sortie d'un bien", article: "la sortie du bien", pluriel: "Sorties de biens", feminin: true, objet: b ? `${numeroDeBien(b)}, ${b.designation}` : "inventaire", sous: [formatMontant(x.cents, "USD"), x.parNom].join(" · "),
        auteurs: [x.par, x.pour], auteur: auteurDe(x), haut: auDessus(x.cents, seuils), cents: x.cents, avis: avis.s.get(x.id), decision: decisions.s.get(x.id), annulee: annulees.has(x.bienId),
        module: "/inventaire", a: `/inventaire/bien?bien=${x.bienId}`, liste: "/inventaire",
      };
    }),
    ...s.comptes_speciaux.map((c): Demande => ({
      genre: "comptes_speciaux", id: c.id, nom: "Compte spécial", article: "le compte spécial", pluriel: "Comptes spéciaux", feminin: false, objet: entreGuillemets(c.nom), sous: c.parNom,
      auteurs: [c.par, c.pour], auteur: auteurDe(c), haut: false, cents: 0, decision: decisions.c.get(c.id), module: "/finances", a: "/finances/comptes", liste: "/finances/comptes",
    })),
    ...s.virements.map((v): Demande => {
      const rend = estReversement(v);
      return {
        genre: rend ? "reversements" : "virements", id: v.id, nom: rend ? "Reversement du reste" : "Virement", article: rend ? "le reversement" : "le virement", pluriel: rend ? "Reversements" : "Virements", feminin: false, objet: texteDuVirement(v), sous: v.parNom,
        auteurs: [v.par, v.pour], auteur: auteurDe(v), haut: false, cents: 0, decision: decisions.v.get(v.id), module: "/finances", a: "/finances/comptes", liste: "/finances/comptes",
      };
    }),
  ];
}

/** Le secrétaire général voit à quel titre la tâche lui revient. */
const auTitreDe = (qualite: Qualite, titre: string) =>
  qualite === "absence" ? `Remplacement du Directeur exécutif : ${minuscule(titre)}` : qualite === "delegation" ? `Délégation du Président : ${minuscule(titre)}` : titre;

const PLIER_AU_DELA = 5;
/** Plus de cinq tâches du même genre tiennent sur une ligne, qui ouvre la liste. */
function plier(taches: Tache[]): Tache[] {
  return [...Map.groupBy(taches, (t) => t.genre).values()].flatMap((g) => {
    if (g.length <= PLIER_AU_DELA) return g;
    const [p] = g;
    return [{ ...p!, id: p!.genre, titre: p!.groupe.titre, sous: undefined, a: p!.groupe.a, n: g.reduce((t, x) => t + x.n, 0) }];
  });
}

/** Actions qui attendent cette personne, dans l'ordre de l'écran d'accueil. */
export function lesTaches(x: Situation): Tache[] {
  const { utilisateur: u, jour, sources: s, fiches: f } = x;
  if (!u.actif) return [];
  const taches: Tache[] = [];
  const une = (genre: string, id: string, module: string, titre: string, sous: string | undefined, a: string, groupe: Tache["groupe"]) => taches.push({ id: `${genre}_${id}`, genre, module, titre, sous, a, n: 1, groupe });
  const masse = (genre: string, module: string, titre: string, a: string, n: number) => { if (n) taches.push({ id: genre, genre, module, titre, a, n, groupe: { titre, a } }); };
  const dirige = u.role === "directeur" || u.role === "secretaire_general";
  const titreDirection = (t: string) => auTitreDe(u.role === "secretaire_general" ? "absence" : "directeur", t);

  for (const d of lesDemandes(x)) {
    if (d.annulee) continue;
    const a = actionPermise(u, { ...d, delegations: s.delegations, avis: d.avis, decision: d.decision, jour });
    if (!a || (a.action === "decision" && !a.peutTransmettre && d.concerne?.(u.uid))) continue;
    const ou = d.avis && d.president ? d.president : d;
    const attendu = a.action === "avis" ? ", avis à donner" : " à approuver";
    const sous = d.avis ? `${d.sous} · avis ${d.avis.favorable ? "favorable" : "défavorable"} du Directeur exécutif` : d.sous;
    une(`${d.genre}_${a.qualite}_${a.action}`, d.id, ou.module, auTitreDe(a.qualite, `${d.nom}${attendu} : ${d.objet}`), sous, ou.a, { titre: auTitreDe(a.qualite, `${d.pluriel}${attendu}`), a: ou.liste });
  }

  for (const { annee } of s.budgets) {
    const b = suivreBudget(annee, s);
    const budget = (titre: string, sous?: string) => une("budget", String(annee), "/finances", titre, sous, "/finances/budget", { titre: "Budgets à traiter", a: "/finances/budget" });
    if (b.etat === "a_transmettre" && dirige) budget(titreDirection(`Budget ${annee} à transmettre`), b.budget?.parNom);
    if (b.etat === "au_tresorier" && u.role === "tresorier") budget(`Avis à donner sur le budget ${annee}`, `Transmis par ${b.transmission!.parNom}`);
    if (b.etat === "renvoye" && u.role === "comptable") budget(`Budget ${annee} à corriger`, `Renvoyé par ${titreDuCircuit(b.decision!)}.${avecMotif(b.decision!.motif)}`);
    const q = b.etat === "au_president" && qualiteDePresidence(u, "budgets", 0, s.delegations, jour);
    if (q) budget(auTitreDe(q.qualite, `Budget ${annee} à approuver`), `Avis du Trésorier général : ${AVIS_DU_TRESORIER[b.avis!.avis].toLowerCase()}`);
  }

  for (const a of s.actes) {
    const q = etatActe(a, s.validations_actes.find((v) => v.id === a.id)) === "a_valider" && a.par !== u.uid && qualiteDePresidence(u, "decisions", 0, s.delegations, jour);
    if (q) une("actes", a.id, "/conseil", auTitreDe(q.qualite, `Décision stratégique à valider : ${entreGuillemets(a.titre)}`), [a.numero, a.parNom].join(" · "), "/conseil/decisions", { titre: "Décisions stratégiques à valider", a: "/conseil/decisions" });
  }

  const activites = parId(s.validations_activites), sociales = parId(s.validations_sociales);
  const libre = (d: { par: string; pour?: string }) => d.par !== u.uid && d.pour !== u.uid;
  if (dirige) {
    for (const a of s.activites.filter((y) => etatActivite(y, activites.get(y.id)) === "a_valider" && libre(y)))
      une("activites", a.id, "/projets", titreDirection(`Activité à valider : ${entreGuillemets(a.titre)}`), [a.parNom, formatDate(a.date)].join(" · "), `/projets/fiche?projet=${a.projetId}`, { titre: titreDirection("Activités de projet à valider"), a: "/projets" });
    for (const c of s.cartes_service.filter((y) => y.etat === "active" && !s.validations_service.some((v) => v.id === y.id)))
      une("cartes_service", c.id, "/agents", titreDirection("Carte de service à valider"), [c.copie.nom, c.copie.fonction].filter(Boolean).join(" · "), `/agents/carte?agent=${c.agentId}`, { titre: titreDirection("Cartes de service à valider"), a: "/agents" });
  }
  if (u.role === "directeur") {
    for (const a of s.accompagnements.filter((y) => etatActivite(y, sociales.get(y.id)) === "a_valider" && libre(y)))
      une("accompagnements", a.id, "/beneficiaires", "Accompagnement à valider", [a.parNom, formatDate(a.date)].join(" · "), "/beneficiaires/accompagnement", { titre: "Accompagnements à valider", a: "/beneficiaires/accompagnement" });
    for (const a of s.formations.filter((y) => etatActivite(y, sociales.get(y.id)) === "a_valider" && libre(y)))
      une("formations", a.id, "/beneficiaires", `Formation à valider : ${entreGuillemets(a.theme)}`, [a.parNom, formatDate(a.date)].join(" · "), "/beneficiaires/formations", { titre: "Formations à valider", a: "/beneficiaires/formations" });
  }

  const secours = u.role === "superadmin";
  const recus = new Map(f.versements.filter((v) => v.id === v.recuId).map((v) => [v.recuId, v]));
  const verifies = new Set(f.verifications.map((v) => v.recuId)), ecarts = new Set(f.ecarts.map((e) => e.recuId));
  const carnets = f.carnets.filter((c) => !f.annules.has(c.recuId));
  if (peutValiderCarte(u)) {
    const membres = parId(f.membres), valides = new Set(f.validations_cartes.map((v) => v.code));
    for (const c of f.cartes_membres.filter((y) => y.active && !valides.has(y.code)))
      une("cartes", c.code, "/cartes", titreDirection("Carte à valider"), membres.get(c.membreId) && nomComplet(membres.get(c.membreId)!), `/cartes?membre=${c.membreId}`, { titre: titreDirection("Cartes à valider"), a: "/cartes" });
    const refus = new Map(f.refus_annulations.map((r) => [r.recuId, r.rang]));
    for (const a of f.annulations.filter((y) => !f.annules.has(y.recuId) && refus.get(y.recuId) !== y.rang && peutApprouverAnnulation(u, y.demandeePar, y.pour))) {
      const v = recus.get(a.recuId);
      une("annulations", a.recuId, "/versements", titreDirection(`Annulation à approuver : reçu ${v?.numero ?? ""}`.trim()), a.motif, v ? `/versements?q=${encodeURIComponent(v.numero)}` : "/versements", { titre: titreDirection("Annulations de reçus à approuver"), a: "/versements" });
    }
    const faites = parId(s.decisions_finances);
    for (const a of s.demandes_finances.filter((y) => etatDemande(y, faites.get(y.id)) === "demande" && peutApprouverAnnulation(u, y.demandeePar, y.pour)))
      une("annulations_finances", a.id, "/finances", titreDirection(`Annulation à approuver : ${CIBLES[a.cible]}`), [a.motif, a.demandeeParNom].join(" · "), "/finances/approbations", { titre: titreDirection("Annulations à approuver"), a: "/finances/approbations" });
    for (const c of carnets.filter((y) => y.photo && (secours || (y.par !== u.uid && recus.get(y.recuId)?.pour !== u.uid)) && !verifies.has(y.recuId) && !ecarts.has(y.recuId))) {
      const v = recus.get(c.recuId);
      une("verifications", c.recuId, "/souches", titreDirection("Reçu manuel à vérifier"), [`Carnet ${c.numeroCarnet}`, v && formatMontant(v.montant, v.devise), "photo jointe"].filter(Boolean).join(" · "), "/souches", { titre: titreDirection("Reçus manuels à vérifier"), a: "/souches" });
    }
  }
  if (peutEncaisser(u, jour)) {
    const remplace = u.role === "secretaire";
    const siens = carnets.filter((c) => !remplace || c.par === u.uid);
    masse("photos", "/souches", remplace ? "Mes souches à photographier" : "Souches à photographier", "/souches", siens.filter((c) => !c.photo).length);
    masse("ecarts", "/souches", "Écarts de souche signalés", "/souches", siens.filter((c) => ecarts.has(c.recuId)).length);
  }

  if (u.role === "comptable") {
    const annulees = datesDAnnulation(s.ecritures, f.approbations, s.decisions_finances), payees = new Set(s.ecritures.map((e) => e.id));
    const avis = parId(s.avis_depenses), decisions = parId(s.decisions_depenses), faites = parId(s.decisions_finances), demandees = new Set(s.demandes_finances.filter((y) => etatDemande(y, faites.get(y.id)) === "demande").map((y) => y.id));
    for (const d of s.depenses) {
      const decision = decisions.get(d.id), etat = etatDepense(d, avis.get(d.id), decision, payees.has(d.id), annulees.has(d.id));
      const ligne = (genre: string, titre: string, sous: string, groupe: string) => une(genre, d.id, "/finances", `${titre} : ${entreGuillemets(d.libelle)}`, [formatMontant(d.montant, d.devise), sous].join(" · "), "/finances/approbations", { titre: groupe, a: "/finances/approbations" });
      if (etat === "approuvee" && !demandees.has(d.id)) ligne("a_payer", "Dépense approuvée à payer", `approuvée par ${titreDuCircuit(decision!)}`, "Dépenses approuvées à payer");
      if (etat === "a_regulariser" && decision && !demandees.has(d.id)) ligne("a_regulariser", "Dépense à régulariser", "payée, puis rejetée", "Dépenses à régulariser");
    }
    const listes = new Map<string, DecisionDuCircuit>([...s.refus_paies.map((y) => ({ ...y, approuve: false })), ...s.approbations_paies.map((y) => ({ ...y, approuve: true }))].map((y) => [y.id, y]));
    for (const p of s.paies) {
      const decision = listes.get(p.id);
      if (etatPaie(p, { avis: undefined, decision, ecritures: payees, annulees: new Set(annulees.keys()) }) === "approuvee")
        une("paies_a_payer", p.id, "/agents", `Paie approuvée à payer : ${nomLong(p.mois).toLowerCase()}`, `Approuvée par ${titreDuCircuit(decision!)}`, "/agents/paie", { titre: "Paies approuvées à payer", a: "/agents/paie" });
    }
    const demandes = new Set(s.depenses.map((d) => d.id));
    for (const a of s.aides.filter((y) => etatAide(y, demandes.has(y.id), decisions.get(y.id)) === "a_demander"))
      une("aides_a_demander", a.id, "/finances", "Aide à un bénéficiaire, demande de dépense à faire", [formatMontant(a.montant, a.devise), a.detail, numeroDeBeneficiaire(a)].filter(Boolean).join(" · "), "/finances/depense", { titre: "Aides à des bénéficiaires, demandes de dépense à faire", a: "/finances/depense" });
  }

  if (u.role === "chargee_genre") {
    const decisions = parId(s.decisions_depenses);
    for (const a of s.aides.filter((y) => etatAide(y, true, decisions.get(y.id)) === "a_remettre"))
      une("aides_a_remettre", a.id, "/beneficiaires", "Aide à remettre", [formatMontant(a.montant, a.devise), a.detail, numeroDeBeneficiaire(a)].filter(Boolean).join(" · "), `/beneficiaires/fiche?beneficiaire=${a.beneficiaireId}`, { titre: "Aides à remettre", a: "/beneficiaires" });
  }

  if (u.role === "tresorier") {
    const aVerifier = operationsAControler(s, f).filter((o) => etatDuControle(s.controles, o.cibles).etat === "a_verifier");
    for (const o of aVerifier) une("controle", o.cle, "/controle", `Opération à vérifier : ${o.nom}`, o.sous, "/controle", { titre: "Opérations à vérifier", a: "/controle" });
  }

  if (peutEditerFiches(u)) {
    masse("fiches", "/membres", "Fiches incomplètes", "/membres", f.membres.filter((m) => m.type === "personne" && m.statut === "actif" && (!m.dateNaissance || !m.prenom || !m.declarationLe)).length);
    masse("cartes_a_preparer", "/membres", "Cartes à préparer", "/membres", f.membres.filter((m) => m.statut === "actif" && carteAProposer(m.id, f.adhesionSoldee(m), f.cartes_membres)).length);
  }
  return plier(taches);
}

const CIBLES: Record<Cible, string> = { depenses: "dépense", dons: "don", ecritures: "recette", mouvements: "change ou virement" };

/** Les mêmes opérations que l'écran Contrôle. */
function operationsAControler(s: SourcesDesTaches, f: FichesEtRecus): { cle: string; nom: string; sous: string; cibles: { cible: CibleDeControle; objet: string }[] }[] {
  const annulees = datesDAnnulation(s.ecritures, f.approbations, s.decisions_finances);
  const une = (cible: CibleDeControle, objet: string, nom: string, sous = "") => ({ cle: `${cible}_${objet}`, nom, sous, cibles: [{ cible, objet }] });
  return [
    ...s.depenses.filter((d) => !annulees.has(d.id)).map((d) => une("depenses", d.id, d.libelle, [formatMontant(d.montant, d.devise), formatDate(d.date)].join(" · "))),
    ...recettesParJour(s.ecritures.filter((e) => e.type === "recette" && !annulees.has(e.id))).map(({ cle, liste, recus }) => ({
      cle: `recettes_${cle}`, nom: recus ? `cotisations du ${formatDate(liste[0]!.date)}` : liste[0]!.libelle, sous: formatMontant(liste.reduce((t, e) => t + e.montant, 0), liste[0]!.devise), cibles: liste.map((e) => ({ cible: "ecritures" as const, objet: e.id })),
    })),
    ...s.comptages.map((c) => une("comptages", c.id, `rapprochement du ${formatDate(c.date)}`, c.parNom)),
    ...s.mouvements.filter((m) => !annulees.has(m.id)).map((m) => une("mouvements", m.id, "change ou virement", formatDate(m.date))),
    ...s.paies.map((p) => une("paies", p.id, `liste de paie, ${nomLong(p.mois).toLowerCase()}`, p.prepareeParNom)),
    ...s.demandes_financement.map((d) => une("demandes_financement", d.id, "demande de financement", [formatMontant(d.montant, d.devise), d.objet].join(" · "))),
    ...s.rapports.map((r) => une("rapports", r.id, `rapport, ${r.periode}`, r.parNom)),
    ...s.exercices.map((e) => une("exercices", String(e.annee), `états annuels ${e.annee}`)),
  ];
}

// --- Pour information

export const JOURS_D_UN_AVIS = 30;
const JOUR = 86_400_000;
export const avisPerime = (le: number, maintenant: number): boolean => maintenant - le > JOURS_D_UN_AVIS * JOUR;

/** Avis tirés des décisions déjà enregistrées : rien de plus n'est écrit. Les avis lus, ou de plus de 30 jours, ne s'affichent pas. */
export function lesAvis(x: Situation, lus: Record<string, unknown>, maintenant: number): AvisRecu[] {
  const { utilisateur: u, sources: s, fiches: f, jour } = x;
  if (!u.actif) return [];
  const avis: AvisRecu[] = [];
  const moi = u.uid;
  const ajouter = (id: string, le: number | undefined, texte: string, a?: string) => { if (le) avis.push({ id, texte, le, ...(a ? { a } : {}) }); };
  const qui = (d: { qualite?: Qualite }) => (d.qualite === "president" ? "Le Président" : d.qualite === "delegation" ? "Le Secrétaire général, par délégation du Président," : d.qualite === "absence" ? "Le Secrétaire général, en l'absence du Directeur exécutif," : "Le Directeur exécutif");
  const enVotreAbsence = (id: string, le: number | undefined, texte: string, a?: string) => ajouter(`absence_${id}`, le, `En votre absence, le Secrétaire général ${texte}`, a);
  const directeur = u.role === "directeur", president = u.role === "president";

  for (const d of lesDemandes(x)) {
    const e = d.feminin ? "e" : "";
    const { decision: c, avis: v } = d;
    if (c && auteurDe(c) !== moi) {
      const verdict = c.approuve ? "approuvé" : "rejeté", id = `${d.genre}_${d.id}`, complet = `${d.article} ${d.objet}.${avecMotif(c.motif)}`;
      if (d.auteur === moi) { if (!c.approuve || !d.sansAccord) ajouter(id, c.le, `${qui(c)} a ${verdict} votre demande : ${minuscule(d.nom)} ${d.objet}.${avecMotif(c.motif)}`, (!c.approuve && d.apresRefus) || d.a); }
      else if (v && auteurDe(v) === moi) ajouter(id, c.le, `${qui(c)} a ${verdict} ${d.article} ${d.objet}, que vous lui aviez transmis${e}.${avecMotif(c.motif)}`, d.a);
      else if (directeur && c.qualite === "absence") enVotreAbsence(id, c.le, `a ${verdict} ${complet}`, d.a);
      else if (president && c.qualite === "delegation") ajouter(id, c.le, `Par votre délégation, le Secrétaire général a ${verdict} ${complet}`, d.president?.a ?? d.a);
    }
    if (directeur && v?.qualite === "absence") enVotreAbsence(`avis_${d.genre}_${d.id}`, v.le, `a transmis au Président ${d.article} ${d.objet}.`, d.a);
  }

  const activites = parId(s.activites);
  for (const v of s.validations_activites) {
    const a = activites.get(v.id);
    if (!a || etatActivite(a, v) === "a_valider") continue;
    const verdict = v.valide ? "validé" : "renvoyé", id = `activites_${v.id}_${v.rang}`, lien = `/projets/fiche?projet=${a.projetId}`;
    if (auteurDe(a) === moi) ajouter(id, v.le, `Votre activité ${entreGuillemets(a.titre)} a été ${verdict}e.${avecMotif(v.motif)}`, lien);
    else if (directeur && v.qualite === "absence") enVotreAbsence(id, v.le, `a ${verdict} l'activité ${entreGuillemets(a.titre)}.${avecMotif(v.motif)}`, lien);
  }
  for (const [genre, liste, nom] of [["accompagnements", s.accompagnements.map((a) => ({ ...a, titre: `du ${formatDate(a.date)}` })), "Votre accompagnement"], ["formations", s.formations.map((a) => ({ ...a, titre: entreGuillemets(a.theme) })), "Votre formation"]] as const)
    for (const a of liste) {
      const v = s.validations_sociales.find((y) => y.id === a.id);
      if (!v || auteurDe(a) !== moi || etatActivite(a, v) === "a_valider") continue;
      const e = genre === "formations" ? "e" : "";
      ajouter(`${genre}_${v.id}_${v.rang}`, v.le, `${nom} ${a.titre} a été ${v.valide ? "validé" : "renvoyé"}${e}.${avecMotif(v.motif)}`, genre === "formations" ? "/beneficiaires/formations" : "/beneficiaires/accompagnement");
    }
  if (u.role === "chargee_genre") {
    const aides = parId(s.aides);
    for (const c of s.decisions_depenses) {
      const a = aides.get(c.id);
      if (a && !c.approuve) ajouter(`aides_${c.id}`, c.le, `La dépense de l'aide à ${numeroDeBeneficiaire(a)} a été rejetée.${avecMotif(c.motif)}`, `/beneficiaires/fiche?beneficiaire=${a.beneficiaireId}`);
    }
  }

  const validesActes = parId(s.validations_actes);
  for (const a of s.actes) {
    const v = validesActes.get(a.id);
    if (!v || auteurDe(v) === moi) continue;
    const verdict = v.valide ? "validé" : "renvoyé";
    if (a.par === moi) ajouter(`actes_${a.id}`, v.le, `Votre décision stratégique ${entreGuillemets(a.titre)} a été ${verdict}e.${avecMotif(v.motif)}`, "/conseil/decisions");
    else if (president && v.qualite === "delegation") ajouter(`actes_${a.id}`, v.le, `Par votre délégation, le Secrétaire général a ${verdict} la décision stratégique ${entreGuillemets(a.titre)}.`, "/conseil/decisions");
  }

  for (const b of s.budgets) {
    if (!b.rang) continue;
    const { transmission: t, avis: v, decision: c } = suivreBudget(b.annee, s);
    const id = `budget_${versionDuBudget(b)}`;
    if (directeur && t?.qualite === "absence") enVotreAbsence(`${id}_t`, t.le, `a transmis le budget ${b.annee} au Trésorier général.`, "/finances/budget");
    if (!c || auteurDe(c) === moi) continue;
    // Renvoyé, il est déjà dans « À faire » du comptable.
    if ((u.role === "comptable" && c.approuve) || [t, v].some((y) => y && auteurDe(y) === moi)) ajouter(id, c.le, `${qui(c)} a ${c.approuve ? "approuvé" : "renvoyé"} le budget ${b.annee}.${avecMotif(c.motif)}`, "/finances/budget");
    else if (president && c.qualite === "delegation") ajouter(id, c.le, `Par votre délégation, le Secrétaire général a ${c.approuve ? "approuvé" : "renvoyé"} le budget ${b.annee}.`, "/finances/budget");
  }

  const recus = new Map(f.versements.filter((v) => v.id === v.recuId).map((v) => [v.recuId, v.numero]));
  const demandes = new Map(f.annulations.map((a) => [a.recuId, a]));
  const surRecu = (c: DecisionSurRecu, oui: boolean) => {
    const a = demandes.get(c.recuId), numero = recus.get(c.recuId) ?? "";
    if (!a || a.rang !== c.rang || auteurDe(c) === moi) return;
    const id = `annulations_${c.recuId}_${c.rang}`, lien = numero ? `/versements?q=${encodeURIComponent(numero)}` : "/versements";
    if ((a.pour ?? a.demandeePar) === moi) ajouter(id, c.le, `Votre demande d'annulation du reçu ${numero} a été ${oui ? "approuvée" : "refusée"}.`, lien);
    else if (directeur && c.absenceDirecteur) enVotreAbsence(id, c.le, `a ${oui ? "approuvé" : "refusé"} l'annulation du reçu ${numero}.`, lien);
  };
  f.approbations.forEach((c) => surRecu(c, true));
  f.refus_annulations.forEach((c) => surRecu(c, false));
  const finances = parId(s.demandes_finances);
  for (const c of s.decisions_finances) {
    const a = finances.get(c.id);
    if (!a || a.rang !== c.rang || auteurDe(c) === moi) continue;
    const id = `annulations_finances_${c.id}_${c.rang}`, de = ` (${CIBLES[a.cible]}, motif : ${a.motif.trim()})`;
    if ((a.pour ?? a.demandeePar) === moi) ajouter(id, c.le, `Votre demande d'annulation a été ${c.approuve ? "approuvée" : "refusée"}${de}.`, "/finances/approbations");
    else if (directeur && c.absenceDirecteur) enVotreAbsence(id, c.le, `a ${c.approuve ? "approuvé" : "refusé"} une annulation${de}.`, "/finances/approbations");
  }
  if (directeur) {
    const membres = parId(f.membres), cartes = new Map(f.cartes_membres.map((c) => [c.code, c]));
    for (const v of f.validations_cartes) {
      const m = membres.get(cartes.get(v.code)?.membreId ?? "");
      if (v.absenceDirecteur) enVotreAbsence(`cartes_${v.code}`, v.le, `a validé la carte de ${m ? nomComplet(m) : "membre"}.`, m && `/cartes?membre=${m.id}`);
    }
    const jourDe = (le: number) => aujourdhui(new Date(le));
    for (const [nom, liste] of [["vérifié", f.verifications], ["signalé un écart sur", f.ecarts]] as const)
      for (const [le, groupe] of Map.groupBy(liste.filter((y) => y.absenceDirecteur && y.le), (y) => jourDe(y.le)))
        // Une nouvelle vérification le même jour change l'identifiant : l'avis revient.
        enVotreAbsence(`${nom === "vérifié" ? "verifications" : "ecarts"}_${le}_${groupe.length}`, Math.max(...groupe.map((y) => y.le)), `a ${nom} ${groupe.length > 1 ? `${groupe.length} reçus manuels` : "un reçu manuel"} le ${formatDate(le)}.`, "/souches");
    for (const v of s.validations_service) if (v.absenceDirecteur) enVotreAbsence(`cartes_service_${v.id}`, v.le, `a validé la carte de service de ${s.cartes_service.find((c) => c.id === v.id)?.copie.nom ?? "l'agent"}.`, "/agents");
  }

  if (president) {
    for (const c of s.controles)
      if (!c.verifie && marqueDe(s.controles, c.cible, c.objet) === c) ajouter(`controles_${c.id}`, c.le, `Le Trésorier général a noté une observation : ${c.observation.trim()}`, "/controle");
  }
  for (const d of s.delegations.filter((y) => y.pour === moi)) {
    const liste = d.prerogatives.map((p) => minuscule(PREROGATIVES[p])).join(", ");
    const etat = etatDelegation(d, jour);
    if (etat === "retiree") ajouter(`delegations_${d.id}_fin`, d.retireeLe!, "Le Président a retiré la délégation qu'il vous avait donnée.", "/conseil/delegation");
    else if (etat !== "echue") ajouter(`delegations_${d.id}`, d.le, `Le Président vous donne une délégation du ${formatDate(d.de)} au ${formatDate(d.a)} : ${liste}.`, "/conseil/delegation");
  }
  return avis.filter((a) => !(a.id in lus) && !avisPerime(a.le, maintenant)).sort((a, b) => b.le - a.le);
}

// --- Badges

export const texteDuBadge = (n: number): string => (n > 99 ? "99+" : String(n));
export const totalDesTaches = (taches: Pick<Tache, "n">[]): number => taches.reduce((t, x) => t + x.n, 0);
export const badges = (taches: Tache[]): Record<string, number> => {
  const n: Record<string, number> = {};
  for (const t of taches) n[t.module] = (n[t.module] ?? 0) + t.n;
  return n;
};
