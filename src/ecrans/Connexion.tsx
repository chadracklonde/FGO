import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { useState, type FormEvent } from "react";
import { Logo } from "../composants/Logo";
import { Mention } from "../composants/Mention";
import { auth } from "../donnees/firebase";

const DOMAINE: string = import.meta.env.VITE_DOMAINE_COMPTES ?? "";

function adresseValide(mail: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) && (!DOMAINE || mail.toLowerCase().endsWith("@" + DOMAINE));
}

const MESSAGES: Record<string, string> = {
  "auth/network-request-failed": "Pas de connexion internet. La première connexion sur un appareil en demande une.",
  "auth/too-many-requests": "Trop d'essais. Attendez quelques minutes avant de recommencer.",
  "auth/user-disabled": "Ce compte est désactivé. Voyez le super admin.",
};

export function Connexion({ motif }: { motif?: string }) {
  const [mail, setMail] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  const [attente, setAttente] = useState(false);

  const erreurAdresse = DOMAINE ? `Saisissez une adresse qui finit par @${DOMAINE}.` : "Saisissez une adresse e-mail valide.";

  async function connecter(e: FormEvent) {
    e.preventDefault();
    setInfo("");
    if (!adresseValide(mail.trim())) return setErreur(erreurAdresse);
    if (mdp.length < 6) return setErreur("Le mot de passe doit avoir au moins 6 caractères.");
    setErreur("");
    setAttente(true);
    try {
      await signInWithEmailAndPassword(auth, mail.trim(), mdp);
    } catch (err) {
      setErreur(MESSAGES[(err as { code?: string }).code ?? ""] ?? "Adresse ou mot de passe incorrect.");
    } finally {
      setAttente(false);
    }
  }

  async function oublie() {
    setInfo("");
    if (!adresseValide(mail.trim())) return setErreur(erreurAdresse);
    setErreur("");
    try {
      await sendPasswordResetEmail(auth, mail.trim());
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code !== "auth/user-not-found") return setErreur(MESSAGES[code] ?? "Le lien n'a pas pu être envoyé. Réessayez plus tard.");
    }
    setInfo("Si un compte existe pour cette adresse, le lien de réinitialisation part vers sa boîte.");
  }

  return (
    <div className="r">
      <main className="connexion">
        <div className="marque">
          <Logo variante="complet" alt="Fondation Georges Okanda" />
          <p className="note">Fondation Georges Okanda asbl · Kindu</p>
        </div>
        <div className="acces">
          <div className="col">
            <form className="card" style={{ padding: 22 }} onSubmit={connecter} noValidate>
              <h1>Connexion</h1>
              {motif && <div className="al warn">{motif}</div>}
              <label className="f">
                Adresse de la fondation
                <input type="email" autoComplete="username" value={mail} onChange={(e) => { setMail(e.target.value); setErreur(""); }} />
              </label>
              <label className="f">
                Mot de passe
                <input type={voir ? "text" : "password"} autoComplete="current-password" value={mdp} onChange={(e) => { setMdp(e.target.value); setErreur(""); }} />
              </label>
              <label className="ck">
                <input type="checkbox" checked={voir} onChange={(e) => setVoir(e.target.checked)} />
                Afficher le mot de passe
              </label>
              {erreur && <div className="al bad" role="alert">{erreur}</div>}
              <button type="submit" className="btn" disabled={attente}>Se connecter</button>
              <button type="button" className="chip lien" onClick={oublie}>Mot de passe oublié</button>
              {info && <div className="al warn" role="status">{info}</div>}
            </form>
            <div className="al info">La première connexion sur un appareil demande internet. Ensuite, la saisie fonctionne hors ligne.</div>
          </div>
        </div>
      </main>
      <Mention />
    </div>
  );
}
