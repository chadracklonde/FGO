import { signInWithEmailAndPassword } from "firebase/auth";
import { useState, type FormEvent } from "react";
import { BoutonAide } from "../composants/Aide";
import { Logo } from "../composants/Logo";
import { Mention } from "../composants/Mention";
import { Lien, useRoute } from "../composants/Route";
import { adresseValide, ERREUR_ADRESSE } from "../donnees/adresse";
import { auth } from "../donnees/firebase";

const MESSAGES: Record<string, string> = {
  "auth/network-request-failed": "Pas de connexion internet. La première connexion sur un appareil en demande une.",
  "auth/too-many-requests": "Trop d'essais. Attendez quelques minutes avant de recommencer.",
  "auth/user-disabled": "Ce compte est désactivé. Voyez l'administrateur technique.",
};

export function Connexion({ motif }: { motif?: string }) {
  // L'écran demandé, par exemple depuis un e-mail, reste dans l'adresse : il s'ouvre après la connexion.
  const { chemin, parametres } = useRoute();
  const demande = parametres.size ? `${chemin}?${parametres}` : chemin;
  const [mail, setMail] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [attente, setAttente] = useState(false);
  // Les photos ne sont pas dans le dépôt : sans elles, la page garde son fond bleu.
  const [photo, setPhoto] = useState(true);

  async function connecter(e: FormEvent) {
    e.preventDefault();
    if (!adresseValide(mail.trim())) return setErreur(ERREUR_ADRESSE);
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

  return (
    <div className="r">
      <main className="connexion">
        <div className="photo">
          {photo && (
            <picture>
              <source media="(max-width:899.98px)" srcSet="/photos/connexion-telephone.webp" />
              <img src="/photos/connexion-ordinateur.webp" alt="Des membres assis devant le portrait de Georges Okanda, au siège de la fondation" onError={() => setPhoto(false)} />
            </picture>
          )}
        </div>
        <div className="titre">
          <span className="plaque"><Logo variante="complet" alt="Fondation Georges Okanda" /></span>
          <div><h1>Hub FGO</h1><p>Plateforme cloud de gestion de la Fondation Georges Okanda</p></div>
        </div>
        <div className="acces">
          <div className="col">
            <Logo variante="complet" alt="Fondation Georges Okanda" className="embleme" />
            <form className="card" style={{ padding: 22 }} onSubmit={connecter} noValidate>
              <h2>Connexion</h2>
              {demande !== "/" && <p className="note">L'écran demandé s'ouvrira après la connexion.</p>}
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
              <Lien a={demande === "/" ? "/mot-de-passe-oublie" : `/mot-de-passe-oublie?retour=${encodeURIComponent(demande)}`} className="chip lien">Mot de passe oublié</Lien>
            </form>
            <div className="al info">La première connexion sur un appareil demande internet. Ensuite, la saisie fonctionne hors ligne.</div>
          </div>
        </div>
        <p className="chapo">Les adhésions, les cotisations, les reçus et les cartes de membre sont réunis au même endroit.</p>
        <div className="pied">
          {photo && <p className="legende">Kindu, siège de la fondation : une rencontre devant le portrait de Georges Okanda.</p>}
          <p>Accès réservé aux personnes autorisées par la fondation.</p>
        </div>
      </main>
      <Mention />
      <BoutonAide page="Connexion" />
    </div>
  );
}
