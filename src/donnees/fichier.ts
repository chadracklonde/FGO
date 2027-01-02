import { lireCsv, type Cellule } from "../domaine/import";

/** Lit la première feuille d'un fichier Excel, ou un fichier CSV. Le lecteur Excel n'est chargé qu'à ce moment. */
export async function lireFichier(fichier: File): Promise<Cellule[][]> {
  if (/\.xlsx$/i.test(fichier.name)) {
    const { readSheet } = await import("read-excel-file/universal-single-thread");
    return (await readSheet(fichier)) as Cellule[][];
  }
  if (!/\.(xls|csv)$/i.test(fichier.name)) throw new Error("Ce fichier n'est pas un tableur. Choisissez un fichier .xlsx ou CSV.");
  if (/\.xls$/i.test(fichier.name)) throw new Error("Ancien format Excel : enregistrez la liste au format .xlsx ou CSV.");
  const octets = await fichier.arrayBuffer();
  try {
    return lireCsv(new TextDecoder("utf-8", { fatal: true }).decode(octets));
  } catch {
    // Excel sous Windows écrit souvent le CSV dans l'ancien codage.
    return lireCsv(new TextDecoder("windows-1252").decode(octets));
  }
}
