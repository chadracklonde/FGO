import type { Membre } from "./membre";

export type GenreDEnvoi = "annonce" | "rappel";
export type Canal = "whatsapp" | "sms";
export const CANAUX: Record<Canal, string> = { whatsapp: "WhatsApp", sms: "SMS" };
export type GroupeDeMembres = "retard" | "actifs" | "physiques";
export const GROUPES: Record<GroupeDeMembres, string> = { retard: "Membres avec des cotisations en retard", actifs: "Tous les membres actifs", physiques: "Membres physiques" };

export interface Modele {
  genre: GenreDEnvoi;
  nom: string;
  texte: string;
}
export const MODELES: Modele[] = [
  { genre: "annonce", nom: "Réunion", texte: "Bonjour {nom}, la Fondation Georges Okanda vous invite à la réunion du … à … h, au bureau de Kindu." },
  { genre: "annonce", nom: "Information générale", texte: "Bonjour {nom}, voici une information de la Fondation Georges Okanda : " },
  { genre: "rappel", nom: "Rappel de cotisation", texte: "Bonjour {nom}, il reste {montant} de cotisations à payer à la Fondation Georges Okanda. Vous pouvez les régler au bureau. Merci." },
  { genre: "rappel", nom: "Second rappel", texte: "Bonjour {nom}, sauf erreur, {montant} de cotisations restent dus à la Fondation Georges Okanda. Si vous avez déjà payé, montrez votre reçu au bureau." },
];

/** Message préparé. `confirmes` : membres pour qui la personne a confirmé l'envoi. */
export interface Envoi {
  id: string;
  genre: GenreDEnvoi;
  modele: string;
  texte: string;
  canal: Canal;
  confirmes: string[];
  par: string;
  parNom: string;
  le: number;
}

export const remplir = (texte: string, v: { nom: string; montant: string }): string => texte.replaceAll("{nom}", () => v.nom).replaceAll("{montant}", () => v.montant);

/** `du` : le message réclame une somme ; il ne va qu'aux personnes qui la doivent. */
export const destinataires = <T extends { m: Membre; resteCents: number }>(lignes: T[], groupe: GroupeDeMembres, du: boolean): T[] =>
  lignes.filter((l) => l.m.statut === "actif" && (!(du || groupe === "retard") || l.resteCents > 0) && (groupe !== "physiques" || l.m.type === "personne"));

/** Chiffres du numéro avec l'indicatif, celui de la RDC par défaut. Null si la fiche n'a pas de numéro utilisable. */
export function numeroInternational(telephone: string): string | null {
  const t = telephone.split(/[/;,]/)[0]!.trim();
  const chiffres = t.replace(/\D/g, "");
  const n = t.startsWith("+") ? chiffres : chiffres.startsWith("00") ? chiffres.slice(2) : /^243\d{9}$/.test(chiffres) ? chiffres : `243${chiffres.replace(/^0/, "")}`;
  return /^\d{11,15}$/.test(n) ? n : null;
}

/** Forme gardée sur la fiche : « +243 810 000 001 ». Un numéro étranger ou incomplet reste comme il a été saisi. */
export function telephoneMisEnForme(telephone: string): string {
  const n = /[/;,]/.test(telephone) ? null : numeroInternational(telephone);
  const rdc = n && /^243(\d{3})(\d{3})(\d{3})$/.exec(n);
  return rdc ? `+243 ${rdc[1]} ${rdc[2]} ${rdc[3]}` : telephone.trim();
}

export const lienDEnvoi = (canal: Canal, numero: string, texte: string): string =>
  canal === "whatsapp" ? `https://wa.me/${numero}?text=${encodeURIComponent(texte)}` : `sms:+${numero}?body=${encodeURIComponent(texte)}`;

/** Un signe hors de l'alphabet des SMS (ç, ê, ô) réduit chaque SMS à 70 caractères. */
export const limiteSms = (texte: string): number => (/^[\w\s@£$¥èéùìòÇØøÅåÄÖÑÜäöñüàßÆæÉ!"#%&'()*+,\-./:;<=>?¡§¿]*$/.test(texte) ? 160 : 70);

/** Nombre de SMS facturés. Un long texte est coupé en morceaux un peu plus courts : 153 caractères, ou 67. */
export function nombreDeSms(texte: string): number {
  const limite = limiteSms(texte);
  return texte.length <= limite ? 1 : Math.ceil(texte.length / (limite === 160 ? 153 : 67));
}

const TEXTE_MAX = 1000;
export const controlerEnvoi = (texte: string): string[] => (!texte.trim() ? ["Écrivez le message."] : texte.length > TEXTE_MAX ? [`Le message dépasse ${TEXTE_MAX} caractères.`] : texte.includes("…") ? ["Complétez le texte à la place des « … »."] : []);
