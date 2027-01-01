/** Fichier CSV lisible par un tableur réglé en français. */
export function enTableurCsv(entetes: string[], lignes: (string | number)[][]): string {
  const cellule = (x: string | number) => {
    if (typeof x === "number") return String(x).replace(".", ",");
    // Un texte qui commence comme une formule serait exécuté par le tableur.
    const t = /^[=+\-@\t\r]/.test(x) ? `'${x}` : x;
    return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return "\uFEFF" + [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");
}
