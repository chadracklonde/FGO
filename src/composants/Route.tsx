import { useSyncExternalStore, type ReactNode } from "react";

const abonnes = new Set<() => void>();

export function aller(url: string): void {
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
