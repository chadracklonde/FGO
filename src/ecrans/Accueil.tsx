import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { carteAProposer } from "../domaine/carte";
import { statutDeCotisation } from "../domaine/cotisant";
import { aujourdhui, formatDate, moisDe } from "../domaine/mois";
import { MODULES_DISPONIBLES, modulesDuRole, peutApprouverAnnulation, peutEditerFiches, peutEncaisser, peutValiderCarte } from "../domaine/roles";
import { useMagasin } from "../donnees/magasin";

function useTaches(): { nom: string; n: number }[] {
  const d = useMagasin();
  const u = d.utilisateur;
  const refusees = new Map(d.refus_annulations.map((r) => [r.recuId, r.rang]));
  const taches: { nom: string; n: number }[] = [];
  const verifies = new Set(d.verifications.map((v) => v.recuId));
  const ecarts = new Set(d.ecarts.map((e) => e.recuId));
  const carnets = d.carnets.filter((c) => !d.annules.has(c.recuId));
  const mois = moisDe(aujourdhui());
  const etats = d.membres.map((m) => ({ m, e: d.etat(m) }));

  if (peutEncaisser(u, aujourdhui())) {
    const remplace = u.role === "secretaire";
    taches.push({ nom: remplace ? "Mes souches à photographier" : "Souches à photographier", n: carnets.filter((c) => !c.photo && (!remplace || c.par === u.uid)).length });
    taches.push({ nom: "Écarts de souche signalés", n: carnets.filter((c) => ecarts.has(c.recuId) && (!remplace || c.par === u.uid)).length });
  }
  if (peutValiderCarte(u)) {
    const valides = new Set(d.validations_cartes.map((v) => v.code));
    taches.push({ nom: "Reçus à vérifier", n: carnets.filter((c) => c.photo && c.par !== u.uid && !verifies.has(c.recuId) && !ecarts.has(c.recuId)).length });
    taches.push({ nom: "Cartes à valider", n: d.cartes_membres.filter((c) => c.active && !valides.has(c.code)).length });
    taches.push({ nom: "Annulations à approuver", n: d.annulations.filter((a) => !d.annules.has(a.recuId) && refusees.get(a.recuId) !== a.rang && peutApprouverAnnulation(u, a.demandeePar)).length });
  }
  if (peutEditerFiches(u)) {
    taches.push({ nom: "Fiches incomplètes", n: d.membres.filter((m) => m.type === "personne" && m.statut === "actif" && (!m.dateNaissance || !m.prenom || !m.declarationLe)).length });
    taches.push({ nom: "Cartes à préparer", n: etats.filter(({ m, e }) => m.statut === "actif" && carteAProposer(m.id, e.adhesion.soldee, d.cartes_membres)).length });
  }
  taches.push({ nom: "Membres en retard", n: etats.filter(({ m, e }) => statutDeCotisation(m, e, mois).cle === "retard").length });
  return taches;
}

const heure = (iso: string) => {
  const d = new Date(iso);
  return `${formatDate(aujourdhui(d))} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" })}`;
};

export function Accueil() {
  const { utilisateur: u, enLigne, saisies, derniereSynchro, serie } = useMagasin();
  const attente = saisies.filter((s) => s.etat === "attente");
  const refusees = saisies.filter((s) => s.etat === "refusee");
  const taches = useTaches();
  const pluriel = attente.length > 1;

  return (
    <Coquille titre="Accueil" chemin="/" synchro={false}>
      <div className="card" style={enLigne ? { borderColor: "#1b7a2f" } : { borderColor: "#b98900", background: "#fff8e3" }}>
        <h2>{enLigne ? "En ligne" : "Hors ligne"}</h2>
        <p>
          {attente.length
            ? `${attente.length} saisie${pluriel ? "s" : ""} en attente. ${pluriel ? "Elles n'existent" : "Elle n'existe"} que sur cet appareil tant qu'${pluriel ? "elles ne sont pas envoyées" : "elle n'est pas envoyée"}.`
            : "Tout est envoyé."}
          {derniereSynchro && ` Dernière synchronisation : ${heure(derniereSynchro)}.`}
        </p>
        {attente.length > 0 && (
          <div>{attente.map((s) => <div className="dl" key={s.id}><span>{s.resume}</span><span>en attente</span></div>)}</div>
        )}
        <div className="row">
          {refusees.length > 0 && <span className="tag bad">{refusees.length} saisie{refusees.length > 1 ? "s" : ""} refusée{refusees.length > 1 ? "s" : ""}</span>}
          <span className="note">{serie ? `Série de cet appareil : ${serie}` : "Cet appareil n'a pas encore de série de numéros."}</span>
        </div>
        {refusees.map((s) => <div className="al bad" key={s.id}><strong>{s.resume}</strong><br />{s.motif}</div>)}
      </div>
      <h2>Bonjour, {u.nom}</h2>
      <div className="g3 fixe">
        {peutEncaisser(u, aujourdhui()) && <Lien a="/encaisser" className="btn">Encaisser une cotisation</Lien>}
        {peutEditerFiches(u) && <Lien a="/adhesion" className="btn">Nouvelle adhésion</Lien>}
        <Lien a="/membres" className="btn s">Chercher un membre</Lien>
      </div>
      <div className="g2 large">
        <div className="card">
          <h3>À faire</h3>
          <div>{taches.map((t) => <div className="dl" key={t.nom}><span>{t.nom}</span><span className="num">{t.n}</span></div>)}</div>
        </div>
        <div className="card">
          <h3>Modules de votre rôle</h3>
          <div className="row" style={{ gap: 8 }}>
            {modulesDuRole(u).map((m) => <span key={m} className={`tag module ${MODULES_DISPONIBLES.includes(m) ? "ok" : ""}`}>{m}</span>)}
          </div>
          <p className="note">Vert : disponible. Gris : à venir.</p>
        </div>
      </div>
    </Coquille>
  );
}
