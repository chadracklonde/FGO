import { useSyncExternalStore, type ReactNode } from "react";

const abonnes = new Set<() => void>();

export function aller(url: string): void {
  history.pushState(null, "", url);
  scrollTo(0, 0);
  abonnes.forEach((f) => f());
}

/** Chemin et paramètres de l'adresse courante. */
export function useRoute(): { chemin: string; parametres: URLSearchParams } {
  const url = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      addEventListener("popstate", f);
      return () => {
        abonnes.delete(f);
        removeEventListener("popstate", f);
      };
    },
    () => location.pathname + location.search,
  );
  const [chemin = "/", recherche] = url.split("?");
  return { chemin, parametres: new URLSearchParams(recherche) };
}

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
