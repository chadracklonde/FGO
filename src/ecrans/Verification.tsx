import { useEffect, useState, type ReactNode } from "react";
import { PagePublique } from "../composants/PagePublique";
import { VueCarte } from "../composants/VueCarte";
import type { CartePublique } from "../domaine/carte";
import { MERCI, numeroDeDon } from "../domaine/dons";
import { formatDate } from "../domaine/mois";
import { formatMontant } from "../domaine/montants";
import { blocsPublics, type RecuPublic } from "../domaine/publique";
import { lirePublic } from "../donnees/publique";

// Pages ouvertes par un code QR, sans compte. Elles n'affichent que la copie publique.

const Verdict = ({ cls, titre, children }: { cls: string; titre: string; children: ReactNode }) =>
  <div className={`al ${cls} verdict`} role="status"><div className="big">{titre}</div><div>{children}</div></div>;

/** Document lu ; null s'il n'existe pas ; « attente » ou « panne » sinon. */
function useLecture<T>(collection: "cartes" | "recus_publics", code: string) {
  const [lu, setLu] = useState<T | null | "attente" | "panne">(code ? "attente" : null);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (!code) return;
    let actuel = true;
    lirePublic<T>(collection, code).then((x) => { if (actuel) setLu(() => x); }, () => { if (actuel) setLu("panne"); });
    return () => { actuel = false; };
  }, [collection, code, essai]);
  return { lu, attente: lu === "attente" && <p role="status">Vérification en cours…</p>, panne: lu === "panne" && (
    <>
      <Verdict cls="warn" titre="Vérification impossible">Cette page demande internet. Vérifiez la connexion, puis réessayez.</Verdict>
      <button type="button" className="btn" onClick={() => { setLu("attente"); setEssai(essai + 1); }}>Réessayer</button>
    </>
  ) };
}

export function VerificationCarte({ code }: { code: string }) {
  const { lu, attente, panne } = useLecture<CartePublique>("cartes", code);
  return (
    <PagePublique titre="Vérification d'une carte">
      {attente || panne || (!lu || typeof lu === "string" ? (
        <Verdict cls="bad" titre="Carte inconnue">Aucune carte ne correspond à ce code.</Verdict>
      ) : !lu.active ? (
        <Verdict cls="bad" titre="Carte désactivée">Elle a été déclarée perdue, remplacée ou suspendue. Ne l'acceptez pas.</Verdict>
      ) : <VueCarte copie={lu} />)}
      <p className="note">Page de vérification de la Fondation Georges Okanda.</p>
    </PagePublique>
  );
}

export function VerificationRecu({ code }: { code: string }) {
  const { lu, attente, panne } = useLecture<RecuPublic>("recus_publics", code);
  const recu = lu && typeof lu !== "string" ? lu : null;
  const blocs = recu && blocsPublics(recu);
  return (
    <PagePublique titre={recu?.don ? "Vérification d'un reçu de don" : "Vérification d'un reçu"}>
      {attente || panne || (!recu ? (
        <Verdict cls="warn" titre="Reçu introuvable">Il n'existe pas, ou la saisie n'est pas encore synchronisée. Réessayez plus tard.</Verdict>
      ) : (
        <>
          {recu.annule ? <Verdict cls="bad" titre="Reçu annulé">Ce reçu n'a plus de valeur.</Verdict> : <Verdict cls="ok" titre="Reçu enregistré">Ce reçu figure dans la base de la fondation.</Verdict>}
          {blocs ? blocs.map((b) => <div className="card" key={b.titre}><h2>{b.titre}</h2><div>{b.lignes.map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}</div></div>) : <div className="card"><div>
            {[["Numéro du reçu", recu.don ? numeroDeDon(recu) : recu.numero], ...(recu.don ? [["Objet", recu.don === "argent" ? "Don en argent" : "Don en nature"]] : []), ["Date", formatDate(recu.date)], [recu.don === "nature" ? "Valeur estimée" : "Montant", formatMontant(recu.montant, recu.devise)], ["Annulé", recu.annule ? "oui" : "non"]].map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}
          </div></div>}
          {blocs && recu.don && <p>{MERCI}</p>}
        </>
      ))}
      {recu && <p className="note">{!blocs ? "Cette page ne nomme ni le membre ni le donateur, et ne donne pas le motif."
        : recu.don ? "La page ne donne ni le téléphone ni l'adresse du donateur, et ne porte ni signature ni sceau."
        : "La page montre la situation au moment de l'émission du reçu. Elle ne donne ni le téléphone ni l'adresse du membre, et ne porte ni signature ni sceau."}</p>}
    </PagePublique>
  );
}
