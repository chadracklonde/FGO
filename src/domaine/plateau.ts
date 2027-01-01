/** Impression directe sur le plateau « disque / carte d'identité » de l'Epson L8050 : page A4 debout, deux cartes debout côte à côte. */
export type Emplacement = "1" | "2";
export type ChoixEmplacement = Emplacement | "deux";
export interface Point { x: number; y: number }
export type Decalages = Record<Emplacement, Point>;

/** Taille de la carte debout et de la page, en mm. La page a 1 mm de moins que l'A4, pour ne jamais déborder sur une deuxième feuille. */
export const CARTE = { l: 54, h: 85.6 };
export const PAGE = { l: 210, h: 296 };

/**
 * Coin haut gauche de chaque carte, en mm depuis le coin de la feuille. Epson ne publie pas ces cotes : son guide montre seulement
 * les emplacements 1 et 2 côte à côte, debout. Ces valeurs viennent du centre des deux zones d'un modèle mis au point par essais
 * sur un L8050 (research.reignofcomputer.com, 2023), à 10 pixels par mm. Elles servent de départ et se règlent à l'écran.
 */
export const DEPART: Decalages = { "1": { x: 8.6, y: 38.5 }, "2": { x: 86, y: 38.5 } };
export const SANS_DECALAGE: Decalages = { "1": { x: 0, y: 0 }, "2": { x: 0, y: 0 } };

const dixieme = (n: number) => Math.round(n * 10) / 10;
const borner = (n: number, max: number) => Math.min(Math.max(n, 0), max);

export const emplacements = (c: ChoixEmplacement): Emplacement[] => (c === "deux" ? ["1", "2"] : [c]);

const pose = (e: Emplacement, d: Point): Point => ({
  x: dixieme(borner(DEPART[e].x + d.x, PAGE.l - CARTE.l)),
  y: dixieme(borner(DEPART[e].y + d.y, PAGE.h - CARTE.h)),
});
export const poses = (c: ChoixEmplacement, d: Decalages) => emplacements(c).map((e) => ({ e, ...pose(e, d[e]) }));

/** Le décalage enregistré est celui qui est vraiment appliqué : au bord de la feuille, il ne grandit plus. */
export function deplacer(d: Decalages, e: Emplacement, axe: keyof Point, pas: number): Decalages {
  const p = pose(e, { ...d[e], [axe]: d[e][axe] + pas });
  return { ...d, [e]: { x: dixieme(p.x - DEPART[e].x), y: dixieme(p.y - DEPART[e].y) } };
}

export function lireDecalages(texte: string | null): Decalages {
  try {
    const d = JSON.parse(texte ?? "") as Decalages;
    return (["1", "2"] as const).every((e) => Number.isFinite(d[e].x) && Number.isFinite(d[e].y)) ? { "1": { x: d["1"].x, y: d["1"].y }, "2": { x: d["2"].x, y: d["2"].y } } : SANS_DECALAGE;
  } catch {
    return SANS_DECALAGE;
  }
}
