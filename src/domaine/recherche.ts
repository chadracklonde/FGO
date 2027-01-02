import type { StatutCotisation } from "./cotisant";
import { nomComplet, numeroDeFiche, type Membre } from "./membre";

export const simplifier = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Même nom, quels que soient l'ordre, les accents et un prénom ou un postnom en plus. */
export function memePersonne(a: string, b: string): boolean {
  const mots = (t: string) => simplifier(t).split(/[^a-z0-9]+/).filter(Boolean);
  const x = mots(a), y = mots(b);
  return x.length > 0 && y.length > 0 && (x.every((m) => y.includes(m)) || y.every((m) => x.includes(m)));
}

/** Numéro saisi avec ou sans indicatif, avec ou sans le 0 de départ. `mini` : chiffres à partir desquels on compare. */
export function telephoneContient(telephone: string, texte: string, mini = 3): boolean {
  const chiffres = texte.replace(/[\s+.()-]/g, "");
  if (!/^\d+$/.test(chiffres) || chiffres.length < mini) return false;
  return telephone.replace(/\D/g, "").includes(chiffres.replace(/^(00)?243(?=\d{9}$)|^0(?=[1-9])/, ""));
}

export interface Filtres {
  texte: string;
  categorieId: string;
  situation: string;
  statut: string;
  cotisation: "" | StatutCotisation["cle"];
}

/** Nom (accents indifférents), numéro ou téléphone. */
export function correspond(m: Membre, recherche: string): boolean {
  const texte = simplifier(`${nomComplet(m)} ${numeroDeFiche(m)}`);
  return telephoneContient(m.telephone, recherche) || simplifier(recherche).split(/\s+/).filter(Boolean).every((x) => texte.includes(x));
}

/** Cherche par nom, numéro ou téléphone, puis applique les filtres. */
export function filtrerMembres<T extends { m: Membre; categorieId: string; cotisation: StatutCotisation }>(liste: T[], f: Filtres): T[] {
  return liste.filter(({ m, categorieId, cotisation }) =>
    correspond(m, f.texte) &&
    (!f.categorieId || categorieId === f.categorieId) &&
    (!f.situation || m.situations.includes(f.situation)) &&
    (!f.statut || m.statut === f.statut) &&
    (!f.cotisation || cotisation.cle === f.cotisation));
}
