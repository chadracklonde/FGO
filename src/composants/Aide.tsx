import { doc, onSnapshot } from "firebase/firestore";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { lienDAide, lireAide, messageDAide, numeroDAide } from "../domaine/aide";
import type { Role } from "../domaine/roles";
import { db } from "../donnees/firebase";

const Numero = createContext("");
export const ContexteDAide = Numero.Provider;
export const useNumeroDAide = (): string => useContext(Numero);

/** Suit le numéro d'assistance, connecté ou non. Sans numéro, ou sans réponse, il n'y a pas de bouton. */
export function FournisseurDAide({ children }: { children: ReactNode }) {
  const [numero, setNumero] = useState("");
  useEffect(() => onSnapshot(doc(db, "parametres", "aide"), (s) => setNumero(lireAide(s.data())), () => {}), []);
  return <Numero value={numero}>{children}</Numero>;
}

/** Ouvre WhatsApp avec un message déjà écrit ; la personne relit, puis envoie. */
export function BoutonAide({ page, role, barre = false }: { page: string; role?: Role; barre?: boolean }) {
  const numero = numeroDAide(useNumeroDAide());
  if (!numero) return null;
  return (
    <a className={`aide ${barre ? "avecbarre" : ""}`} href={lienDAide(numero, messageDAide(page, role))} target="_blank" rel="noopener noreferrer" aria-label="Aide par WhatsApp">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-2z" /></svg>
      <span className="lib">Aide</span>
    </a>
  );
}
