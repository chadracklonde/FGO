import { LIBELLES, type Role } from "./roles";

/** Numéro de l'assistance, lu sans connexion : la page de connexion l'utilise aussi. */
export interface ReglageAide {
  whatsapp: string;
}
export const lireAide = (d: Record<string, unknown> | undefined): string => (typeof d?.whatsapp === "string" ? d.whatsapp : "");

/** Chiffres et « + » seulement ; vide si rien n'est saisi, null si le numéro ne peut pas ouvrir WhatsApp. */
export function numeroDAide(texte: string): string | null {
  const t = texte.replace(/[\s().-]/g, "");
  return !t || /^\+[1-9]\d{8,14}$/.test(t) ? t : null;
}

/** Message préparé : le profil et l'écran, jamais un nom ni une donnée. */
export const messageDAide = (page: string, role?: Role): string =>
  (role ? [`Bonjour, j'ai besoin d'aide sur Hub FGO.`, `Profil : ${LIBELLES[role]}.`, `Page : ${page}.`] : [`Bonjour, j'ai besoin d'aide pour me connecter à Hub FGO.`, `Page : ${page}.`]).join("\n");

export const lienDAide = (numero: string, message: string): string => `https://wa.me/${numero.slice(1)}?text=${encodeURIComponent(message)}`;
