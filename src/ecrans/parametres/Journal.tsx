import { useState } from "react";
import { decrireAvant, typeDAction, TYPES_DACTION, type Compte, type LigneDeJournal } from "../../domaine/administration";
import type { Assistance } from "../../domaine/assistance";
import { nomComplet, numeroDeFiche } from "../../domaine/membre";
import { formatInstant } from "../../domaine/mois";
import { simplifier } from "../../domaine/recherche";
import { peutRegler } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { Cadre } from "./Cadre";

export const Journal = () => <Cadre titre="Journal des actions" chemin="/parametres/journal" ouvert={peutRegler}>{() => <Liste />}</Cadre>;

const PAS = 200;

function Liste() {
  const d = useMagasin();
  const [nombre, setNombre] = useState(PAS);
  const { liste, erreur } = useListe<LigneDeJournal>("journal", "date", nombre);
  const { liste: comptes } = useListe<Compte>("utilisateurs");
  const { liste: assistances } = useListe<Assistance>("assistances", "le", nombre);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");

  function decrire(l: LigneDeJournal): string {
    const [collection, id] = l.objet.split("/");
    const v = collection === "versements" ? d.versements.find((x) => x.recuId === id) : undefined;
    const m = d.membres.find((x) => x.id === (collection === "membres" ? id : v?.membreId));
    const motif = l.action.startsWith("annulation") && d.annulations.find((a) => a.recuId === id)?.motif;
    const compte = collection === "utilisateurs" && !l.detail && comptes?.find((c) => c.id === id)?.email;
    return [v && `Reçu ${v.numero}`, m && `${numeroDeFiche(m)}, ${nomComplet(m)}`, motif && `motif : ${motif}`, compte, l.detail, decrireAvant(l.avant)].filter(Boolean).join(" · ");
  }
  const lignes = (liste ?? []).map((l) => ({ l, type: typeDAction(l), action: l.action[0]!.toUpperCase() + l.action.slice(1), objet: decrire(l), qui: comptes?.find((c) => c.id === l.auteur)?.nom ?? "…", aide: assistances?.find((a) => a.id === l.id), quand: formatInstant(l.date) }));
  const mots = simplifier(q).split(/\s+/).filter(Boolean);
  const visibles = lignes.filter((x) => (!type || x.type === type) && mots.every((m) => simplifier(`${x.action} ${x.type} ${x.objet} ${x.qui} ${x.aide ? `${x.aide.pourNom} ${x.aide.motif}` : x.l.motif ?? ""} ${x.quand}`).includes(m)));

  return (
    <>
      <div className="card">
        <div className="g2 large">
          <label className="f">Rechercher<input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <label className="f">Type d'action<select value={type} onChange={(e) => setType(e.target.value)}><option value="">Toutes</option>{TYPES_DACTION.map((t) => <option key={t}>{t}</option>)}</select></label>
        </div>
        <strong className="num" role="status">{visibles.length > 1 ? `${visibles.length} actions affichées` : `${visibles.length} action affichée`} sur {lignes.length}</strong>
      </div>
      <div className="card" style={{ gap: 0 }}>
        {erreur && <div className="al bad">Le journal n'a pas pu être lu.</div>}
        {!liste && !erreur && <p>Chargement du journal…</p>}
        {liste && visibles.length === 0 && <p>Aucune action ne correspond.</p>}
        {visibles.map(({ l, ...x }) => (
          <div className="entree" key={l.id}>
            <div className="row" style={{ justifyContent: "space-between", gap: 8 }}><b>{x.action}</b><span className="tag">{x.type}</span></div>
            {x.objet && <div className="coupe">{x.objet}</div>}
            {l.motif && !x.aide && <div className="coupe">Intervention du super administrateur. Motif : {l.motif}.</div>}
            {!!l.supprime?.length && <details><summary>{l.supprime.length} document{l.supprime.length > 1 ? "s supprimés" : " supprimé"}</summary><div className="note coupe">{l.supprime.join(", ")}</div></details>}
            {x.aide && <div className="coupe">Fait par le super administrateur au nom de {x.aide.pourNom}. Motif : {x.aide.motif}.{x.aide.propre && <> <span className="tag warn">sur sa propre saisie</span></>}</div>}
            <div className="note num">{x.qui} · {x.quand}</div>
          </div>
        ))}
      </div>
      {liste && liste.length === nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAS)}>Charger les actions plus anciennes</button>}
      <p className="note">Le journal ne se modifie pas et ne s'efface pas, même lors d'une remise à zéro. La recherche porte sur les actions chargées.</p>
    </>
  );
}
