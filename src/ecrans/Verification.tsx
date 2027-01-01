import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "../composants/Logo";
import { Mention } from "../composants/Mention";
import { VueCarte } from "../composants/VueCarte";
import type { CartePublique } from "../domaine/carte";
import { numeroDeDon } from "../domaine/dons";
import { formatDate } from "../domaine/mois";
import { formatMontant } from "../domaine/montants";
import type { RecuPublic } from "../domaine/publique";
import { lirePublic } from "../donnees/publique";

// Pages ouvertes par un code QR, sans compte. Elles n'affichent que la copie publique.

function Page({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="r">
      <main className="seul publique">
        <div className="entete-publique"><Logo /><div><strong>Fondation Georges Okanda</strong><h1>{titre}</h1></div></div>
        {children}
      </main>
      <Mention />
    </div>
  );
}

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
    <Page titre="Vérification d'une carte">
      {attente || panne || (!lu || typeof lu === "string" ? (
        <Verdict cls="bad" titre="Carte inconnue">Aucune carte ne correspond à ce code.</Verdict>
      ) : !lu.active ? (
        <Verdict cls="bad" titre="Carte désactivée">Elle a été déclarée perdue, remplacée ou suspendue. Ne l'acceptez pas.</Verdict>
      ) : <VueCarte copie={lu} />)}
      <p className="note">Page de vérification de la Fondation Georges Okanda.</p>
    </Page>
  );
}

export function VerificationRecu({ code }: { code: string }) {
  const { lu, attente, panne } = useLecture<RecuPublic>("recus_publics", code);
  return (
    <Page titre="Vérification d'un reçu">
      {attente || panne || (!lu || typeof lu === "string" ? (
        <Verdict cls="warn" titre="Reçu introuvable">Il n'existe pas, ou la saisie n'est pas encore synchronisée. Réessayez plus tard.</Verdict>
      ) : (
        <>
          {lu.annule ? <Verdict cls="bad" titre="Reçu annulé">Ce reçu n'a plus de valeur.</Verdict> : <Verdict cls="ok" titre="Reçu enregistré">Ce reçu figure dans la base de la fondation.</Verdict>}
          <div className="card"><div>
            {[["Numéro du reçu", lu.don ? numeroDeDon(lu) : lu.numero], ...(lu.don ? [["Objet", lu.don === "argent" ? "Don en argent" : "Don en nature"]] : []), ["Date", formatDate(lu.date)], [lu.don === "nature" ? "Valeur estimée" : "Montant", formatMontant(lu.montant, lu.devise)], ["Annulé", lu.annule ? "oui" : "non"]].map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}
          </div></div>
        </>
      ))}
      <p className="note">Cette page ne nomme ni le membre ni le donateur, et ne donne pas le motif.</p>
    </Page>
  );
}
