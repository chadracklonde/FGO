/** Lettres de la série suivante : A, B, … Z, AA, AB… */
export function serieSuivante(dernier: string | null): string {
  if (!dernier) return "A";
  const fin = dernier.at(-1)!;
  const debut = dernier.slice(0, -1);
  return fin === "Z" ? serieSuivante(debut || null) + "A" : debut + String.fromCharCode(fin.charCodeAt(0) + 1);
}

export const formatNumero = (serie: string, n: number): string => `${serie}-${String(n).padStart(6, "0")}`;
