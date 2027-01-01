import { useEffect, useState, type ReactNode } from "react";
import { Coquille } from "../../composants/Coquille";
import { AVERTISSEMENT, controlerMessage, nonLu, type Message, type Personne } from "../../domaine/messagerie";
import { formatInstant } from "../../domaine/mois";
import { LIBELLES } from "../../domaine/roles";
import { useMagasin } from "../../donnees/magasin";
import { marquerLu } from "../../donnees/messagerie";
import { envoyerSignaux, signaler } from "../../donnees/signaux";
import { useMessagerie } from "../../donnees/suivi";
import { useAnnuaireAJour } from "./annuaire";

export type Messagerie = NonNullable<ReturnType<typeof useMessagerie>>;

export function CadreMessagerie({ titre, chemin, children }: { titre: string; chemin: string; children: (d: Messagerie) => ReactNode }) {
  const { utilisateur: u } = useMagasin();
  const d = useMessagerie(u.uid, true);
  useAnnuaireAJour();
  return (
    <Coquille titre={titre} chemin={chemin}>
      <p className="note">Texte seul : pas d'images ni de sonnerie. Les urgences passent par WhatsApp.</p>
      {d ? children(d) : <p role="status">Chargement des messages…</p>}
      <div className="al avis">{AVERTISSEMENT} Un message envoyé ne se modifie pas.</div>
    </Coquille>
  );
}

/** Nom affiché. Une personne retirée de l'annuaire garde ses anciens messages. */
export const nomDe = (annuaire: Personne[], uid: string): string => annuaire.find((p) => p.uid === uid)?.nom ?? "Ancien compte";

/** Messages écrits ici et pas encore reçus par le serveur. */
export const useEnAttente = (): Set<string> =>
  new Set(useMagasin().saisies.filter((s) => s.etat === "attente").map((s) => (s.donnees as { message?: string } | null)?.message).filter((x) => x !== undefined));

/** Marque lu ce qui est ouvert, y compris ce qui arrive pendant la lecture. */
export function useLecture(x: { id: string; dernierLe: number; dernierPar: string } | undefined, lectures: Messagerie["lectures"]): void {
  const { uid } = useMagasin().utilisateur;
  const id = x && nonLu(x, lectures, uid) ? x.id : null;
  const le = x?.dernierLe;
  useEffect(() => {
    if (!id) return;
    void marquerLu(uid, id);
    signaler(uid, "lu", id);
    void envoyerSignaux(uid);
  }, [uid, id, le]);
}

/** Nombre de messages des autres depuis la dernière lecture, d'après les derniers messages reçus. */
export const nombreNonLus = (derniers: Message[] | undefined, lu: number | undefined, uid: string): number =>
  (derniers ?? []).filter((m) => m.par !== uid && m.le > (lu ?? 0)).length;

export function Bulle({ m, annuaire, attente, large }: { m: Message; annuaire: Personne[]; attente: boolean; large?: boolean }) {
  const { utilisateur: u } = useMagasin();
  const moi = m.par === u.uid;
  return (
    <div className={`bulle ${moi ? "moi" : ""} ${attente ? "att" : ""} ${large ? "large" : ""}`}>
      <span className="qui">{moi ? `Vous (${LIBELLES[u.role]})` : nomDe(annuaire, m.par)}</span>{m.texte}
      <span className="quand num">{attente ? "En attente d'envoi" : formatInstant(m.le)}</span>
    </div>
  );
}

export function Redaction({ nom, bouton, envoyer }: { nom: string; bouton: string; envoyer: (texte: string) => void }) {
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  function valider() {
    const motifs = controlerMessage(texte);
    if (motifs.length) return setErreur(motifs.join(" "));
    envoyer(texte);
    setTexte("");
  }
  return (
    <>
      <label className="f">{nom}<textarea rows={3} value={texte} onChange={(e) => { setTexte(e.target.value); setErreur(""); }} /></label>
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <button type="button" className="btn" onClick={valider}>{bouton}</button>
    </>
  );
}
