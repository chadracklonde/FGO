import type { ReactNode } from "react";
import { aujourdhui } from "../domaine/mois";
import { ouvreSignature, partieDuTableau, peutEditerFiches, peutEncaisser, peutRegler, peutSaisirFinances, peutVoirAgents, peutVoirCartes, peutVoirFinances, peutVoirParametres, peutVoirSouches, type Utilisateur } from "../domaine/roles";
import { seDeconnecter } from "../donnees/compte";
import { useMagasin } from "../donnees/magasin";
import { BandeAssistance } from "./Assistance";
import { Logo } from "./Logo";
import { Mention } from "./Mention";
import { Lien } from "./Route";

/** Sur téléphone, ces écrans partagent une entrée du bas et se choisissent par des onglets. */
const FAMILLE = ["/cotisations", "/versements", "/souches", "/cartes"];

/** Écrans groupés sous une entrée du menu : leurs onglets s'affichent partout. */
const GROUPES: { nom: string; onglets: [chemin: string, texte: string, ouvert?: (u: Utilisateur) => boolean][] }[] = [
  {
    nom: "Paramètres",
    onglets: [
      ["/parametres", "Identité", peutVoirParametres],
      ["/parametres/categories", "Catégories", peutVoirParametres],
      ["/parametres/devises", "Devises", peutVoirParametres],
      ["/parametres/modeles", "États, paie et agents", peutRegler],
      ["/parametres/signature", "Signature", ouvreSignature],
      ["/parametres/page-publique", "Page publique", peutVoirParametres],
      ["/parametres/utilisateurs", "Utilisateurs", peutRegler],
      ["/parametres/appareils", "Appareils", peutRegler],
      ["/parametres/journal", "Journal", peutRegler],
      ["/parametres/sauvegarde", "Sauvegarde", peutRegler],
    ],
  },
  {
    nom: "Finances",
    onglets: [
      ["/finances", "Écritures", peutVoirFinances],
      ["/finances/depense", "Dépense", peutSaisirFinances],
      ["/finances/approbations", "À approuver", peutVoirFinances],
      ["/finances/caisses", "Caisses", peutVoirFinances],
      ["/finances/budget", "Budget", peutVoirFinances],
      ["/finances/etats", "États annuels", peutVoirFinances],
    ],
  },
  {
    nom: "Agents",
    onglets: [
      ["/agents", "Liste", peutVoirAgents],
      ["/agents/fiche", "Fiche", peutVoirAgents],
      ["/agents/paie", "Paie", peutVoirAgents],
      ["/agents/carte", "Carte de service", peutVoirAgents],
    ],
  },
  { nom: "Messagerie", onglets: [["/messages", "Messages"], ["/forum", "Forum"]] },
  { nom: "Mon compte", onglets: [["/refusees", "Saisies refusées"], ["/compte", "Mon compte"]] },
];

/** Sur téléphone, les écrans du deuxième lot ont leur propre barre du bas. */
const DEUXIEME_LOT = ["/tableau", "/finances", "/agents", "/messages", "/forum"];
const estDuDeuxiemeLot = (chemin: string) => DEUXIEME_LOT.some((a) => chemin === a || chemin.startsWith(`${a}/`));

const ongletsDe = (chemin: string, u: Utilisateur) =>
  GROUPES.find((g) => g.onglets.some(([a]) => a === chemin))?.onglets.filter(([, , ouvert]) => !ouvert || ouvert(u)) ?? [];

/** Premier écran des paramètres ouvert à cette personne. */
export const entreeDesParametres = (u: Utilisateur): string | undefined => ongletsDe("/parametres", u)[0]?.[0];

function useMenu() {
  const { utilisateur: u } = useMagasin();
  return [
    { a: "/", court: "Accueil", long: "Accueil", visible: true, trace: <path d="M3 11 12 4l9 7M5 10v10h14V10" /> },
    { a: "/membres", court: "Membres", long: "Membres", visible: true, trace: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6" /></> },
    { a: "/adhesion", court: "Adhésion", long: "Nouvelle adhésion", visible: peutEditerFiches(u), trace: <path d="M12 5v14M5 12h14" /> },
    { a: "/encaisser", court: "Encaisser", long: "Encaisser", visible: peutEncaisser(u, aujourdhui()), trace: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="3" /></> },
    { a: "/cotisations", court: "Retards", long: "Cotisations et retards", visible: true, trace: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> },
    { a: "/versements", court: "Versements", long: "Versements", visible: true, trace: null },
    { a: "/souches", court: "Souches", long: "Souches", visible: peutVoirSouches(u), trace: null },
    { a: "/cartes", court: "Cartes", long: "Cartes de membre", visible: peutVoirCartes(u), trace: null },
    { a: "/tableau", court: "Bord", long: "Tableau de bord", visible: partieDuTableau(u) !== null, trace: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /> },
    { a: "/finances", court: "Finances", long: "Finances", visible: peutVoirFinances(u), trace: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="3" /></> },
    { a: "/agents", court: "Agents", long: "Agents", visible: peutVoirAgents(u), trace: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-5 4-7 8-7s8 2 8 7" /></> },
    { a: "/messages", court: "Messages", long: "Messages", visible: true, trace: <path d="M4 5h16v11H9l-5 4z" /> },
    { a: entreeDesParametres(u) ?? "", court: "Paramètres", long: "Paramètres", visible: !!entreeDesParametres(u), trace: null },
    { a: "/compte", court: "Compte", long: "Mon compte", visible: true, trace: null },
  ].filter((x) => x.visible);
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
  const famille = FAMILLE.includes(chemin);
  const groupe = GROUPES.find((g) => g.onglets.some(([a]) => a === chemin));
  const onglets = ongletsDe(chemin, utilisateur);
  const actif = (a: string) => a === chemin || (a === "/membres" && ["/import", "/fiche", "/modifier-fiche", "/fiche-adhesion"].includes(chemin)) || onglets.some(([o]) => o === a);

  async function quitter() {
    const n = saisies.filter((s) => s.etat === "attente").length;
    if (n && !confirm(`${n} saisie(s) n'ont pas encore été envoyées. Elles partiront à votre prochaine connexion sur cet appareil. Se déconnecter ?`)) return;
    await seDeconnecter();
  }

  return (
    <div className="r">
      <div className="cadre">
        <nav className="side" aria-label="Menu principal">
          <div className="enseigne">
            <span><Logo /></span>
            <strong>Fondation<br />Georges Okanda</strong>
          </div>
          {menu.map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={actif(x.a) ? "cur" : ""}>{x.long}</Lien>)}
          <button type="button" onClick={quitter}>Se déconnecter</button>
        </nav>
        <div className="page">
          <header className="top">
            <Logo alt="Fondation Georges Okanda" className="mobile" />
            <h1>{titre}</h1>
            {synchro && <PastilleSynchro />}
            <span className="mobile quitter"><Lien a="/compte" className="chip" courant={chemin === "/compte"}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" role="img" aria-label="Mon compte"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-5 4-7 8-7s8 2 8 7" /></svg></Lien></span>
          </header>
          <main className="contenu">
            {famille && <nav className="onglets" aria-label="Cotisations et cartes">{menu.filter((x) => FAMILLE.includes(x.a)).map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={x.a === chemin ? "on" : ""}>{x.court}</Lien>)}</nav>}
            {groupe && onglets.length > 1 && <nav className="onglets fixes" aria-label={groupe.nom}>{onglets.map(([a, t]) => <Lien key={a} a={a} courant={a === chemin} className={a === chemin ? "on" : ""}>{t}</Lien>)}</nav>}
            <BandeAssistance />
            {children}
          </main>
        </div>
      </div>
      <Mention />
      <nav className="bnav" aria-label="Menu principal">
        {menu.filter((x) => x.trace && (x.a === "/" || estDuDeuxiemeLot(x.a) === estDuDeuxiemeLot(chemin))).map((x) => (
          <Lien key={x.a} a={x.a} courant={x.a === chemin} className={actif(x.a) || (famille && x.a === FAMILLE[0]) ? "cur" : ""}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{x.trace}</svg>
            {x.a === FAMILLE[0] ? "Cotisations" : x.court}
          </Lien>
        ))}
      </nav>
    </div>
  );
}
