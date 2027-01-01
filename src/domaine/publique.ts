import type { Devise } from "./types";

export interface RecuPublic {
  numero: string;
  date: string;
  montant: number;
  devise: Devise;
  annule: boolean;
}

/** Lien d'un code QR : /c/CODE pour une carte, /r/CODE pour un reçu. Un code mal formé est rendu vide. */
export function codeDuLien(chemin: string): { type: "carte" | "recu"; code: string } | null {
  const m = /^\/([cr])\/([^/]*)\/?$/.exec(chemin);
  return m && { type: m[1] === "c" ? "carte" : "recu", code: /^[0-9a-f]{32}$/.test(m[2]!) ? m[2]! : "" };
}
