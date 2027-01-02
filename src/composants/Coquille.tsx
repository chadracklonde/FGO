import { useEffect, useRef, useState, type ReactNode } from "react";
import { aujourdhui } from "../domaine/mois";
import { genresPour } from "../domaine/recherche-unique";
import { ouvreSignature, partieDuTableau, peutEditerFiches, peutEncaisser, peutRegler, peutSaisirFinances, peutSupprimer, peutTenirDons, peutTenirInventaire, peutVoirActes, peutVoirAgents, peutVoirBeneficiaires, peutVoirCartes, peutVoirChiffresSociaux, peutVoirComptes, peutVoirConseil, peutVoirControle, peutVoirCourrier, peutVoirDevises, peutVoirDons, peutVoirEnvois, peutVoirInventaire, peutVoirDossiersSensibles, peutVoirFinances, peutVoirMembres, peutVoirPaie, peutVoirProjets, peutVoirSouches, type Utilisateur } from "../domaine/roles";
import { envoyerAvantDeSortir, seDeconnecter } from "../donnees/compte";
import { totalDesTaches, badges, texteDuBadge } from "../domaine/taches";
import { useMagasin } from "../donnees/magasin";
import { useTaches } from "../donnees/taches";
import { BoutonAide } from "./Aide";
import { Annonce } from "./Annonce";
import { BandeAssistance } from "./Assistance";
import { Logo } from "./Logo";
import { Mention } from "./Mention";
import { BarreDeRecherche, Resultats } from "./Recherche";
import { Lien, useRecherche } from "./Route";

/** Sur téléphone, ces écrans partagent une entrée du bas et se choisissent par des onglets. */
const FAMILLE = ["/cotisations", "/versements", "/souches", "/cartes"];

/** Écrans groupés sous une entrée du menu : leurs onglets s'affichent partout. */
const GROUPES: { nom: string; onglets: [chemin: string, texte: string, ouvert?: (u: Utilisateur) => boolean][] }[] = [
  {
    nom: "Paramètres",
    onglets: [
      ["/parametres", "Identité", peutRegler],
      ["/parametres/categories", "Catégories", peutRegler],
      ["/parametres/devises", "Devises", peutVoirDevises],
      ["/parametres/modeles", "États, paie et agents", peutRegler],
      ["/parametres/signature", "Signature", ouvreSignature],
      ["/parametres/page-publique", "Page publique", peutRegler],
      ["/parametres/utilisateurs", "Utilisateurs", peutVoirComptes],
      ["/parametres/appareils", "Appareils", peutRegler],
      ["/parametres/journal", "Journal", peutRegler],
      ["/parametres/sauvegarde", "Sauvegarde", peutRegler],
      ["/parametres/suppression", "Suppression", peutSupprimer],
    ],
  },
  {
    nom: "Finances",
    onglets: [
      ["/finances", "Écritures", peutVoirFinances],
      ["/finances/depense", "Dépense", peutSaisirFinances],
      ["/finances/approbations", "À approuver", peutVoirFinances],
      ["/finances/caisses", "Caisses", peutVoirFinances],
      ["/finances/comptes", "Comptes", peutVoirFinances],
      ["/finances/rapprochements", "Rapprochements", peutVoirFinances],
      ["/finances/budget", "Budget", peutVoirFinances],
      ["/finances/etats", "États annuels", peutVoirFinances],
    ],
  },
  {
    nom: "Agents",
    onglets: [
      ["/agents", "Liste", peutVoirAgents],
      ["/agents/fiche", "Fiche", peutVoirAgents],
      ["/agents/paie", "Paie", peutVoirPaie],
      ["/agents/carte", "Carte de service", peutVoirAgents],
    ],
  },
  {
    nom: "Contrôle",
    onglets: [
      ["/controle", "Contrôle", peutVoirControle],
      ["/controle/seuil", "Au-dessus du seuil", peutVoirControle],
    ],
  },
  {
    nom: "Projets",
    onglets: [
      ["/projets", "Projets", peutVoirProjets],
      ["/projets/fiche", "Fiche d'un projet", peutVoirProjets],
    ],
  },
  {
    nom: "Bénéficiaires",
    onglets: [
      ["/beneficiaires", "Bénéficiaires", peutVoirChiffresSociaux],
      ["/beneficiaires/fiche", "Fiche", peutVoirBeneficiaires],
      ["/beneficiaires/aide", "Aide", peutVoirBeneficiaires],
      ["/beneficiaires/accompagnement", "Accompagnement", peutVoirBeneficiaires],
      ["/beneficiaires/dossiers", "Enfants et familles", peutVoirDossiersSensibles],
      ["/beneficiaires/formations", "Formations", peutVoirBeneficiaires],
      ["/beneficiaires/rapports", "Rapports", peutVoirChiffresSociaux],
    ],
  },
  {
    nom: "Conseil",
    onglets: [
      ["/conseil", "PV et actes", peutVoirActes],
      ["/conseil/decisions", "Décisions à valider", peutVoirActes],
      ["/conseil/delegation", "Délégation", peutVoirConseil],
    ],
  },
  {
    nom: "Courrier",
    onglets: [
      ["/courrier", "Courrier", peutVoirCourrier],
      ["/courrier/archives", "Archives", peutVoirCourrier],
    ],
  },
  {
    nom: "Dons",
    onglets: [
      ["/dons", "Registre", peutVoirDons],
      ["/dons/nouveau", "Nouveau don", peutTenirDons],
      ["/dons/donateur", "Donateur", peutVoirDons],
      ["/dons/recu", "Reçu", peutVoirDons],
    ],
  },
  {
    nom: "Inventaire",
    onglets: [
      ["/inventaire", "Biens", peutVoirInventaire],
      ["/inventaire/bien", "Fiche et sortie", peutVoirInventaire],
      ["/inventaire/etiquettes", "Étiquettes", peutTenirInventaire],
    ],
  },
  { nom: "Messagerie", onglets: [["/messages", "Messages"], ["/forum", "Forum"]] },
  { nom: "Mon compte", onglets: [["/refusees", "Saisies refusées"], ["/compte", "Mon compte"]] },
];

/** Sur téléphone, chaque groupe d'écrans a sa propre barre du bas. */
const BARRES = [["/tableau", "/finances", "/agents", "/messages", "/forum"], ["/projets", "/beneficiaires", "/conseil", "/courrier", "/controle"], ["/dons", "/inventaire", "/communication"]];
const barreDe = (chemin: string) => BARRES.findIndex((b) => b.some((a) => chemin === a || chemin.startsWith(`${a}/`)));

export const ongletsDe = (chemin: string, u: Utilisateur) =>
  GROUPES.find((g) => g.onglets.some(([a]) => a === chemin))?.onglets.filter(([, , ouvert]) => !ouvert || ouvert(u)) ?? [];

/** Premier écran des paramètres ouvert à cette personne. */
export const entreeDesParametres = (u: Utilisateur): string | undefined => ongletsDe("/parametres", u)[0]?.[0];

function useMenu() {
  const { utilisateur: u } = useMagasin();
  return [
    { a: "/", court: "Accueil", long: "Accueil", visible: true, trace: <path d="M3 11 12 4l9 7M5 10v10h14V10" /> },
    { a: "/membres", court: "Membres", long: "Membres", visible: peutVoirMembres(u), trace: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6" /></> },
    { a: "/adhesion", court: "Adhésion", long: "Nouvelle adhésion", visible: peutEditerFiches(u), trace: <path d="M12 5v14M5 12h14" /> },
    { a: "/encaisser", court: "Encaisser", long: "Encaisser", visible: peutEncaisser(u, aujourdhui()), trace: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="3" /></> },
    { a: "/cotisations", court: "Retards", long: "Cotisations et retards", visible: peutVoirMembres(u), trace: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> },
    { a: "/versements", court: "Versements", long: "Versements", visible: peutVoirMembres(u), trace: null },
    { a: "/souches", court: "Souches", long: "Souches", visible: peutVoirSouches(u), trace: null },
    { a: "/cartes", court: "Cartes", long: "Cartes de membre", visible: peutVoirCartes(u), trace: null },
    { a: "/tableau", court: "Bord", long: "Tableau de bord", visible: partieDuTableau(u) !== null, trace: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /> },
    { a: "/finances", court: "Finances", long: "Finances", visible: peutVoirFinances(u), trace: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="3" /></> },
    { a: "/agents", court: "Agents", long: "Agents", visible: peutVoirAgents(u), trace: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-5 4-7 8-7s8 2 8 7" /></> },
    { a: "/projets", court: "Projets", long: "Projets", visible: peutVoirProjets(u), trace: <path d="M3 7h7l2 2h9v10H3z" /> },
    { a: "/beneficiaires", court: "Bénéf.", long: "Bénéficiaires", visible: peutVoirChiffresSociaux(u), trace: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6" /></> },
    { a: "/conseil", court: "Conseil", long: "Conseil", visible: peutVoirActes(u), trace: <path d="M3 10h18M5 10v9M10 10v9M14 10v9M19 10v9M3 20h18M12 3l9 5H3z" /> },
    { a: "/courrier", court: "Courrier", long: "Courrier et archives", visible: peutVoirCourrier(u), trace: <path d="M3 6h18v12H3zM3 7l9 6 9-6" /> },
    { a: "/dons", court: "Dons", long: "Dons", visible: peutVoirDons(u), trace: <path d="M4 10h16v10H4zM3 6h18v4H3zM12 6v14M12 6c-3 0-5-1-5-2.5S10 2 12 6c2-4 5-4 5-2.5S15 6 12 6" /> },
    { a: "/inventaire", court: "Inventaire", long: "Inventaire", visible: peutVoirInventaire(u), trace: <path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" /> },
    { a: "/communication", court: "Envois", long: "Communication", visible: peutVoirEnvois(u), trace: <path d="M4 10v4h3l8 5V5l-8 5zM18 9c1 2 1 4 0 6" /> },
    { a: "/controle", court: "Contrôle", long: "Contrôle", visible: peutVoirControle(u), trace: <path d="M4 12l5 5L20 6" /> },
    { a: "/messages", court: "Messages", long: "Messages", visible: true, trace: <path d="M4 5h16v11H9l-5 4z" /> },
    { a: entreeDesParametres(u) ?? "", court: "Paramètres", long: "Paramètres", visible: !!entreeDesParametres(u), trace: null },
    { a: "/compte", court: "Compte", long: "Mon compte", visible: true, trace: null },
  ].filter((x) => x.visible);
}

/** Nombre d'éléments en attente. Rien à zéro. */
export const Badge = ({ n }: { n: number }) => (n > 0 ? <span className="badge" aria-label={`${n} en attente`}>{texteDuBadge(n)}</span> : null);

/** Nombre à montrer pour un écran du menu. `bas` : la barre du téléphone réunit les cotisations et porte le total sur l'accueil. */
export function useBadges(): (a: string, bas?: boolean) => number {
  const { taches, nonLus } = useTaches();
  const n = badges(taches);
  return (a, bas = false) => (a === "/messages" ? nonLus : bas && a === "/" ? totalDesTaches(taches) : bas && a === FAMILLE[0] ? FAMILLE.reduce((t, x) => t + (n[x] ?? 0), 0) : n[a] ?? 0);
}

/** La barre du bas tient quatre entrées ; les autres sont derrière « Menu ». L'écran en cours y est toujours. */
const DANS_LA_BARRE = 4;
function entreesDeLaBarre<T>(entrees: T[], courante: (x: T) => boolean): T[] {
  const debut = entrees.slice(0, DANS_LA_BARRE), suite = entrees.slice(DANS_LA_BARRE).find(courante);
  return suite ? [...debut.slice(0, -1), suite] : debut;
}

/** Sur téléphone, la liste complète des écrans ouverts à la personne. */
function MenuComplet({ fermer, children }: { fermer: () => void; children: ReactNode }) {
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    bouton.current?.focus();
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    addEventListener("keydown", touche);
    return () => { removeEventListener("keydown", touche); avant?.focus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="menu-complet" role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) fermer(); }}>
      <div className="row" style={{ justifyContent: "space-between" }}><h2>Menu</h2><button type="button" className="chip" ref={bouton} onClick={fermer}>Fermer</button></div>
      <nav className="liste-menu" aria-label="Tous les écrans">{children}</nav>
    </div>
  );
}

export function PastilleSynchro() {
  const { enLigne, saisies } = useMagasin();
  const n = saisies.filter((s) => s.etat === "attente").length;
  const texte = enLigne ? (n ? `En ligne · ${n} en attente` : "En ligne · synchronisé") : `Hors ligne · ${n} en attente`;
  return <span className={`sync ${enLigne && !n ? "ok" : "warn"}`}>{texte}</span>;
}

export function Coquille({ titre, chemin, synchro = true, children }: { titre: string; chemin: string; synchro?: boolean; children: ReactNode }) {
  const menu = useMenu();
  const { saisies, utilisateur } = useMagasin();
  const badge = useBadges();
  // Un profil qui n'a aucune liste à chercher n'a pas la barre.
  const cherche = genresPour(utilisateur).length > 0;
  const demandee = useRecherche();
  const recherche = cherche ? demandee : null;
  const famille = FAMILLE.includes(chemin);
  const groupe = GROUPES.find((g) => g.onglets.some(([a]) => a === chemin));
  const onglets = ongletsDe(chemin, utilisateur);
  const actif = (a: string) => a === chemin || (a === "/membres" && ["/import", "/fiche", "/modifier-fiche", "/fiche-adhesion"].includes(chemin)) || onglets.some(([o]) => o === a);

  const [menuOuvert, setMenuOuvert] = useState(false);
  const principal = useRef<HTMLElement>(null), barreDOnglets = useRef<HTMLElement>(null);
  const nomDeLEcran = recherche === null ? titre : "Recherche";
  useEffect(() => {
    document.title = `${nomDeLEcran} · Hub FGO`;
    return () => { document.title = "Hub FGO"; };
  }, [nomDeLEcran]);
  // Sur téléphone, les onglets défilent de côté : celui de l'écran ouvert est amené dans la vue.
  useEffect(() => {
    const b = barreDOnglets.current, actuel = b?.querySelector<HTMLElement>(".on");
    if (b && actuel) b.scrollLeft = actuel.offsetLeft - b.offsetLeft - 40;
  }, [chemin]);
  const estCourante = (x: { a: string }) => actif(x.a) || (famille && x.a === FAMILLE[0]);
  const duBas = menu.filter((x) => x.trace && (x.a === "/" || barreDe(x.a) === barreDe(chemin)));
  const barre = entreesDeLaBarre(duBas, estCourante);
  const caches = duBas.filter((x) => !barre.includes(x)).reduce((t, x) => t + badge(x.a, true), 0);

  async function quitter() {
    if (peutVoirDossiersSensibles(utilisateur)) {
      const perdues = await envoyerAvantDeSortir(utilisateur.uid);
      if (perdues && !confirm(`${perdues} saisie(s) n'ont pas pu être envoyées. La copie gardée sur cet appareil s'efface à la déconnexion : elles seront perdues. Se déconnecter ?`)) return;
      return seDeconnecter(utilisateur.uid);
    }
    const n = saisies.filter((s) => s.etat === "attente").length;
    if (n && !confirm(`${n} saisie(s) n'ont pas encore été envoyées. Elles partiront à votre prochaine connexion sur cet appareil. Se déconnecter ?`)) return;
    await seDeconnecter();
  }

  return (
    <div className="r">
      <a className="saut" href="#contenu" onClick={(e) => { e.preventDefault(); (principal.current ?? document.querySelector("main"))?.focus(); }}>Aller au contenu</a>
      <div className="cadre">
        <nav className="side" aria-label="Menu principal">
          <div className="enseigne">
            <span><Logo /></span>
            <strong>Hub FGO<small>Plateforme cloud de gestion de la Fondation Georges Okanda</small></strong>
          </div>
          {menu.map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={actif(x.a) ? "cur" : ""}>{x.long}<Badge n={badge(x.a)} /></Lien>)}
          <button type="button" onClick={quitter}>Se déconnecter</button>
        </nav>
        <div className="page">
          <header className="top">
            <Logo alt="Fondation Georges Okanda" className="mobile" />
            <div><span className="mobile marque">Hub FGO</span><h1>{nomDeLEcran}</h1></div>
            {synchro && <PastilleSynchro />}
            <span className="mobile quitter"><Lien a="/compte" className="chip" courant={chemin === "/compte"}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" role="img" aria-label="Mon compte"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-5 4-7 8-7s8 2 8 7" /></svg></Lien></span>
          </header>
          {cherche && <BarreDeRecherche key={recherche} depart={recherche ?? ""} />}
          {recherche !== null && <Resultats texte={recherche} />}
          <main className="contenu" ref={recherche === null ? principal : undefined} tabIndex={-1} style={recherche === null ? undefined : { display: "none" }}>
            {famille && <nav className="onglets" aria-label="Cotisations et cartes">{menu.filter((x) => FAMILLE.includes(x.a)).map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={x.a === chemin ? "on" : ""}>{x.court}<Badge n={badge(x.a)} /></Lien>)}</nav>}
            {groupe && onglets.length > 1 && <nav className="onglets fixes" ref={barreDOnglets} aria-label={groupe.nom}>{onglets.map(([a, t]) => <Lien key={a} a={a} courant={a === chemin} className={a === chemin ? "on" : ""}>{t}</Lien>)}</nav>}
            <BandeAssistance />
            <Annonce />
            {children}
          </main>
        </div>
      </div>
      <Mention />
      <nav className="bnav" aria-label="Menu principal">
        {barre.map((x) => (
          <Lien key={x.a} a={x.a} courant={x.a === chemin} className={estCourante(x) ? "cur" : ""}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{x.trace}</svg>
            {x.a === FAMILLE[0] ? "Cotisations" : x.court}
            <Badge n={badge(x.a, true)} />
          </Lien>
        ))}
        <button type="button" aria-haspopup="dialog" aria-expanded={menuOuvert} onClick={() => setMenuOuvert(true)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          Menu
          <Badge n={caches} />
        </button>
      </nav>
      {menuOuvert && (
        <MenuComplet fermer={() => setMenuOuvert(false)}>
          {menu.map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={actif(x.a) ? "cur" : ""}>{x.long}<Badge n={badge(x.a)} /></Lien>)}
          <button type="button" onClick={quitter}>Se déconnecter</button>
        </MenuComplet>
      )}
      <BoutonAide page={titre} role={utilisateur.role} barre />
    </div>
  );
}
