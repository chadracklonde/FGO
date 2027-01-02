import { useState, type FormEvent } from "react";
import { Coquille, entreeDesParametres } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { formatDate, formatInstant } from "../domaine/mois";
import { LIBELLES, peutVoirDossiersSensibles } from "../domaine/roles";
import { changerMotDePasse, envoyerAvantDeSortir, seDeconnecter } from "../donnees/compte";
import { useMagasin } from "../donnees/magasin";

const VIDE = { actuel: "", nouveau: "", confirmation: "" };

export function Compte() {
  const { utilisateur: u, serie, derniereSynchro, saisies } = useMagasin();
  const [f, setF] = useState(VIDE);
  const [message, setMessage] = useState<{ cls: string; texte: string } | null>(null);
  const [attente, setAttente] = useState(false);
  const [alerte, setAlerte] = useState(false);
  const n = saisies.filter((s) => s.etat === "attente").length;

  // Pour qui suit les enfants et les familles, la copie gardée sur l'appareil disparaît à la déconnexion.
  const efface = peutVoirDossiersSensibles(u);
  async function sortir() {
    if (efface ? await envoyerAvantDeSortir(u.uid) : n) return setAlerte(true);
    await seDeconnecter(efface ? u.uid : undefined);
  }

  async function changer(e: FormEvent) {
    e.preventDefault();
    const erreur = !f.actuel ? "Saisissez le mot de passe actuel." : f.nouveau.length < 8 ? "Le nouveau mot de passe est trop court." : f.nouveau !== f.confirmation ? "Les deux nouveaux mots de passe diffèrent." : "";
    if (erreur) return setMessage({ cls: "bad", texte: erreur });
    setAttente(true);
    try {
      await changerMotDePasse(f.actuel, f.nouveau);
      setF(VIDE);
      setMessage({ cls: "ok", texte: "Mot de passe changé." });
    } catch (err) {
      setMessage({ cls: "bad", texte: (err as Error).message });
    }
    setAttente(false);
  }
  const champ = (k: keyof typeof VIDE, label: string) => (
    <label className="f">{label}<input type="password" autoComplete={k === "actuel" ? "current-password" : "new-password"} value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setMessage(null); }} /></label>
  );

  return (
    <Coquille titre="Mon compte" chemin="/compte">
      <div className="grille">
        <div className="card">
          <h2>{u.nom}</h2>
          <div>
            <div className="dl"><span>Adresse</span><span className="coupe">{u.email}</span></div>
            <div className="dl"><span>Rôle</span><span>{LIBELLES[u.role]}</span></div>
            {u.remplacantJusquau && <div className="dl"><span>Remplaçant du comptable</span><span className="num">jusqu'au {formatDate(u.remplacantJusquau)}</span></div>}
            <div className="dl"><span>Appareil</span><span>{serie ? `Série ${serie}` : "Sans série de numéros"}</span></div>
            <div className="dl"><span>Dernière synchronisation</span><span className="num">{derniereSynchro ? formatInstant(derniereSynchro) : "jamais"}</span></div>
          </div>
          {entreeDesParametres(u) && <Lien a={entreeDesParametres(u)!} className="btn s">Ouvrir les paramètres</Lien>}
          <p className="note">Le rôle est attribué par l'administrateur technique. Chaque appareil est personnel.</p>
        </div>
        <div className="col">
          <form className="card" onSubmit={changer} noValidate>
            <h2>Changer le mot de passe</h2>
            {champ("actuel", "Mot de passe actuel")}
            {champ("nouveau", "Nouveau mot de passe (8 caractères au moins)")}
            {champ("confirmation", "Confirmer le nouveau mot de passe")}
            {message && <div className={`al ${message.cls}`} role={message.cls === "bad" ? "alert" : "status"}>{message.texte}</div>}
            <button type="submit" className="btn" disabled={attente}>Changer le mot de passe</button>
            <p className="note">Demande internet.</p>
          </form>
          <div className="card">
            <h2>Se déconnecter</h2>
            <p>{n ? `${n} saisie${n > 1 ? "s sont" : " est"} en attente d'envoi sur cet appareil.` : "Toutes les saisies de cet appareil sont envoyées."}</p>
            {alerte && n > 0 ? (
              <>
                <div className="al warn">{n > 1 ? "Elles n'existent" : "Elle n'existe"} que sur cet appareil. Attendez l'envoi avant de vous déconnecter.{efface && " La copie gardée ici s'efface à la déconnexion : ce qui n'est pas envoyé sera perdu."}</div>
                <button type="button" className="btn s" onClick={() => void seDeconnecter(efface ? u.uid : undefined)}>Se déconnecter quand même</button>
              </>
            ) : (
              <button type="button" className="btn s" onClick={() => void sortir()}>Se déconnecter</button>
            )}
          </div>
        </div>
      </div>
    </Coquille>
  );
}
