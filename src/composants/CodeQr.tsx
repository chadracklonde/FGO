import { create } from "qrcode";
import { useMemo } from "react";

/** Code QR dessiné en SVG : net à l'impression et disponible hors ligne. */
export function CodeQr({ texte, taille, titre }: { texte: string; taille: number; titre: string }) {
  const { n, trace } = useMemo(() => {
    const { modules } = create(texte, { errorCorrectionLevel: "M" });
    let trace = "";
    for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) trace += `M${x} ${y}h1v1h-1z`;
    return { n: modules.size, trace };
  }, [texte]);
  return (
    <svg width={taille} height={taille} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={titre} shapeRendering="crispEdges">
      <path d={trace} fill="#06222d" />
    </svg>
  );
}

export const SITE = (import.meta.env.VITE_URL_PUBLIQUE as string | undefined) || location.origin;
export const lienRecu = (code: string) => `${SITE}/r/${code}`;
export const lienCarte = (code: string) => `${SITE}/c/${code}`;
/** Fiche d'un bien : elle demande une connexion, rien n'est public. */
export const lienBien = (id: string) => `${SITE}/inventaire/bien?bien=${id}`;
export const lienService = (code: string) => `${SITE}/s/${code}`;
