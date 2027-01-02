import { useEffect, useSyncExternalStore } from "react";

/** Message de réussite qui reste visible quand la fiche traitée quitte la liste, ou quand l'écran change après l'enregistrement. */
let annonce: { texte: string; ecran: string } | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());
const ecran = () => location.pathname + location.search;
const DUREE = 10_000;

/** À appeler après `aller` : le message s'affiche sur l'écran ouvert à ce moment. */
export function annoncer(texte: string): void {
  annonce = { texte, ecran: ecran() };
  prevenir();
}

export function effacerAnnonce(): void {
  annonce = null;
  prevenir();
}

export function Annonce() {
  const a = useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => annonce);
  useEffect(() => {
    if (!a) return;
    const t = setTimeout(effacerAnnonce, DUREE);
    return () => clearTimeout(t);
  }, [a]);
  if (!a || a.ecran !== ecran()) return null;
  return <div className="al ok annonce" role="status"><span>{a.texte}</span><button type="button" className="chip" onClick={effacerAnnonce}>Fermer</button></div>;
}
