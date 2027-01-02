import { useState, type ReactNode } from "react";
import { annoncer } from "../../composants/Annonce";
import { NotesAssistance } from "../../composants/Assistance";
import { Portrait } from "../../composants/Portrait";
import { aller, Lien } from "../../composants/Route";
import { AGENT_VIDE, changerConditions, conditionsDuMois, controlerAgent, controlerConditions, controlerConge, engagementTermine, STATUTS_AGENT, type Agent, type FicheAgent as Champs, numeroDAgent } from "../../domaine/agents";
import { nomComplet } from "../../domaine/membre";
import { ajouterMois, aujourdhui, formatDate, moisDe, nomLong, suiteDeMois } from "../../domaine/mois";
import { formatMontant, lireMontant } from "../../domaine/montants";
import { controlerAvance, ecritureDePaie, restesDesAvances } from "../../domaine/paie";
import { peutGererAgents, peutGererPaie, peutVoirPaie } from "../../domaine/roles";
import { enCours } from "../../domaine/service";
import type { Devise } from "../../domaine/types";
import { creerAgent, fixerConditions, modifierAgent, noterConge } from "../../donnees/agents";
import { agir } from "../../donnees/assistance";
import { reduirePhoto, reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { demanderAvance } from "../../donnees/paie";
import { terminerEngagement } from "../../donnees/service";
import { useFinances } from "../../donnees/suivi";
import { BoutonPhoto, useTaux, type Finances } from "../finances/commun";
import { CadreAgents, ChoisirAgent, useImageAgent, type Agents } from "./commun";

/** Ouvre la fiche d'un agent, ou le formulaire d'un nouvel agent. */
export const FicheAgent = ({ agentId, nouveau = false }: { agentId: string | null; nouveau?: boolean }) => (
  <CadreAgents titre={nouveau ? "Nouvel agent" : "Fiche d'un agent"} chemin="/agents/fiche">
    {(a) => {
      const agent = a.agents.find((x) => x.id === agentId);
      return nouveau ? <Nouveau /> : agent ? <Contenu a={a} agent={agent} /> : <ChoisirAgent a={a} chemin="/agents/fiche" />;
    }}
  </CadreAgents>
);

const Ligne = ({ nom, children }: { nom: string; children: ReactNode }) => <div className="dl"><span>{nom}</span><span className="num">{children}</span></div>;
const Erreur = ({ texte }: { texte: string }) => (texte ? <div className="al bad" role="alert">{texte}</div> : null);

function Nouveau() {
  const { utilisateur: u } = useMagasin();
  const [photo, setPhoto] = useState<string | null>(null);
  const [contrat, setContrat] = useState<string | null>(null);
  if (!peutGererAgents(u)) return <div className="card">Votre rôle ne permet pas d'ajouter un agent.</div>;
  return (
    <div className="card">
      <div className="row"><Portrait photo={photo} absente={false} nom="Photo de l'agent" /><div className="col">
        <BoutonPhoto texte={photo ? "Reprendre la photo" : "Photographier l'agent"} reduire={reduirePhoto} choisie={setPhoto} />
        <BoutonPhoto texte={contrat ? "Reprendre le contrat" : "Photographier le contrat"} reduire={reduireSouche} choisie={setContrat} />
        {contrat && <span className="note">Contrat photographié.</span>}
      </div></div>
      <Formulaire depart={AGENT_VIDE} enregistrer={(f) => { const a = creerAgent(u, f, { photo, contrat }); aller(`/agents/fiche?agent=${a.id}`); annoncer(`Agent ${numeroDAgent(a.matricule)} enregistré.`); }} />
      <p className="note">Le comptable saisit ensuite le salaire et les primes, dans « Rémunération ».</p>
    </div>
  );
}

const TEXTES: [keyof Champs, string][] = [["nom", "Nom"], ["postnom", "Postnom"], ["prenom", "Prénom"], ["fonction", "Fonction"], ["service", "Service"], ["lieuNaissance", "Lieu de naissance"], ["adresse", "Adresse"], ["telephone", "Téléphone"], ["email", "E-mail"]];

function Formulaire({ depart, enregistrer }: { depart: Champs; enregistrer: (f: Champs) => void }) {
  const { membres } = useMagasin();
  const [f, setF] = useState(depart);
  const [erreur, setErreur] = useState("");
  const changer = (x: Partial<Champs>) => { setF({ ...f, ...x }); setErreur(""); };
  const date = (k: "dateNaissance" | "debut" | "fin", nom: string, vide: null | "") => <label className="f">{nom}<input type="date" value={f[k] ?? ""} onChange={(e) => changer({ [k]: e.target.value || vide })} /></label>;
  return (
    <>
      <div className="g2 large">
        {TEXTES.map(([k, nom]) => <label className="f" key={k}>{nom}<input type={k === "email" ? "email" : "text"} value={f[k] ?? ""} onChange={(e) => changer({ [k]: e.target.value })} /></label>)}
        {date("dateNaissance", "Date de naissance", null)}
        <label className="f">Sexe<select value={f.sexe} onChange={(e) => changer({ sexe: e.target.value })}><option value="">Non précisé</option><option>Féminin</option><option>Masculin</option></select></label>
        <label className="f">Statut<select value={f.statut} onChange={(e) => changer({ statut: e.target.value as Champs["statut"] })}>{Object.entries(STATUTS_AGENT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        {date("debut", "Début", "")}
        {date("fin", "Fin du contrat", null)}
        <label className="f">Fiche de membre de la même personne<select value={f.membreId ?? ""} onChange={(e) => changer({ membreId: e.target.value || null })}><option value="">Aucune</option>{[...membres].sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr")).map((m) => <option key={m.id} value={m.id}>{nomComplet(m)} · {m.numero}</option>)}</select></label>
      </div>
      <Erreur texte={erreur} />
      <button type="button" className="btn" onClick={() => { const motifs = controlerAgent(f); if (motifs.length) setErreur(motifs.join(" ")); else enregistrer(f); }}>Enregistrer</button>
    </>
  );
}

const ONGLETS = ["Identité", "Rémunération", "Paiements", "Avances", "Congés"] as const;

function Contenu({ a, agent }: { a: Agents; agent: Agent }) {
  const { utilisateur: u, membres } = useMagasin();
  const gere = peutGererAgents(u);
  const gerePaie = peutGererPaie(u);
  const onglets = peutVoirPaie(u) ? ONGLETS : (["Identité", "Congés"] as const);
  const jour = aujourdhui();
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]>("Identité");
  const [edition, setEdition] = useState(false);
  const [ok, setOk] = useState("");
  const [nouvellePhoto, setNouvellePhoto] = useState<string | null>(null);
  const photo = useImageAgent("photos_agents", agent.id);
  const f = useFinances(onglet === "Paiements" || onglet === "Avances");
  const fini = engagementTermine(agent, jour);
  const membre = membres.find((m) => m.id === agent.membreId);
  const { id: _, matricule: __, creePar: ___, ...champs } = agent;

  return (
    <>
      <div className="card">
        <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
          <Portrait photo={nouvellePhoto ?? photo} absente={false} nom="Photo de l'agent" />
          <div className="col" style={{ gap: 6, minWidth: 0 }}>
            <h2>{nomComplet(agent)}</h2>
            <div>{[agent.fonction, agent.service].filter(Boolean).join(" · ")}</div>
            <div className="row" style={{ gap: 6 }}><span className="tag">{numeroDAgent(agent.matricule)}</span><span className="tag">{STATUTS_AGENT[agent.statut]}</span><span className={`tag ${fini ? "bad" : "ok"}`}>{fini ? "Terminé" : "En poste"}</span></div>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Lien a={`/agents/carte?agent=${agent.id}`} className="btn">Carte de service</Lien>
          {gere && <button type="button" className="btn s" onClick={() => { setEdition(!edition); setOnglet("Identité"); setOk(""); }}>{edition ? "Abandonner" : "Modifier"}</button>}
          {edition && <BoutonPhoto texte="Reprendre la photo" reduire={reduirePhoto} choisie={(x) => { modifierAgent(u, agent, {}, { photo: x }); setNouvellePhoto(x); setOk("Photo enregistrée."); }} />}
        </div>
        {ok && <div className="al ok" role="status">{ok}</div>}
      </div>
      <div className="row" style={{ gap: 8 }} role="group" aria-label="Rubriques de la fiche">{onglets.map((t) => <button type="button" key={t} className={`chip ${onglet === t ? "on" : ""}`} aria-pressed={onglet === t} onClick={() => { setOnglet(t); setOk(""); }}>{t}</button>)}</div>

      {onglet === "Identité" && (
        <div className="card">
          <h2 className="petit">Identité et engagement</h2>
          {edition ? <Formulaire depart={champs} enregistrer={(x) => { modifierAgent(u, agent, x); setEdition(false); setOk("Fiche enregistrée. L'ancienne valeur reste dans le journal."); }} /> : (
            <div>
              <Ligne nom="Lieu et date de naissance">{[agent.lieuNaissance, agent.dateNaissance && formatDate(agent.dateNaissance)].filter(Boolean).join(", ") || "—"}</Ligne>
              <Ligne nom="Adresse">{agent.adresse || "—"}</Ligne><Ligne nom="Téléphone">{agent.telephone || "—"}</Ligne><Ligne nom="E-mail">{agent.email || "—"}</Ligne>
              <Ligne nom="Début">{formatDate(agent.debut)}</Ligne><Ligne nom="Fin du contrat">{agent.fin ? formatDate(agent.fin) : "Sans date"}</Ligne>
              {membre && <Ligne nom="Fiche de membre"><Lien a={`/fiche?membre=${membre.id}`}>{membre.numero}</Lien></Ligne>}
            </div>
          )}
          <Contrat agent={agent} gere={gere} />
          <NotesAssistance objet={`agents/${agent.id}`} dans={a.assistances} />
        </div>
      )}
      {onglet === "Rémunération" && <Remuneration a={a} agent={agent} gere={gerePaie} />}
      {(onglet === "Paiements" || onglet === "Avances") && (f ? (onglet === "Paiements" ? <Paiements a={a} f={f} agent={agent} /> : <Avances a={a} f={f} agent={agent} gere={gerePaie} />) : <p role="status">Chargement des finances…</p>)}
      {onglet === "Congés" && <Conges a={a} agent={agent} gere={gere} />}
      {gere && <Fin a={a} agent={agent} fini={fini} />}
    </>
  );
}

function Contrat({ agent, gere }: { agent: Agent; gere: boolean }) {
  const { utilisateur: u } = useMagasin();
  const [vu, setVu] = useState(false);
  const [pris, setPris] = useState<string | null>(null);
  const lu = useImageAgent("contrats", agent.id, vu && !pris);
  const image = pris ?? lu;
  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn s" aria-expanded={vu} onClick={() => setVu(!vu)}>{vu ? "Masquer le contrat" : "Voir le contrat"}</button>
        {gere && <BoutonPhoto texte="Photographier le contrat" reduire={reduireSouche} choisie={(x) => { modifierAgent(u, agent, {}, { contrat: x }); annoncer("Contrat enregistré."); setPris(x); setVu(true); }} />}
      </div>
      {vu && (image ? <a href={image} target="_blank" rel="noopener"><img className="souche grande" src={image} alt="Contrat" /></a> : <div className="vide"><span className="note">{image === undefined ? "Chargement…" : "Aucune photo du contrat, ou pas encore reçue sur cet appareil."}</span></div>)}
    </>
  );
}

function Remuneration({ a, agent, gere }: { a: Agents; agent: Agent; gere: boolean }) {
  const { utilisateur: u } = useMagasin();
  const mois = moisDe(aujourdhui());
  const liste = a.remunerations.find((r) => r.id === agent.id)?.conditions ?? [];
  const [s, setS] = useState({ element: "salaire", prime: "", montant: "", devise: (conditionsDuMois(liste, mois)?.salaire?.devise ?? "USD") as Devise, depuis: mois });
  const [erreur, setErreur] = useState("");
  const changer = (x: Partial<typeof s>) => { setS({ ...s, ...x }); setErreur(""); };
  const debut = moisDe(agent.debut) < mois ? moisDe(agent.debut) : mois;

  function ajouter() {
    const montant = lireMontant(s.montant, s.devise);
    if (montant === null) return setErreur("Indiquez le montant.");
    if (s.element === "prime" && !s.prime.trim()) return setErreur("Nommez la prime.");
    const c = changerConditions(liste, s.depuis, s.element === "prime" ? s.prime : null, { montant, devise: s.devise });
    const motifs = controlerConditions(c);
    if (motifs.length) return setErreur(motifs.join(" "));
    fixerConditions(u, agent, liste, c);
    annoncer(s.element === "prime" ? "Prime enregistrée." : "Salaire enregistré.");
    setS({ ...s, montant: "", prime: "" });
  }

  return (
    <div className="card">
      <h2 className="petit">Salaire et primes</h2>
      {!liste.length && <p>Aucun montant n'est encore saisi.</p>}
      {[...liste].reverse().map((c) => (
        <div key={c.depuis}>
          <b>À partir de {nomLong(c.depuis).toLowerCase()}</b>
          {c.salaire && <Ligne nom="Salaire de base">{formatMontant(c.salaire.montant, c.salaire.devise)}</Ligne>}
          {c.primes.map((p) => <Ligne key={p.libelle} nom={p.libelle}>{formatMontant(p.montant, p.devise)}</Ligne>)}
        </div>
      ))}
      {gere && (
        <>
          <div className="trois">
            <label className="f">Élément<select value={s.element} onChange={(e) => changer({ element: e.target.value })}><option value="salaire">Salaire de base</option><option value="prime">Prime</option></select></label>
            {s.element === "prime" && <label className="f">Nom de la prime<input value={s.prime} onChange={(e) => changer({ prime: e.target.value })} /></label>}
            <label className="f">Montant<input inputMode="decimal" value={s.montant} onChange={(e) => changer({ montant: e.target.value })} /></label>
            <label className="f">Devise<select value={s.devise} onChange={(e) => changer({ devise: e.target.value as Devise })}><option>USD</option><option>CDF</option></select></label>
            <label className="f">À partir de<select value={s.depuis} onChange={(e) => changer({ depuis: e.target.value })}>{suiteDeMois(debut, ajouterMois(mois, 6)).map((m) => <option key={m} value={m}>{nomLong(m).toLowerCase()}</option>)}</select></label>
          </div>
          <Erreur texte={erreur} />
          <button type="button" className="btn s" onClick={ajouter}>Ajouter ce montant</button>
        </>
      )}
      <p className="note">Un nouveau montant laisse intactes les paies déjà faites. Pour retirer une prime, saisissez 0 sous le même nom.</p>
    </div>
  );
}

function Paiements({ a, f, agent }: { a: Agents; f: Finances; agent: Agent }) {
  const refusees = new Set(a.refus_paies.map((x) => x.id));
  const lignes = a.paies.filter((p) => agent.id in p.lignes && !refusees.has(p.id)).sort((x, y) => y.id.localeCompare(x.id));
  return (
    <div className="card">
      <h2 className="petit">Paiements</h2>
      {!lignes.length && <p>Aucune paie pour cet agent.</p>}
      <div>{lignes.map((p) => {
        const { net } = p.lignes[agent.id]!;
        const e = f.ecritures.find((x) => (["USD", "CDF"] as const).some((d) => x.id === ecritureDePaie(p.id, d)) && !f.annulees.has(x.id));
        const somme = (["USD", "CDF"] as const).filter((d) => net[d]).map((d) => formatMontant(net[d], d)).join(" et ") || formatMontant(0, "USD");
        return <Ligne key={p.id} nom={nomLong(p.mois)}>{somme} net, {e ? `payé le ${formatDate(e.date)}` : "pas encore payé"} · <Lien a={`/agents/bulletin?paie=${p.id}&agent=${agent.id}`}>Bulletin</Lien></Ligne>;
      })}</div>
    </div>
  );
}

function Avances({ a, f, agent, gere }: { a: Agents; f: Finances; agent: Agent; gere: boolean }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const annulees = new Set(f.annulees.keys());
  const restes = restesDesAvances(a.avances, a.paies, new Set(a.refus_paies.map((x) => x.id)), f.ecritures, annulees);
  const siennes = a.avances.filter((x) => x.agentId === agent.id).sort((x, y) => y.date.localeCompare(x.date));
  const c = conditionsDuMois(a.remunerations.find((r) => r.id === agent.id)?.conditions ?? [], moisDe(jour));
  const devises = [...new Set([c?.salaire?.devise, ...(c?.primes.map((p) => p.devise) ?? [])])].filter((d) => d !== undefined);
  const [s, setS] = useState({ montant: "", mensualite: "", devise: devises[0] ?? ("USD" as Devise), motif: "" });
  const [erreur, setErreur] = useState("");
  const [ok, setOk] = useState("");
  const t = useTaux(f);
  const changer = (x: Partial<typeof s>) => { setS({ ...s, ...x }); setErreur(""); setOk(""); };
  const etat = (id: string) => {
    const decision = f.decisions_depenses.find((x) => x.id === id);
    if (annulees.has(id)) return "annulée";
    if (decision && !decision.approuve) return "refusée";
    if (!f.ecritures.some((e) => e.id === id)) return decision ? "approuvée, à payer" : "à approuver";
    const x = siennes.find((y) => y.id === id)!;
    return restes.get(id) ? `reste ${formatMontant(restes.get(id)!, x.devise)}` : "remboursée";
  };

  function demander() {
    const saisie = { montant: lireMontant(s.montant, s.devise), mensualite: lireMontant(s.mensualite, s.devise), devise: s.devise, motif: s.motif, taux: t.taux, tauxConfirme: t.confirme, date: jour };
    const motifs = controlerAvance(saisie, jour, devises);
    if (motifs.length) return setErreur(motifs.join(" "));
    agir(u, peutGererPaie, () => {
      demanderAvance(u, agent, { ...saisie, montant: saisie.montant!, mensualite: saisie.mensualite! });
      setS({ ...s, montant: "", mensualite: "", motif: "" });
      t.remettre();
      setOk("Demande envoyée. L'avance se paie après approbation.");
    });
  }

  return (
    <div className="card">
      <h2 className="petit">Avances</h2>
      <div>{siennes.map((x) => <Ligne key={x.id} nom={`${formatDate(x.date)}, ${formatMontant(x.montant, x.devise)}`}>{etat(x.id)}</Ligne>)}</div>
      {!siennes.some((x) => restes.get(x.id)) && <p className="note">Aucune avance en cours.</p>}
      {gere && (!devises.length ? <p className="note">Saisissez d'abord un salaire ou une prime : l'avance se retient sur la paie.</p> : (
        <>
          <div className="trois">
            <label className="f">Montant de l'avance<input inputMode="decimal" value={s.montant} onChange={(e) => changer({ montant: e.target.value })} /></label>
            <label className="f">Devise<select value={s.devise} onChange={(e) => changer({ devise: e.target.value as Devise })}>{devises.map((d) => <option key={d}>{d}</option>)}</select></label>
            <label className="f">À retenir chaque mois<input inputMode="decimal" value={s.mensualite} onChange={(e) => changer({ mensualite: e.target.value })} /></label>
            <label className="f">Motif<input value={s.motif} onChange={(e) => changer({ motif: e.target.value })} /></label>
            {t.champ}
          </div>
          {t.confirmation}
          <Erreur texte={erreur} />
          {ok && <div className="al ok" role="status">{ok} <Lien a="/finances/approbations">Voir les dépenses à approuver</Lien></div>}
          <button type="button" className="btn s" onClick={demander}>Demander cette avance</button>
        </>
      ))}
    </div>
  );
}

function Conges({ a, agent, gere }: { a: Agents; agent: Agent; gere: boolean }) {
  const { utilisateur: u } = useMagasin();
  const [s, setS] = useState({ de: "", a: "", motif: "Congé annuel" });
  const [erreur, setErreur] = useState("");
  const changer = (x: Partial<typeof s>) => { setS({ ...s, ...x }); setErreur(""); };
  const jours = (de: string, fin: string) => Math.round((Date.parse(fin) - Date.parse(de)) / 86_400_000) + 1;
  const liste = a.conges.filter((c) => c.agentId === agent.id).sort((x, y) => y.de.localeCompare(x.de));
  return (
    <div className="card">
      <h2 className="petit">Congés</h2>
      {!liste.length && <p>Aucun congé noté.</p>}
      <div>{liste.map((c) => <Ligne key={c.id} nom={`Du ${formatDate(c.de)} au ${formatDate(c.a)}`}>{c.motif}, {jours(c.de, c.a)} jour{jours(c.de, c.a) > 1 ? "s" : ""}</Ligne>)}</div>
      {gere && (
        <>
          <div className="trois">
            <label className="f">Du<input type="date" value={s.de} onChange={(e) => changer({ de: e.target.value })} /></label>
            <label className="f">Au<input type="date" value={s.a} onChange={(e) => changer({ a: e.target.value })} /></label>
            <label className="f">Motif<input value={s.motif} onChange={(e) => changer({ motif: e.target.value })} /></label>
          </div>
          <Erreur texte={erreur} />
          <button type="button" className="btn s" onClick={() => { const motifs = controlerConge(s); if (motifs.length) return setErreur(motifs.join(" ")); noterConge(u, agent, s); annoncer("Congé noté."); setS({ de: "", a: "", motif: "Congé annuel" }); }}>Noter un congé</button>
        </>
      )}
      <p className="note">Les jours sont comptés du premier au dernier, repos compris.</p>
    </div>
  );
}

function Fin({ a, agent, fini }: { a: Agents; agent: Agent; fini: boolean }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const [confirme, setConfirme] = useState(false);
  const [fin, setFin] = useState(jour);
  const cartes = a.cartes_service.filter((c) => c.agentId === agent.id && enCours(c));
  return (
    <div className="card">
      <h2 className="petit">Fin d'engagement</h2>
      {fini && <div className="al bad" role="status">Engagement terminé le {formatDate(agent.fin!)}.{!cartes.length && " Aucune carte de service en cours."}</div>}
      {(!fini || cartes.length > 0) && (
        <>
          {confirme && (
            <>
              <label className="f">Dernier jour<input type="date" min={agent.debut} max={jour} value={fin} onChange={(e) => setFin(e.target.value)} /></label>
              {cartes.length > 0 && <div className="al warn">La carte de service passera à « annulée » et son code QR dira qu'elle n'est plus valable.</div>}
            </>
          )}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn s" disabled={confirme && (!fin || fin > jour || fin < agent.debut)} onClick={() => { if (!confirme) return setConfirme(true); terminerEngagement(u, agent, fin, cartes); setConfirme(false); annoncer("Fin d'engagement enregistrée."); }}>{confirme ? `Confirmer la fin au ${fin ? formatDate(fin) : "…"}` : fini ? "Annuler la carte restée active" : "Mettre fin à l'engagement"}</button>
            {confirme && <button type="button" className="chip" onClick={() => setConfirme(false)}>Renoncer</button>}
          </div>
        </>
      )}
    </div>
  );
}
