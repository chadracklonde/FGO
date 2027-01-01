import type { StatutCotisation } from "./cotisant";
import { nomComplet, numeroDeFiche, type Membre } from "./membre";

export const simplifier = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export interface Filtres {
  texte: string;
  categorieId: string;
  situation: string;
  statut: string;
  cotisation: "" | StatutCotisation["cle"];
}

/** Cherche par nom (accents indifférents), numéro ou téléphone, puis applique les filtres. */
export function filtrerMembres<T extends { m: Membre; categorieId: string; cotisation: StatutCotisation }>(liste: T[], f: Filtres): T[] {
  const mots = simplifier(f.texte).split(/\s+/).filter(Boolean);
  const chiffres = f.texte.replace(/[\s+]/g, "");
  return liste.filter(({ m, categorieId, cotisation }) => {
    const texte = simplifier(`${nomComplet(m)} ${numeroDeFiche(m)}`);
    const parTelephone = /^\d{3,}$/.test(chiffres) && m.telephone.replace(/\D/g, "").includes(chiffres);
    return (
      (parTelephone || mots.every((x) => texte.includes(x))) &&
      (!f.categorieId || categorieId === f.categorieId) &&
      (!f.situation || m.situations.includes(f.situation)) &&
      (!f.statut || m.statut === f.statut) &&
      (!f.cotisation || cotisation.cle === f.cotisation)
    );
  });
}
