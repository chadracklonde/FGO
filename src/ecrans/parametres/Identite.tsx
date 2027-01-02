import { useState } from "react";
import { useAction } from "../../composants/action";
import { useNumeroDAide } from "../../composants/Aide";
import { SITE } from "../../composants/CodeQr";
import { Logo } from "../../composants/Logo";
import { numeroDAide } from "../../domaine/aide";
import { estEnService, fonctionComplete, type Association } from "../../domaine/association";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutRegler } from "../../domaine/roles";
import { reduireImage } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerAssociation } from "../../donnees/parametres";
import { enregistrerParametre } from "../../donnees/reglages";
import { Cadre } from "./Cadre";

export const Identite = () => <Cadre titre="Identité et signataires" chemin="/parametres">{() => <Formulaire />}</Cadre>;

const CHAMPS = [["nom", "Nom", "text"], ["sousTitre", "Sigle et direction, imprimés sous le nom", "text"], ["lieu", "Ville où les documents sont établis", "text"], ["adresse", "Adresse", "text"], ["telephone", "Téléphone", "tel"], ["email", "E-mail", "email"]] as const;

function Formulaire() {
  const { association, utilisateur: u } = useMagasin();
  // Seuls les champs touchés sont gardés ici : le reste suit ce qui arrive du serveur.
  const [f, setF] = useState<Partial<Association>>({});
  // Le numéro d'assistance s'enregistre à part : la page de connexion le lit aussi.
  const aide = useNumeroDAide();
  const [numero, setNumero] = useState<string | null>(null);
  const [nouveau, setNouveau] = useState({ nom: "", fonction: "" });
  const { lancer, attente, avis, refuser, effacer } = useAction();
  const a = { ...association, ...f };
  const ecrit = peutRegler(u);
  const enService = estEnService(association, aujourdhui());
  const poser = (x: Partial<Association>) => { setF({ ...f, ...x }); effacer(); };

  async function choisirLogo(fichier: File | undefined) {
    if (!fichier) return;
    try {
      poser({ logo: await reduireImage(fichier, { largeur: 400, gris: false, maxOctets: 40_000 }) });
    } catch {
      refuser("Cette image ne peut pas être lue. Choisissez un fichier PNG, JPEG ou WebP.");
    }
  }
  function ajouter() {
    if (!nouveau.nom.trim() || !nouveau.fonction.trim()) return refuser("Saisissez le nom et la fonction du signataire.");
    poser({ signataires: [...a.signataires, { nom: nouveau.nom.trim(), fonction: nouveau.fonction.trim(), interim: false }] });
    setNouveau({ nom: "", fonction: "" });
  }
  async function enregistrer() {
    if (!a.nom.trim()) return refuser("Saisissez le nom de la fondation.");
    if (nouveau.nom.trim() || nouveau.fonction.trim()) return refuser("Ajoutez le signataire saisi, ou effacez-le, avant d'enregistrer.");
    const whatsapp = numeroDAide(numero ?? aide);
    if (whatsapp === null) return refuser("Écrivez le numéro avec l'indicatif du pays, en commençant par +.");
    const change = whatsapp !== aide;
    const reussite = !change || Object.keys(f).length ? "Paramètres enregistrés. La modification est notée dans le journal." : whatsapp ? "Numéro enregistré." : "Numéro effacé : le bouton « Aide » n'est plus affiché.";
    if (await lancer(async () => {
      await enregistrerAssociation(u.uid, association, f);
      if (change) await enregistrerParametre(u.uid, "aide", { whatsapp: aide }, { whatsapp });
    }, reussite)) { setF({}); setNumero(null); }
  }

  return (
    <>
      <fieldset disabled={!ecrit} className="grille">
        <div className="card">
          <h2>Identité</h2>
          {CHAMPS.map(([k, label, type]) => <label className="f" key={k}>{label}<input type={type} value={a[k]} onChange={(e) => poser({ [k]: e.target.value })} /></label>)}
          <div className="row">
            <div className="cadre-logo"><Logo key={a.logo} variante="complet" source={a.logo} alt="Logo officiel" /></div>
            {ecrit && <span className="btn s fichier">Remplacer le logo<input type="file" accept="image/*" aria-label="Remplacer le logo" onChange={(e) => void choisirLogo(e.target.files?.[0])} /></span>}
            {ecrit && a.logo && <button type="button" className="chip" onClick={() => poser({ logo: "" })}>Reprendre le logo de l'application</button>}
          </div>
          <div className="dl"><span>Adresse de l'application (codes QR)</span><span className="coupe">{SITE}</span></div>
        </div>
        <div className="col">
          <div className="card fort">
            <h2>Mise en service</h2>
            <label className="f">Date de mise en service<input type="date" disabled={enService} value={a.miseEnService} onChange={(e) => poser({ miseEnService: e.target.value })} /></label>
            <div className={`al ${a.miseEnService ? "ok" : "warn"}`}>{a.miseEnService ? `Les membres dont l'adhésion est antérieure au ${formatDate(a.miseEnService)} sont des anciens membres.` : "Date non réglée : aucun ancien membre ne peut être enregistré."}</div>
            {enService ? <p className="note">La fondation est en service : la date ne change plus, et la remise à zéro est fermée.</p>
              : estEnService(a, aujourdhui()) ? <div className="al warn">Cette date est déjà atteinte. Une fois enregistrée, elle ne pourra plus changer et la remise à zéro sera fermée. Effacez les essais avant.</div>
                : <p className="note">À partir de cette date, la remise à zéro est fermée, une suppression se limite à quelques documents et la date ne change plus. Effacez les essais avant.</p>}
            <p className="note">Un ancien membre a une date d'adhésion antérieure à cette date. Lui seul peut avoir un montant d'adhésion différent du tarif. Réglage réservé aux administrateurs.</p>
          </div>
          <div className="card">
            <h2>Signataires</h2>
            {a.signataires.length === 0 && <p>Aucun signataire.</p>}
            {a.signataires.map((s, i) => (
              <div className="inter" key={i}>
                <span><b>{s.nom}</b><br /><span className="note">{fonctionComplete(s)}</span></span>
                <span className="row" style={{ flexWrap: "nowrap", gap: 8 }}>
                  <button type="button" className={`chip ${s.interim ? "on" : ""}`} aria-pressed={s.interim} onClick={() => poser({ signataires: a.signataires.map((x, j) => (j === i ? { ...x, interim: !x.interim } : x)) })}>a.i.</button>
                  {ecrit && <button type="button" className="chip" aria-label={`Retirer ${s.nom}`} onClick={() => poser({ signataires: a.signataires.filter((_, j) => j !== i) })}>Retirer</button>}
                </span>
              </div>
            ))}
            {ecrit && (
              <>
                <div className="g2 large">
                  <label className="f">Nom du signataire<input value={nouveau.nom} onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })} /></label>
                  <label className="f">Fonction<input value={nouveau.fonction} onChange={(e) => setNouveau({ ...nouveau, fonction: e.target.value })} /></label>
                </div>
                <button type="button" className="btn s" onClick={ajouter}>Ajouter un signataire</button>
              </>
            )}
            <p className="note">« a.i. » signale un intérim. Les images de signature et de sceau se règlent dans l'onglet Signature.</p>
          </div>
          <div className="card">
            <h2>Assistance</h2>
            <label className="f">Numéro d'assistance (WhatsApp)<input type="tel" value={numero ?? aide} placeholder="Avec l'indicatif du pays, par exemple +243…" onChange={(e) => { setNumero(e.target.value); effacer(); }} /></label>
            <p className="note">Un bouton « Aide » apparaît sur tous les écrans et sur la page de connexion. Ce numéro est visible par toute personne qui ouvre cette page. Sans numéro, il n'y a pas de bouton.</p>
          </div>
          {avis}
          {ecrit && <button type="button" className="btn" disabled={attente} onClick={() => void enregistrer()}>Enregistrer les paramètres</button>}
          {ecrit && <p className="note">Les paramètres demandent une connexion.</p>}
        </div>
      </fieldset>
    </>
  );
}
