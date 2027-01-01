import { useState } from "react";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { dateDeMiseEnService } from "../domaine/association";
import { nomComplet } from "../domaine/membre";
import { aujourdhui, formatInstant } from "../domaine/mois";
import { formatMontant, formatUsd, lireMontant } from "../domaine/montants";
import { champsACorriger, diagnostiquer, lireDepenseRefusee, lireFicheRefusee, lireVersementRefuse, type ChampACorriger } from "../domaine/refus";
import { dernierTaux } from "../domaine/versement";
import { useMagasin } from "../donnees/magasin";
import type { Saisie } from "../donnees/rejets";
import { peutEncaisser } from "../domaine/roles";
import { agir } from "../donnees/assistance";
import { abandonnerSaisie, renvoyerFiche, renvoyerVersement } from "../donnees/reprise";

const LIBELLES: Record<ChampACorriger, string> = {
  date: "Date du versement", montant: "Somme reçue", taux: "Taux : 1 USD = combien de CDF ?", numeroCarnet: "Numéro du reçu du carnet",
  dateAdhesion: "Date d'adhésion", adhesionCents: "Adhésion déjà payée (USD)",
};

export function Refusees() {
  const d = useMagasin();
  const refusees = d.saisies.filter((s) => s.etat === "refusee").sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  const [message, setMessage] = useState("");
  const n = refusees.length;
  return (
    <Coquille titre="Saisies refusées" chemin="/refusees">
      <div className={`al ${n ? "warn" : "ok"}`}>{n ? `${n} saisie${n > 1 ? "s refusées" : " refusée"} à traiter.` : "Aucune saisie refusée à traiter."}</div>
      {message && <div className="al ok" role="status">{message}</div>}
      {refusees.map((s) => <Refusee key={s.id} s={s} fini={setMessage} />)}
      <p className="note">Une saisie refusée ou interrompue reste sur cet appareil jusqu'à sa correction ou son abandon. Elle ne compte dans aucun total.</p>
    </Coquille>
  );
}

/** Somme d'une saisie des finances ou des agents, pour pouvoir la refaire. */
function sommeSaisie(s: Saisie): string | false {
  const d = s.donnees as { montant?: unknown; devise?: unknown } | null;
  return typeof d?.montant === "number" && (d.devise === "USD" || d.devise === "CDF") && formatMontant(d.montant, d.devise);
}

function Refusee({ s, fini }: { s: Saisie; fini: (message: string) => void }) {
  const d = useMagasin();
  const v = lireVersementRefuse(s);
  const fiche = lireFicheRefusee(s);
  const membreId = v?.membreId ?? (s.objet?.startsWith("membres/") ? s.objet.slice(8) : d.versements.find((x) => x.recuId === s.objet?.slice(11))?.membreId);
  const m = fiche ?? d.membres.find((x) => x.id === membreId);
  const { motif, champ } = diagnostiquer(s, { jour: aujourdhui(), miseEnService: dateDeMiseEnService(d.association), membres: d.membres, carnets: d.carnets, dernierTaux: dernierTaux(d.versements) });
  const depense = lireDepenseRefusee(s);
  const champs = champ ? [champ] : champsACorriger(s);
  const renvoyable = v || fiche;
  const depart = (k: ChampACorriger): string => {
    if (k === "montant") return v!.devise === "USD" ? (v!.montant / 100).toFixed(2).replace(".", ",") : String(v!.montant);
    if (k === "adhesionCents") return (fiche!.adhesionCents / 100).toFixed(2).replace(".", ",");
    return String((v ?? fiche!)[k as never] ?? "");
  };
  const [f, setF] = useState<Partial<Record<ChampACorriger, string>> | null>(null);
  const [confirme, setConfirme] = useState(false);
  const [erreur, setErreur] = useState("");
  const [attente, setAttente] = useState(false);

  const demander = () => (v ? agir(d.utilisateur, (x) => peutEncaisser(x, (f?.date ?? v.date).trim()), () => void renvoyer()) : void renvoyer());

  async function renvoyer() {
    const valeur = (k: ChampACorriger) => (f?.[k] ?? depart(k)).trim();
    if (champ && valeur(champ) === depart(champ)) return setErreur("Corrigez la valeur avant de renvoyer.");
    setAttente(true);
    try {
      if (v) {
        const montant = lireMontant(valeur("montant"), v.devise);
        const taux = Number(valeur("taux").replace(/\s/g, "").replace(",", "."));
        if (!montant) throw new Error("Saisissez la somme reçue.");
        const recu = await renvoyerVersement(d, s, { ...v, montant, taux, date: valeur("date"), numeroCarnet: v.recu === "manuel" ? valeur("numeroCarnet") : null });
        fini(recu && recu.numero !== v.numero ? `Saisie corrigée et renvoyée sous le numéro ${recu.numero}. Remettez ce reçu au membre.` : "Saisie corrigée, renvoyée à la synchronisation.");
      } else {
        const cents = lireMontant(valeur("adhesionCents"), "USD");
        const date = valeur("dateAdhesion");
        if (fiche!.ancien && (cents === null || !date)) throw new Error("Saisissez la date et le montant de l'adhésion.");
        await renvoyerFiche(d, s, fiche!.ancien ? { ...fiche!, dateAdhesion: date, annee: Number(date.slice(0, 4)), adhesionCents: cents!, reprises: cents ? [{ type: "adhesion", cents, date }] : [] } : fiche!);
        fini("Fiche renvoyée à la synchronisation.");
      }
    } catch (e) {
      setErreur((e as Error).message);
      setAttente(false);
    }
  }

  return (
    <div className="card" style={{ gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{[s.resume, m && nomComplet(m), v && formatMontant(v.montant, v.devise), fiche && `adhésion ${formatUsd(fiche.adhesionCents)}`, !v && sommeSaisie(s)].filter(Boolean).join(", ")}</h2>
        <span className="tag bad">refusée</span>
      </div>
      <div className="note num">Saisie le {formatInstant(s.creeLe)}</div>
      <div className="al bad"><b>Motif du refus :</b> {motif}</div>
      {f && champs.map((k) => (
        <label className="f" key={k}>{LIBELLES[k]}{k === "montant" && ` (${v!.devise})`}
          <input type={k.startsWith("date") ? "date" : "text"} inputMode={k.startsWith("date") ? undefined : "decimal"} value={f[k] ?? depart(k)} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setErreur(""); }} />
        </label>
      ))}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      <div className="row">
        {renvoyable
          ? <button type="button" className="btn" disabled={attente} onClick={() => (f || !champs.length ? demander() : setF({}))}>{f || !champs.length ? "Renvoyer" : "Corriger"}</button>
          : depense ? <Lien a={`/finances/depense?reprise=${s.id}`} className="btn">Reprendre la dépense</Lien>
          : membreId && <Lien a={`/fiche?membre=${membreId}`} className="btn">Ouvrir la fiche</Lien>}
        <button type="button" className="btn s" onClick={() => { if (!confirme) return setConfirme(true); void abandonnerSaisie(s.uid, s); fini("Saisie abandonnée. L'abandon est noté dans le journal."); }}>{confirme ? "Confirmer l'abandon" : "Abandonner"}</button>
      </div>
      {confirme && <p className="note">{v ? "Le reçu remis au membre ne correspondra à aucun versement enregistré." : "Cette saisie sera perdue."}</p>}
    </div>
  );
}
