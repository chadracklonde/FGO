import { useEffect, useState } from "react";
import { Logo } from "../composants/Logo";
import { Mention } from "../composants/Mention";
import { Portrait } from "../composants/Portrait";
import { aujourdhui, formatDate, formatInstant } from "../domaine/mois";
import { contenuPublic, VERDICTS, type CopieService, type Verdict } from "../domaine/service";
import { lireCopieService } from "../donnees/service";

const CLASSES: Record<Verdict, string> = { valable: "ok", a_valider: "warn", suspendue: "warn", expiree: "bad", perdue: "bad", annulee: "bad", inconnue: "bad" };

/** Page ouverte par le code QR d'une carte de service, sans compte. */
export function VerificationService({ code }: { code: string }) {
  const [lue, setLue] = useState<CopieService | null | "attente" | "panne">(code ? "attente" : null);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (!code) return;
    let actuel = true;
    lireCopieService(code).then((x) => { if (actuel) setLue(x); }, () => { if (actuel) setLue("panne"); });
    return () => { actuel = false; };
  }, [code, essai]);

  return (
    <div className="r">
      <main className="seul publique">
        <div className="entete-publique"><Logo /><div><strong>Fondation Georges Okanda</strong><h1>Vérification d'une carte de service</h1></div></div>
        {lue === "attente" ? <p role="status">Vérification en cours…</p> : lue === "panne" ? (
          <>
            <div className="al warn verdict" role="status"><div className="big">Vérification impossible</div><div>Cette page demande internet. Vérifiez la connexion, puis réessayez.</div></div>
            <button type="button" className="btn" onClick={() => { setLue("attente"); setEssai(essai + 1); }}>Réessayer</button>
          </>
        ) : <Resultat copie={lue} />}
      </main>
      <Mention />
    </div>
  );
}

function Resultat({ copie }: { copie: CopieService | null }) {
  const c = contenuPublic(copie, aujourdhui());
  const personne = !!c.nom;
  const lignes: [string, string | undefined][] = [["Service", c.service], ["Matricule", c.matricule], ["Carte n°", c.numero], ["Délivrée le", c.delivreeLe && formatDate(c.delivreeLe)], ["Valable jusqu'au", c.expireLe && formatDate(c.expireLe)]];
  return (
    <>
      <div className={`al ${CLASSES[c.verdict]} verdict`} role="status"><div className="big">{personne ? VERDICTS[c.verdict] : "Carte non valable"}</div></div>
      {personne ? (
        <div className="card">
          <div className="portrait grand"><Portrait photo={c.photo ?? null} absente={false} nom="Photo de l'agent" /></div>
          <h2 style={{ textAlign: "center" }}>{c.nom}</h2>
          {c.fonction && <p style={{ textAlign: "center", fontWeight: 700, color: "#1b7a2f" }}>{c.fonction}</p>}
          <div>{lignes.filter(([, v]) => v).map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}</div>
        </div>
      ) : <div className="card"><p>Ce code ne correspond plus à une carte en cours. Si vous avez trouvé cette carte, appelez le numéro imprimé au verso.</p></div>}
      <p className="note">Vérification faite le {formatInstant(Date.now())}. L'adresse, la date de naissance et la rémunération ne sont jamais affichées.</p>
    </>
  );
}
