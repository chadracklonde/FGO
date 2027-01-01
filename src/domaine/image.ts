export interface Cadre {
  x: number;
  y: number;
  l: number;
  h: number;
}

/** Cherche la feuille claire sur un fond plus sombre. Rend toute l'image si rien ne se détache. */
export function cadrageClair(gris: Uint8Array, l: number, h: number): Cadre {
  const tout = { x: 0, y: 0, l, h };
  let min = 255;
  let max = 0;
  for (const g of gris) {
    if (g < min) min = g;
    if (g > max) max = g;
  }
  if (max - min < 60) return tout;
  const seuil = (min + max) / 2;
  const lignes = new Array<number>(h).fill(0);
  const colonnes = new Array<number>(l).fill(0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < l; x++)
      if (gris[y * l + x]! > seuil) {
        lignes[y]!++;
        colonnes[x]!++;
      }
  const bornes = (t: number[], minimum: number) => [t.findIndex((n) => n >= minimum), t.findLastIndex((n) => n >= minimum)] as const;
  const [y0, y1] = bornes(lignes, l * 0.25);
  const [x0, x1] = bornes(colonnes, h * 0.25);
  if (x0 < 0 || y0 < 0) return tout;
  const cadre = { x: x0, y: y0, l: x1 - x0 + 1, h: y1 - y0 + 1 };
  return cadre.l * cadre.h < l * h * 0.15 ? tout : cadre;
}

/** Taille réelle d'une image « data:…;base64,… ». */
export function octetsDeDonnees(url: string): number {
  const b = url.slice(url.indexOf(",") + 1);
  return (b.length * 3) / 4 - (b.endsWith("==") ? 2 : b.endsWith("=") ? 1 : 0);
}
