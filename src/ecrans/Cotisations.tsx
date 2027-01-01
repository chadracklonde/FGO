import { useEffect, useMemo, useRef, useState } from "react";
import { Coquille } from "../composants/Coquille";
import { GrilleDesMois } from "../composants/GrilleDesMois";
import { partager, telecharger } from "../composants/partage";
import { Lien } from "../composants/Route";
import { statutDeCotisation } from "../domaine/cotisant";
import { moisDeLAnnee } from "../domaine/fiche";
import { nomComplet, numeroDeFiche } from "../domaine/membre";
import { aujourdhui, finDuMois, formatDate, moisDe, nomCourt, suiteDeMois } from "../domaine/mois";
import { formatUsd } from "../domaine/montants";
import { bilanDesCotisations, enTableur, filtrerCotisations, ligneDeCotisation, texteDeCase, texteDuRappel, type FiltreCotisations, type LigneDeCotisation } from "../domaine/retards";
import { peutEditerFiches, peutEncaisser } from "../domaine/roles";
import { useMagasin } from "../donnees/magasin";
import { imprimer } from "../impressions/imprimer";
import { COULEURS, parMontant } from "./Membres";

const PUCES: [FiltreCotisations, string][] = [["", "Tous"], ["du", "Avec un reste à payer"], ["retard", "En retard"], ["partiel", "Partiels"], ["jour", "À jour"]];

export function Cotisations() {
  const d = useMagasin();
  const u = d.utilisateur;
  const jour = aujourdhui();
  const mois = moisDe(jour);
  const fin = formatDate(finDuMois(mois));
  const [filtre, setFiltre] = useState<FiltreCotisations>("");
  const [categorieId, setCategorieId] = useState("");
  const [annee, setAnnee] = useState(mois.slice(0, 4));
  const [rappel, setRappel] = useState<string | null>(null);
  const [impression, setImpression] = useState(false);
  const aImprimer = useRef<HTMLDivElement>(null);

  const b = useMemo(
    () => bilanDesCotisations(d.membres.map((m) => { const e = d.etat(m); return ligneDeCotisation(m, e, statutDeCotisation(m, e, mois), d.categorieDe(m), mois); })),
    [d, mois],
  );
  const lignes = filtrerCotisations(b.lignes, filtre, categorieId);
  const debut = b.lignes.reduce((a, l) => (l.e.premierMois && l.e.premierMois < a ? l.e.premierMois : a), mois);
  const annees = [...new Set(suiteDeMois(debut, mois).map((x) => x.slice(0, 4)))].reverse();
  const encaisse = peutEncaisser(u, jour);
  const rappelle = encaisse || peutEditerFiches(u);
  const choisi = b.lignes.find((l) => l.m.id === rappel && l.e.resteCents > 0);

  useEffect(() => {
    if (!impression) return;
    imprimer(aImprimer.current!, "size:A4 landscape;margin:10mm");
    setImpression(false);
  }, [impression]);

  return (
    <Coquille titre="Cotisations et retards" chemin="/cotisations">
      <div className="tuiles">
        <div className="card"><span className="note">Reste à payer au {fin}</span><div className="big num" style={{ color: "#8f1f14" }}>{formatUsd(b.resteCents)}</div></div>
        <div className="card"><span className="note">En retard ou partiels</span><div className="big num">{b.enRetard}</div></div>
        <div className="card"><span className="note">À jour</span><div className="big num" style={{ color: "#135c22" }}>{b.aJour}</div></div>
        <div className="card"><span className="note">Suspendus ou sortis (rien de dû)</span><div className="big num">{b.sansDu}</div></div>
      </div>
      <div className="card">
        <div className="row">{PUCES.map(([k, t]) => <button key={k} type="button" className={`chip ${filtre === k ? "on" : ""}`} aria-pressed={filtre === k} onClick={() => setFiltre(k)}>{t}</button>)}</div>
        <div className="g2 large">
          <label className="f">Catégorie
            <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}><option value="">Toutes</option>{[...d.categories].sort(parMontant(mois)).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          </label>
          <label className="f">Année<select value={annee} onChange={(e) => setAnnee(e.target.value)}>{annees.map((a) => <option key={a}>{a}</option>)}</select></label>
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <strong className="num" role="status">{lignes.length} sur {b.lignes.length} {b.lignes.length > 1 ? "membres" : "membre"}</strong>
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="chip" disabled={!lignes.length} onClick={() => setImpression(true)}>Exporter en PDF</button>
            <button type="button" className="chip" disabled={!lignes.length} onClick={() => telecharger(`cotisations-${annee}-au-${jour}.csv`, enTableur(lignes, annee, mois), "text/csv;charset=utf-8")}>Exporter en tableur</button>
          </span>
        </div>
        <p className="note">Vert : payé. Orange : partiel, avec le reste. Rouge : dû. Pointillé : rien de dû ou à venir. Montants en USD. Un mois impayé en décembre reste dû l'année suivante.</p>
      </div>

      {!d.charge && <div className="card">Chargement des cotisations…</div>}
      {d.charge && lignes.length === 0 && <div className="card">Aucun membre dans cette liste.</div>}
      {lignes.map((l) => (
        <div className="card" style={{ gap: 8 }} key={l.m.id}>
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}><Lien a={`/fiche?membre=${l.m.id}`} className="nom">{nomComplet(l.m)}</Lien><div className="note num">{numeroDeFiche(l.m)} · {l.categorie} · {formatUsd(l.tarifCents)} par mois</div></div>
            <div className="row" style={{ gap: 8 }}><span className={`tag ${COULEURS[l.statut.cle]}`}>{l.etat}</span><strong className="num" style={{ fontSize: 20 }}>{formatUsd(l.e.resteCents)}</strong></div>
          </div>
          <GrilleDesMois etat={l.e} annee={annee} moisCourant={mois} serree />
          {l.e.resteCents > 0 && (rappelle || encaisse) && (
            <div className="row" style={{ justifyContent: "flex-end" }}>
              {rappelle && <button type="button" className="btn s" onClick={() => setRappel(l.m.id)}>Préparer un rappel</button>}
              {encaisse && <Lien a={`/encaisser?membre=${l.m.id}`} className="btn">Encaisser</Lien>}
            </div>
          )}
          {choisi === l && <Rappel l={l} texte={texteDuRappel(d.association.nom, l, mois)} fermer={() => setRappel(null)} />}
        </div>
      ))}

      {b.adhesions.length > 0 && (
        <div className="card">
          <h2>Adhésions non soldées</h2>
          <div>{b.adhesions.map((l) => <div className="dl" key={l.m.id}><span>{nomComplet(l.m)}, {l.categorie}</span><span className="num">reste {formatUsd(l.e.adhesion.resteCents)}</span></div>)}</div>
          <p className="note">Pas de cotisation due avant le solde de l'adhésion. Ces montants ne sont pas comptés dans les {formatUsd(b.resteCents)}.</p>
        </div>
      )}
      {impression && <div hidden><div ref={aImprimer}><Liste lignes={lignes} annee={annee} mois={mois} titre={d.association.nom} jour={jour} /></div></div>}
    </Coquille>
  );
}

function Rappel({ l, texte, fermer }: { l: LigneDeCotisation; texte: string; fermer: () => void }) {
  const [message, setMessage] = useState<{ cls: string; texte: string } | null>(null);

  async function envoyer() {
    try {
      const r = await partager("Rappel de cotisation", texte);
      setMessage(r === "annule" ? null : { cls: "ok", texte: r === "copie" ? "Texte copié. Collez-le dans WhatsApp ou un SMS." : "Rappel transmis à l'application choisie. Confirmez l'envoi dans celle-ci." });
    } catch {
      setMessage({ cls: "bad", texte: "L'envoi n'est pas possible sur cet appareil." });
    }
  }

  return (
    <div className="card" style={{ border: "2px solid #083a4c" }}>
      <h2>Rappel pour {nomComplet(l.m)}</h2>
      <p>{texte}</p>
      <p className="note num">{l.m.telephone ? `Téléphone : ${l.m.telephone}` : "Aucun téléphone sur la fiche."}</p>
      <div className="row"><button type="button" className="btn" onClick={() => void envoyer()}>Envoyer depuis le téléphone</button><button type="button" className="btn s" onClick={fermer}>Fermer</button></div>
      {message && <div className={`al ${message.cls}`} role="status">{message.texte}</div>}
    </div>
  );
}

function Liste({ lignes, annee, mois, titre, jour }: { lignes: LigneDeCotisation[]; annee: string; mois: string; titre: string; jour: string }) {
  return (
    <div className="liste-imprimee">
      <h2>{titre}</h2>
      <p>Cotisations {annee}, état au {formatDate(jour)}. Reste à payer calculé au {formatDate(finDuMois(mois))}. Montants en USD.</p>
      <table>
        <thead><tr><th>Membre</th><th>Numéro</th><th>Catégorie</th><th>État</th><th>Reste</th>{suiteDeMois(`${annee}-01`, `${annee}-12`).map((x) => <th key={x}>{nomCourt(x)}</th>)}</tr></thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.m.id}>
              <td>{nomComplet(l.m)}</td><td>{numeroDeFiche(l.m)}</td><td>{l.categorie}</td><td>{l.etat}</td><td>{formatUsd(l.e.resteCents)}</td>
              {moisDeLAnnee(l.e, annee, mois).map((c) => <td key={c.mois}>{texteDeCase(c, true)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p>{lignes.length} {lignes.length > 1 ? "membres" : "membre"}. Total : {formatUsd(lignes.reduce((t, l) => t + l.e.resteCents, 0))}.</p>
    </div>
  );
}
