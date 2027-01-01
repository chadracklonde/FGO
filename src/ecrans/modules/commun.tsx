import { useState, type ReactNode } from "react";
import { useAbsence } from "../../composants/Absence";
import { Coquille } from "../../composants/Coquille";
import { controlerMotif, titreDuCircuit, type Qualite } from "../../domaine/circuit";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { ETATS_ACTIVITE, type EtatActivite } from "../../domaine/projets";
import type { Utilisateur } from "../../domaine/roles";
import { agir } from "../../donnees/assistance";
import { useMagasin } from "../../donnees/magasin";

/** Écran d'un module : fermé aux rôles sans droit ; `children` s'affiche quand ses données sont là. */
export function Cadre<T>({ titre, chemin, ouvert, donnees, children }: { titre: string; chemin: string; ouvert: boolean; donnees: T | null; children: (d: T) => ReactNode }) {
  return (
    <Coquille titre={titre} chemin={chemin}>
      {!ouvert ? <div className="card">Votre rôle ne donne pas accès à cet écran.</div> : donnees === null ? <p role="status">Chargement…</p> : children(donnees)}
    </Coquille>
  );
}

export const leJour = (le: number): string => formatDate(aujourdhui(new Date(le)));

/** Choix rapides, un seul actif. */
export const Puces = <K extends string>({ nom, choix, actif, choisir }: { nom: string; choix: readonly (readonly [K, string])[]; actif: K; choisir: (k: K) => void }) => (
  <div className="row" role="group" aria-label={nom} style={{ gap: 8 }}>
    {choix.map(([k, t]) => <button key={k} type="button" className={`chip ${k === actif ? "on" : ""}`} aria-pressed={k === actif} onClick={() => choisir(k)}>{t}</button>)}
  </div>
);

export const Chiffres = ({ liste }: { liste: [string, string | number][] }) => (
  <div className="kpi">{liste.map(([nom, v]) => <div key={nom}><span className="note">{nom}</span><div className="big num">{v}</div></div>)}</div>
);

export const Ligne = ({ nom, children }: { nom: ReactNode; children: ReactNode }) => <div className="dl"><span>{nom}</span><span>{children}</span></div>;

/** Message d'un formulaire : erreur ou confirmation. */
export function useMessage() {
  const [m, setM] = useState<{ bon: boolean; texte: string } | null>(null);
  return {
    ok: (texte: string) => setM({ bon: true, texte }),
    /** Rend vrai si la saisie doit s'arrêter là. */
    refuser: (motifs: string[]) => { if (motifs.length) setM({ bon: false, texte: motifs.join(" ") }); return motifs.length > 0; },
    effacer: () => setM(null),
    affiche: m && <div className={`al ${m.bon ? "ok" : "bad"}`} role={m.bon ? "status" : "alert"}>{m.texte}</div>,
  };
}

/** Champs d'un formulaire tenus en texte. */
export function useChamps<T extends Record<string, string>>(depart: T, changement: () => void = () => {}) {
  const [s, setS] = useState(depart);
  const poser = (x: Partial<T>) => { setS((avant) => ({ ...avant, ...x })); changement(); };
  return { s, poser, vider: () => setS(depart), lier: (k: keyof T) => ({ value: s[k]!, onChange: (e: { target: { value: string } }) => poser({ [k]: e.target.value } as Partial<T>) }) };
}

const CLASSES: Record<EtatActivite, string> = { a_valider: "warn", validee: "ok", renvoyee: "bad" };
export const EtatDeValidation = ({ etat }: { etat: EtatActivite }) => <span className={`tag ${CLASSES[etat]}`}>{ETATS_ACTIVITE[etat]}</span>;

/** Qui a validé ou renvoyé, et pourquoi. */
export const SuiteDeValidation = ({ v }: { v: { valide: boolean; motif: string; qualite?: Qualite; par: string; parNom: string; le: number; pour?: string } | undefined }) => v ? (
  <p className="note">{v.valide ? "Validée" : "Renvoyée"} par {titreDuCircuit({ qualite: v.qualite ?? "directeur", parNom: v.parNom })}, le {leJour(v.le)}.{v.motif && ` Motif : ${v.motif}`}{v.pour && " Fait par le super administrateur en son nom."}</p>
) : null;

/** Valider ou renvoyer. `permis` : rôle qui décide ; nul ne décide de sa propre saisie. `remplacable` : le secrétaire général décide en l'absence du Directeur exécutif. */
export function Valider({ permis, auteurs, objet, noms = ["Valider l'activité", "Renvoyer"], remplacable = false, decider }: {
  remplacable?: boolean;
  permis: (x: Utilisateur) => boolean;
  auteurs: (string | undefined)[];
  /** Nomme les boutons pour les lecteurs d'écran quand la liste en montre plusieurs. */
  objet: string;
  noms?: [string, string];
  decider: (oui: boolean, motif: string) => void;
}) {
  const { utilisateur: u } = useMagasin();
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState("");
  const absence = useAbsence(remplacable);
  const peut = (x: Utilisateur) => permis(x) && !auteurs.includes(x.uid);
  if (u.role !== "superadmin" && !peut(u)) return null;
  function faire(oui: boolean) {
    if (controlerMotif(oui, motif).length) return setErreur("Indiquez le motif du renvoi.");
    if (absence.manque()) return;
    agir(u, peut, () => { decider(oui, motif); setMotif(""); });
  }
  return (
    <div className="col" style={{ gap: 8 }}>
      <label className="f">Motif, si renvoi<input maxLength={300} value={motif} onChange={(e) => { setMotif(e.target.value); setErreur(""); }} /></label>
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      {absence.champ}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" aria-label={`${noms[0]} : ${objet}`} onClick={() => faire(true)}>{noms[0]}</button>
        <button type="button" className="btn s" aria-label={`${noms[1]} : ${objet}`} onClick={() => faire(false)}>{noms[1]}</button>
      </div>
    </div>
  );
}
