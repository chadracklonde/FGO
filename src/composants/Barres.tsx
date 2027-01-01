import { nomLong, nomCourt } from "../domaine/mois";
import type { Mois } from "../domaine/types";

const entier = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ");

/** Échelle ronde de trois à cinq graduations. */
export function graduations(max: number): number[] {
  const brut = Math.max(max, 1) / 4;
  const dizaine = 10 ** Math.floor(Math.log10(brut));
  const pas = Math.max(1, [1, 2, 5, 10].map((x) => x * dizaine).find((x) => x >= brut)!);
  return Array.from({ length: Math.ceil(Math.max(max, 1) / pas) + 1 }, (_, i) => i * pas);
}

/** Diagramme en barres sur douze mois. Chaque barre donne sa valeur au survol ; `titre` décrit le tout aux lecteurs d'écran. */
export function Barres({ mois, series, titre, unite = "" }: { mois: Mois[]; series: { nom: string; couleur: string; valeurs: number[] }[]; titre: string; unite?: string }) {
  const traits = graduations(Math.max(...series.flatMap((s) => s.valeurs)));
  const sommet = traits.at(-1)!;
  const dessin = (W: number, H: number, classe: string) => {
    const [L, B, T] = [44, 22, 10];
    const y = (v: number) => H - B - (Math.max(0, v) * (H - B - T)) / sommet;
    const g = (W - L) / mois.length;
    const b = (g - 6) / series.length;
    return (
      <svg className={classe} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titre}>
        {traits.map((v) => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="#e1e9e7" /><text x={L - 6} y={y(v) + 4} fontSize="11" fill="#46616b" textAnchor="end">{entier(v)}</text></g>)}
        {mois.map((m, i) => (
          <g key={m}>
            {series.map((s, j) => <rect key={s.nom} x={L + i * g + 3 + j * b} y={y(s.valeurs[i]!)} width={Math.max(1, b - 1.5)} height={H - B - y(s.valeurs[i]!)} rx="2" fill={s.couleur}><title>{`${series.length > 1 ? `${s.nom}, ` : ""}${nomLong(m)} : ${entier(s.valeurs[i]!)}${unite}`}</title></rect>)}
            <text x={L + i * g + g / 2} y={H - 6} fontSize="11" fill="#46616b" textAnchor="middle">{W < 500 ? nomCourt(m)[0]!.toUpperCase() : nomCourt(m)}</text>
          </g>
        ))}
      </svg>
    );
  };
  return <>{dessin(340, 190, "barres etroit")}{dessin(1000, 220, "barres")}</>;
}
