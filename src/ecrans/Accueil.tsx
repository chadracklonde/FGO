import { useState } from "react";
import { Badge, Coquille, useBadges } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { statutDeCotisation } from "../domaine/cotisant";
import { aujourdhui, formatInstant, moisDe } from "../domaine/mois";
import { modulesDuRole, peutEditerFiches, peutEncaisser, peutVoirMembres } from "../domaine/roles";
import { texteDuBadge, totalDesTaches } from "../domaine/taches";
import { useMagasin } from "../donnees/magasin";
import { useTaches } from "../donnees/taches";

const AVIS_MONTRES = 10;
/** Un guillemet ne reste jamais seul en début ou en fin de ligne. */
const lier = (texte: string) => texte.replaceAll("« ", "«\u00a0").replaceAll(" »", "\u00a0»");

/** Actions qui attendent la personne. Toucher une ligne ouvre l'élément. */
function AFaire() {
  const { pret, incomplet, taches } = useTaches();
  return (
    <section className="card" style={{ gap: 4 }} aria-labelledby="a-faire">
      <div className="row" style={{ justifyContent: "space-between" }}><h3 id="a-faire">À faire</h3><Badge n={totalDesTaches(taches)} /></div>
      {taches.map((t) => (
        <Lien key={t.id} a={t.a} className="tache">
          <span><strong>{lier(t.titre)}</strong>{t.sous && <span className="note">{t.sous}</span>}</span>
          {t.n > 1 && <span className="badge">{texteDuBadge(t.n)}</span>}
          <span className="chev" aria-hidden="true">›</span>
        </Lien>
      ))}
      {!pret ? <p className="note" role="status">Chargement…</p> : !taches.length && <p className="note">Rien n'attend votre action.</p>}
      {incomplet && <div className="al warn">Une partie des données n'a pas pu être lue : il peut manquer des lignes. Vérifiez la connexion, puis rouvrez l'application.</div>}
    </section>
  );
}

/** Ce qui s'est passé sans rien demander. Un avis part avec « Lu », ou après 30 jours. */
function PourInformation() {
  const { avis, lire } = useTaches();
  const [tout, setTout] = useState(false);
  const montres = tout ? avis : avis.slice(0, AVIS_MONTRES);
  return (
    <section className="card" style={{ gap: 4 }} aria-labelledby="pour-information">
      <h3 id="pour-information">Pour information</h3>
      {montres.map((x) => (
        <div className="avislu" key={x.id}>
          <span>{x.a ? <Lien a={x.a}>{lier(x.texte)}</Lien> : lier(x.texte)}<br /><span className="note num">{formatInstant(x.le)}</span></span>
          <button type="button" className="chip" aria-label={`Lu : ${x.texte}`} onClick={() => lire([x.id])}>Lu</button>
        </div>
      ))}
      {!avis.length && <p className="note">Aucun avis.</p>}
      {avis.length > 1 && (
        <div className="row" style={{ gap: 8 }}>
          {avis.length > montres.length && <button type="button" className="chip" onClick={() => setTout(true)}>Voir les {avis.length - montres.length} autres</button>}
          <button type="button" className="chip" onClick={() => lire(avis.map((x) => x.id))}>Tout marquer comme lu</button>
        </div>
      )}
    </section>
  );
}

export function Accueil() {
  const { utilisateur: u, enLigne, saisies, derniereSynchro, serie, membres, etat } = useMagasin();
  const attente = saisies.filter((s) => s.etat === "attente");
  const refusees = saisies.filter((s) => s.etat === "refusee");
  const badge = useBadges();
  const mois = moisDe(aujourdhui());
  const retards = peutVoirMembres(u) ? membres.filter((m) => statutDeCotisation(m, etat(m), mois).cle === "retard").length : 0;
  // La tuile des cotisations réunit les retards, les versements et les souches.
  const duModule = (ecran: string) => (ecran === "/cotisations" ? ["/cotisations", "/versements", "/souches"].reduce((t, a) => t + badge(a), 0) : badge(ecran));
  const pluriel = attente.length > 1;

  return (
    <Coquille titre="Accueil" chemin="/" synchro={false}>
      <div className="card" style={enLigne ? { borderColor: "#1b7a2f" } : { borderColor: "#b98900", background: "#fff8e3" }}>
        <h2>{enLigne ? "En ligne" : "Hors ligne"}</h2>
        <p>
          {attente.length
            ? `${attente.length} saisie${pluriel ? "s" : ""} en attente. ${pluriel ? "Elles n'existent" : "Elle n'existe"} que sur cet appareil tant qu'${pluriel ? "elles ne sont pas envoyées" : "elle n'est pas envoyée"}.`
            : "Tout est envoyé."}
          {derniereSynchro && ` Dernière synchronisation : ${formatInstant(derniereSynchro)}.`}
        </p>
        {attente.length > 0 && (
          <div>{attente.map((s) => <div className="dl" key={s.id}><span>{s.resume}</span><span>en attente</span></div>)}</div>
        )}
        <div className="row">
          {refusees.length > 0 && <Lien a="/refusees" className="tag bad module">{refusees.length} saisie{refusees.length > 1 ? "s" : ""} refusée{refusees.length > 1 ? "s" : ""} à traiter</Lien>}
          <span className="note">{serie ? `Série de cet appareil : ${serie}` : enLigne ? "Préparation de l'appareil…" : "Cet appareil n'a pas encore de série de numéros. Connectez-le à internet une première fois."}</span>
        </div>
      </div>
      <h2>Bonjour, {u.nom}</h2>
      <div className="g3 fixe">
        {peutEncaisser(u, aujourdhui()) && <Lien a="/encaisser" className="btn">Encaisser une cotisation</Lien>}
        {peutEditerFiches(u) && <Lien a="/adhesion" className="btn">Nouvelle adhésion</Lien>}
        {peutVoirMembres(u) && <Lien a="/membres" className="btn s">Chercher un membre</Lien>}
        {u.role === "charge_projets" && <Lien a="/projets" className="btn">Projets</Lien>}
        {u.role === "chargee_genre" && <Lien a="/beneficiaires" className="btn">Bénéficiaires</Lien>}
      </div>
      <div className="g2 large accueil">
        <AFaire />
        <div className="col">
          <PourInformation />
          <div className="card">
            <h3>Modules de votre rôle</h3>
            {peutVoirMembres(u) && <div className="dl"><span>Membres en retard</span><span className="num"><Lien a="/cotisations" titre={`Membres en retard : ${retards}`}>{retards}</Lien></span></div>}
            <div className="row" style={{ gap: 8 }}>
              {modulesDuRole(u).map((m) => <Lien key={m.nom} a={m.ecran} className="tag module ok">{m.nom}<Badge n={duModule(m.ecran)} /></Lien>)}
            </div>
          </div>
        </div>
      </div>
    </Coquille>
  );
}
