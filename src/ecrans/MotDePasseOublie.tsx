import { useState, type FormEvent } from "react";
import { BoutonAide } from "../composants/Aide";
import { Logo } from "../composants/Logo";
import { Mention } from "../composants/Mention";
import { Lien, retourInterne, useRoute } from "../composants/Route";
import { adresseValide, ERREUR_ADRESSE, EXEMPLE_ADRESSE } from "../donnees/adresse";
import { envoyerLien } from "../donnees/compte";

export function MotDePasseOublie() {
  const { parametres } = useRoute();
  const [mail, setMail] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoye, setEnvoye] = useState("");
  const [attente, setAttente] = useState(false);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    const adresse = mail.trim();
    setEnvoye("");
    if (!adresseValide(adresse)) return setErreur(ERREUR_ADRESSE);
    setErreur("");
    setAttente(true);
    try {
      await envoyerLien(adresse);
      setEnvoye(adresse);
    } catch (err) {
      setErreur((err as Error).message);
    }
    setAttente(false);
  }

  return (
    <div className="r">
      <main className="seul">
        <form className="card" style={{ padding: 22 }} onSubmit={envoyer} noValidate>
          <Logo variante="complet" alt="Fondation Georges Okanda" className="grand" />
          <h1>Mot de passe oublié</h1>
          <p className="note">Saisissez votre adresse de la fondation. Un lien pour choisir un nouveau mot de passe y sera envoyé.</p>
          <label className="f">Adresse de la fondation<input type="email" autoComplete="username" value={mail} placeholder={EXEMPLE_ADRESSE} onChange={(e) => { setMail(e.target.value); setErreur(""); setEnvoye(""); }} /></label>
          {erreur && <div className="al bad" role="alert">{erreur}</div>}
          {envoye && <div className="al ok" role="status">Si un compte existe pour {envoye}, un e-mail vient d'être envoyé. Vérifiez la boîte.</div>}
          <button type="submit" className="btn" disabled={attente}>Envoyer le lien</button>
          <Lien a={retourInterne(parametres.get("retour"))} className="lien">Retour à la connexion</Lien>
          <p className="note">Cette opération demande internet. Les comptes sont créés par l'administrateur technique.</p>
        </form>
      </main>
      <Mention />
      <BoutonAide page="Mot de passe oublié" />
    </div>
  );
}
