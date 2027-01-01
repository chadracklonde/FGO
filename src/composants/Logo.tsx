import { useState } from "react";

const SOURCES = { complet: "/logo.png", symbole: "/symbole.png", blanc: "/symbole-blanc.png" };

/** Affiche le logo, ou le sigle « FGO » si l'image manque. */
export function Logo({ variante = "symbole", alt = "", className, source }: {
  variante?: keyof typeof SOURCES;
  alt?: string;
  className?: string;
  source?: string;
}) {
  const [manque, setManque] = useState(false);
  if (manque) return <span className={`sigle ${className ?? ""}`} role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt}>FGO</span>;
  return <img src={source || SOURCES[variante]} alt={alt} className={className} onError={() => setManque(true)} />;
}
