import { useRef, useState } from "react";
import { useAction } from "../../composants/action";
import { useRoute } from "../../composants/Route";
import type { Compte } from "../../domaine/administration";
import { aujourdhui } from "../../domaine/mois";
import { LIBELLES, lireRole, peutModifierCompte, peutRegler, peutVoirComptes, rolesAttribuables, type Role } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { adresseValide, ERREUR_ADRESSE, EXEMPLE_ADRESSE } from "../../donnees/adresse";
import { envoyerLien } from "../../donnees/compte";
import { useMagasin } from "../../donnees/magasin";
import { creerCompte, modifierCompte } from "../../donnees/utilisateurs";
import { nomComplet } from "../../domaine/membre";
import { numeroDAgent, type Agent } from "../../domaine/agents";
import { lierCompte } from "../../donnees/agents";
import { useAnnuaireAJour } from "../messagerie/annuaire";
import { Cadre } from "./Cadre";

export const Utilisateurs = () => <Cadre titre="Utilisateurs et rôles" chemin="/parametres/utilisateurs" ouvert={peutVoirComptes}>{() => <Comptes />}</Cadre>;

/** Membres et cotisations, finances, paramètres et comptes. */
const DROITS: Record<Role, [string, string, string]> = {
  president: ["lecture", "lecture, approbation au-dessus du seuil, budget", "seuil d'approbation, liste des comptes"],
  tresorier: ["lecture", "lecture, contrôle et observations", "aucun"],
  secretaire_general: ["lecture, validation des cartes en l'absence du Directeur exécutif", "lecture, dépenses en l'absence du Directeur exécutif ou par délégation du Président", "sa signature"],
  directeur: ["lecture, adhésions, validation des cartes et des reçus", "lecture, dépenses jusqu'au seuil, avis au-dessus", "sa signature et le sceau"],
  comptable: ["fiches en lecture, cotisations en écriture", "écriture, paiement après approbation", "aucun"],
  secretaire: ["fiches en écriture, cotisations en lecture", "aucun", "aucun"],
  charge_projets: ["aucun", "dépenses de ses projets, en lecture", "aucun"],
  chargee_genre: ["aucun", "suite des aides, en lecture", "aucun"],
  ca_lecture: ["lecture", "lecture", "aucun"],
  admin_technique: ["aucun", "aucun", "comptes, paramètres, appareils, journal, sauvegarde"],
  superadmin: ["tous les droits et la suppression, avec un motif", "tous les droits et la suppression, au nom d'une personne pour décider", "écriture"],
};

function Comptes() {
  const { utilisateur: u } = useMagasin();
  const { liste, erreur } = useListe<Compte>("utilisateurs");
  const { parametres } = useRoute();
  useAnnuaireAJour();
  const [choix, setChoix] = useState(parametres.get("compte"));
  const [nouveau, setNouveau] = useState(false);
  const fiche = useRef<HTMLDivElement>(null);
  // Sur téléphone, la fiche est sous la liste : elle est amenée dans la vue.
  const montrer = () => setTimeout(() => fiche.current?.scrollIntoView?.({ block: "start", behavior: "smooth" }));
  const comptes = [...(liste ?? [])].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const choisi = comptes.find((c) => c.id === choix) ?? comptes[0];
  return (
    <div className="grille">
      <div className="card">
        <h2>Comptes</h2>
        {erreur && <div className="al bad">La liste des comptes n'a pas pu être lue.</div>}
        {!liste && !erreur && <p>Chargement des comptes…</p>}
        {comptes.map((c) => (
          <button key={c.id} type="button" className={`ligne ${c === choisi && !nouveau ? "on" : ""}`} aria-pressed={c === choisi} onClick={() => { setChoix(c.id); setNouveau(false); montrer(); }}>
            <span><b>{c.nom}</b><br /><span className="note">{c.role ? LIBELLES[lireRole(c.role)!] : "Sans rôle"}{c.remplacantJusquau && c.remplacantJusquau >= aujourdhui() && " · remplaçant du comptable"}</span></span>
            <span className={`tag ${c.actif ? (c.role ? "ok" : "warn") : ""}`}>{c.actif ? (c.role ? "actif" : "sans accès") : "désactivé"}</span>
          </button>
        ))}
        {peutRegler(u) && <button type="button" className="btn s" onClick={() => { setNouveau(true); montrer(); }}>Créer un compte</button>}
      </div>
      <div ref={fiche} style={{ scrollMarginTop: 12 }}>{nouveau ? <Nouveau fermer={() => setNouveau(false)} /> : choisi && <Detail key={choisi.id} c={choisi} />}</div>
    </div>
  );
}

function Nouveau({ fermer }: { fermer: () => void }) {
  const { utilisateur: u } = useMagasin();
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const { lancer, attente, avis, refuser, effacer } = useAction();
  async function creer() {
    if (!nom.trim()) return refuser("Saisissez le nom de la personne.");
    if (!adresseValide(email.trim())) return refuser(ERREUR_ADRESSE);
    if (await lancer(() => creerCompte(u.uid, email.trim().toLowerCase(), nom.trim()), "Compte créé. Un e-mail permet à la personne de choisir son mot de passe. Attribuez-lui un rôle dans la liste.")) {
      setNom("");
      setEmail("");
    }
  }
  return (
    <div className="card fort">
      <h2>Nouveau compte</h2>
      <label className="f">Nom<input value={nom} onChange={(e) => { setNom(e.target.value); effacer(); }} /></label>
      <label className="f">Adresse de la fondation<input type="email" value={email} placeholder={EXEMPLE_ADRESSE} onChange={(e) => { setEmail(e.target.value); effacer(); }} /></label>
      {avis}
      <div className="row"><button type="button" className="btn" disabled={attente} onClick={() => void creer()}>Créer</button><button type="button" className="btn s" onClick={fermer}>Fermer</button></div>
      <p className="note">La boîte doit exister pour recevoir le lien du mot de passe. Un compte sans rôle n'a accès à rien.</p>
    </div>
  );
}

function Detail({ c }: { c: Compte }) {
  const { utilisateur: u } = useMagasin();
  const [f, setF] = useState<{ role?: Role | ""; remplacant?: boolean; fin?: string }>({});
  const { lancer, attente, avis, refuser, effacer } = useAction();
  const soi = c.id === u.uid;
  const modifiable = !soi && peutModifierCompte(u, c);
  const roles = rolesAttribuables(u);
  const role = f.role ?? lireRole(c.role) ?? "";
  const remplacant = role === "secretaire" && (f.remplacant ?? c.remplacantJusquau !== null);
  const fin = f.fin ?? c.remplacantJusquau ?? "";
  const droits = role ? DROITS[role] : ["aucun", "aucun", "aucun"];
  const poser = (x: typeof f) => { setF({ ...f, ...x }); effacer(); };

  async function enregistrer() {
    if (remplacant && !fin) return refuser("Choisissez la date de fin du remplacement.");
    if (await lancer(() => modifierCompte(u.uid, c, { role: role || null, remplacantJusquau: remplacant ? fin : null }), "Compte enregistré. La modification est notée dans le journal.")) setF({});
  }

  return (
    <div className="card">
      <h2>{c.nom}</h2>
      <div className="note coupe">{c.email}</div>
      <label className="f">Rôle
        <select value={role} disabled={!modifiable} onChange={(e) => poser({ role: e.target.value as Role | "", remplacant: undefined })}>
          <option value="">Sans rôle</option>
          {(Object.keys(LIBELLES) as Role[]).filter((k) => k === role || roles.includes(k)).map((k) => <option key={k} value={k}>{LIBELLES[k]}</option>)}
        </select>
      </label>
      <div>{["Membres et cotisations", "Finances", "Paramètres et comptes"].map((t, i) => <div className="dl" key={t}><span>{t}</span><span>{droits[i]}</span></div>)}</div>
      {role === "secretaire" && modifiable && (
        <div className="col" style={{ gap: 10 }}>
          <label className="ck"><input type="checkbox" checked={remplacant} onChange={(e) => poser({ remplacant: e.target.checked })} />Remplaçant du comptable (temporaire)</label>
          {remplacant && (
            <>
              <label className="f">Jusqu'au<input type="date" value={fin} onChange={(e) => poser({ fin: e.target.value })} /></label>
              <p className="note">Encaisse les cotisations et voit les recettes de ses encaissements. Il ne vérifie pas ses propres reçus.</p>
            </>
          )}
        </div>
      )}
      {modifiable && role && role !== "superadmin" && <AgentDuCompte compte={c.id} />}
      {avis}
      {soi ? <p className="note">Vous ne pouvez ni désactiver votre propre compte ni changer son rôle.</p> : !modifiable ? <p className="note">{peutRegler(u) ? "Seul un super administrateur modifie ce compte." : "Lecture seule : l'administrateur technique tient les comptes."}</p> : (
        <>
          <button type="button" className="btn" disabled={attente} onClick={() => void enregistrer()}>Enregistrer</button>
          <div className="row">
            <button type="button" className="btn s" disabled={attente} onClick={() => void lancer(() => modifierCompte(u.uid, c, { actif: !c.actif }), c.actif ? "Compte désactivé. La personne n'a plus accès aux données." : "Compte réactivé.")}>{c.actif ? "Désactiver le compte" : "Réactiver le compte"}</button>
            <button type="button" className="chip" disabled={attente} onClick={() => void lancer(() => envoyerLien(c.email), "Lien envoyé.")}>Envoyer le lien du mot de passe</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Une personne qui figure sur une liste de paie ne l'approuve pas seule : l'application doit savoir quel agent elle est. */
function AgentDuCompte({ compte }: { compte: string }) {
  const { utilisateur: u } = useMagasin();
  const { liste: agents } = useListe<Agent>("agents");
  const { liste: liens } = useListe<{ id: string; agentId: string }>("agents_comptes");
  const { lancer, attente, avis } = useAction();
  if (!agents?.length || !liens) return null;
  return (
    <>
      <label className="f">Agent qui se sert de ce compte
        <select disabled={attente} value={liens.find((x) => x.id === compte)?.agentId ?? ""} onChange={(e) => void lancer(() => lierCompte(u.uid, compte, e.target.value || null), "Lien enregistré.")}>
          <option value="">Aucun</option>
          {[...agents].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr")).map((a) => <option key={a.id} value={a.id}>{nomComplet(a)} · {numeroDAgent(a.matricule)}</option>)}
        </select>
      </label>
      <p className="note">À tenir à jour : une personne n'approuve pas seule la liste de paie où elle figure.</p>
      {avis}
    </>
  );
}
