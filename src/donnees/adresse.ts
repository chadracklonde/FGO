const DOMAINE: string = import.meta.env.VITE_DOMAINE_COMPTES ?? "";

/** Seules les adresses du domaine de la fondation ouvrent un compte, si ce domaine est réglé. */
export const adresseValide = (mail: string): boolean =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) && (!DOMAINE || mail.toLowerCase().endsWith("@" + DOMAINE.toLowerCase()));

export const ERREUR_ADRESSE = DOMAINE ? `Saisissez une adresse qui finit par @${DOMAINE}.` : "Saisissez une adresse e-mail valide.";
export const EXEMPLE_ADRESSE = DOMAINE ? `nom@${DOMAINE}` : "";
