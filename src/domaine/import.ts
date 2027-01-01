import { lireMontant } from "./montants";

export interface LigneImportee {
  nom: string;
  montantCents: number;
  dateAdhesion: string;
}

function lireDate(t: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  const d = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : null;
}

/** Lit « nom;montant;JJ/MM/AAAA », une personne par ligne. Les montants sont en dollars. */
export function lireListe(csv: string): { lignes: LigneImportee[]; erreurs: { ligne: number; motif: string }[] } {
  const lignes: LigneImportee[] = [];
  const erreurs: { ligne: number; motif: string }[] = [];
  csv.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((texte, i) => {
    if (!texte.trim()) return;
    const [nom = "", montant = "", date = ""] = texte.split(";").map((x) => x.trim());
    const montantCents = lireMontant(montant.replace(/(usd|\$)$/i, ""), "USD");
    const dateAdhesion = lireDate(date);
    const motif = !nom ? "Nom absent" : montantCents === null ? `Montant illisible : ${montant}` : !dateAdhesion ? `Date illisible : ${date}` : null;
    if (motif) erreurs.push({ ligne: i + 1, motif });
    else lignes.push({ nom, montantCents: montantCents!, dateAdhesion: dateAdhesion! });
  });
  return { lignes, erreurs };
}
