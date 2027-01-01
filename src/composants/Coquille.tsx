import { signOut } from "firebase/auth";
import type { ReactNode } from "react";
import { aujourdhui } from "../domaine/mois";
import { peutEditerFiches, peutEncaisser, peutVoirCartes, peutVoirSouches } from "../domaine/roles";
import { auth } from "../donnees/firebase";
import { useMagasin } from "../donnees/magasin";
import { Logo } from "./Logo";
import { Mention } from "./Mention";
import { aller, Lien } from "./Route";

/** Sur téléphone, ces écrans partagent une entrée du bas et se choisissent par des onglets. */
const FAMILLE = ["/cotisations", "/versements", "/souches", "/cartes"];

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
  const { saisies } = useMagasin();
  const famille = FAMILLE.includes(chemin);

  async function quitter() {
    const n = saisies.filter((s) => s.etat === "attente").length;
    if (n && !confirm(`${n} saisie(s) n'ont pas encore été envoyées. Elles partiront à votre prochaine connexion sur cet appareil. Se déconnecter ?`)) return;
    await signOut(auth);
    aller("/");
  }

  return (
    <div className="r">
      <div className="cadre">
        <nav className="side" aria-label="Menu principal">
          <div className="enseigne">
            <span><Logo /></span>
            <strong>Fondation<br />Georges Okanda</strong>
          </div>
          {menu.map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={x.a === chemin ? "cur" : ""}>{x.long}</Lien>)}
          <button type="button" onClick={quitter}>Se déconnecter</button>
        </nav>
        <div className="page">
          <header className="top">
            <Logo alt="Fondation Georges Okanda" className="mobile" />
            <h1>{titre}</h1>
            {synchro && <PastilleSynchro />}
            <button type="button" className="chip mobile quitter" onClick={quitter} aria-label="Se déconnecter">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" /></svg>
            </button>
          </header>
          <main className="contenu">
            {famille && <nav className="onglets" aria-label="Cotisations et cartes">{menu.filter((x) => FAMILLE.includes(x.a)).map((x) => <Lien key={x.a} a={x.a} courant={x.a === chemin} className={x.a === chemin ? "on" : ""}>{x.court}</Lien>)}</nav>}
            {children}
          </main>
        </div>
      </div>
      <Mention />
      <nav className="bnav" aria-label="Menu principal">
        {menu.filter((x) => x.trace).map((x) => (
          <Lien key={x.a} a={x.a} courant={x.a === chemin} className={x.a === chemin || (famille && x.a === FAMILLE[0]) ? "cur" : ""}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{x.trace}</svg>
            {x.a === FAMILLE[0] ? "Cotisations" : x.court}
          </Lien>
        ))}
      </nav>
    </div>
  );
}
