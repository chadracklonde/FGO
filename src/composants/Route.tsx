import { useEffect, useSyncExternalStore, type ReactNode } from "react";

const abonnes = new Set<() => void>();

/** Question posée avant de quitter un écran dont la saisie n'est pas enregistrée. */
let retenue: string | null = null;
const reste = (url: string) => url.split("#")[0] === location.pathname + location.search;

/** `question` nulle : on quitte l'écran librement. La recherche, qui garde l'écran ouvert dessous, ne pose pas la question. */
export function useRetenue(question: string | null): void {
  useEffect(() => {
    if (!question) return;
    retenue = question;
    const ici = location.pathname + location.search;
    const fermer = (e: Event) => e.preventDefault();
    const retour = (e: Event) => {
      if (reste(ici) || confirm(question)) return;
      e.stopImmediatePropagation();
      history.pushState(null, "", ici);
    };
    addEventListener("beforeunload", fermer);
    addEventListener("popstate", retour, true);
    return () => {
      retenue = null;
      removeEventListener("beforeunload", fermer);
      removeEventListener("popstate", retour, true);
    };
  }, [question]);
}

let visites = 0;
/** Change à chaque lien touché, même vers l'écran déjà ouvert. Ouvrir et fermer la recherche ne compte pas. */
export const useVisite = (): number => useSyncExternalStore(suivre, () => visites);

export function aller(url: string): void {
  if (retenue && !reste(url) && !confirm(retenue)) return;
  if (!url.includes("#") && !location.hash) visites++;
  history.pushState(null, "", url);
  scrollTo(0, 0);
  abonnes.forEach((f) => f());
}

function suivre(f: () => void): () => void {
  abonnes.add(f);
  addEventListener("popstate", f);
  return () => {
    abonnes.delete(f);
    removeEventListener("popstate", f);
  };
}

/** Adresse à rouvrir après la connexion. Seul un chemin de l'application est accepté. */
export const retourInterne = (retour: string | null): string => (retour && /^\/(?![/\\])/.test(retour) ? retour : "/");

/** Chemin et paramètres de l'adresse courante. */
export function useRoute(): { chemin: string; parametres: URLSearchParams } {
  const url = useSyncExternalStore(suivre, () => location.pathname + location.search);
  const [chemin = "/", recherche] = url.split("?");
  return { chemin, parametres: new URLSearchParams(recherche) };
}

/**
 * La recherche est dans l'ancre de l'adresse : l'écran en cours reste ouvert dessous avec sa saisie,
 * et le bouton Retour revient aux résultats, puis à l'écran.
 */
export const useRecherche = (): string | null => new URLSearchParams(useSyncExternalStore(suivre, () => location.hash).slice(1)).get("recherche");
export const lancerRecherche = (texte: string): void => aller(`${location.pathname}${location.search}#${new URLSearchParams({ recherche: texte })}`);
export const fermerRecherche = (): void => aller(location.pathname + location.search);

export function Lien({ a, className, courant, titre, children }: { a: string; titre?: string; className?: string; courant?: boolean; children: ReactNode }) {
  return (
    <a
      href={a}
      className={className}
      aria-label={titre}
      aria-current={courant ? "page" : undefined}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        aller(a);
      }}
    >
      {children}
    </a>
  );
}
