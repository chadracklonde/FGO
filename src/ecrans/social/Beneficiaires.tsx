import { useState } from "react";
import { useAction } from "../../composants/action";
import { annoncer } from "../../composants/Annonce";
import { Lien } from "../../composants/Route";
import { aujourdhui } from "../../domaine/mois";
import { peutVoirBeneficiaires, peutVoirChiffresSociaux } from "../../domaine/roles";
import { lireEntier, numeroDeBeneficiaire, SITUATIONS, type AssociationFeminine, type DossierSensible } from "../../domaine/social";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerAssociationFeminine, enregistrerBeneficiaire, creerDossier } from "../../donnees/social";
import { Chiffres, leJour, Ligne, Puces, useChamps, useMessage } from "../modules/commun";
import { CadreSocial, totaux, type Social } from "./commun";

export const Beneficiaires = () => <CadreSocial titre="Bénéficiaires et associations féminines" chemin="/beneficiaires" ouvert={peutVoirChiffresSociaux}>{(d) => <Contenu d={d} />}</CadreSocial>;

const PAR_PAGE = 50;

function Contenu({ d }: { d: Social }) {
  const { utilisateur: u } = useMagasin();
  const cetteAnnee = Number(aujourdhui().slice(0, 4));
  const [annee, setAnnee] = useState(cetteAnnee);
  const [vue, setVue] = useState<"p" | "a">("p");
  const annees = [...new Set([cetteAnnee, ...d.statistiques.map((s) => s.annee)])].sort((a, b) => b - a);
  const t = totaux(d, annee);
  return (
    <>
      {annees.length > 1 && <label className="f">Année<select value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>{annees.map((a) => <option key={a}>{a}</option>)}</select></label>}
      {t ? <Chiffres liste={[["Personnes suivies", t.personnes], ["Associations féminines", t.associations], ["Enfants et familles suivis", t.enfants + t.familles], [`Aides remises en ${annee}`, t.aides]]} /> : <div className="card">Aucun chiffre pour {annee}.</div>}
      {t && <p className="note">Une aide compte quand sa décharge signée est jointe à la fiche.</p>}
      {!peutVoirBeneficiaires(u) ? (
        <div className="card">
          {t && <><Ligne nom={`Femmes accompagnées en ${annee}`}>{t.femmesAccompagnees}</Ligne><Ligne nom={`Femmes formées en ${annee}`}>{t.femmesFormees}</Ligne><Ligne nom={`Hommes formés en ${annee}`}>{t.hommesFormes}</Ligne><Ligne nom={`Dossiers de protection ouverts en ${annee}`}>{t.dossiersOuverts}</Ligne><p className="note">Chiffres du {leJour((t as { le?: number }).le ?? Date.now())}.</p></>}
          <p className="note">{u.role === "president" ? "Le Président voit des totaux." : "Vous voyez des totaux."} Les noms et les dossiers ne sont pas affichés.</p>
        </div>
      ) : (
        <>
          <Puces nom="Liste" actif={vue} choisir={setVue} choix={[["p", "Personnes"], ["a", "Associations féminines"]] as const} />
          {vue === "p" ? <Personnes d={d} /> : <Associations d={d} />}
        </>
      )}
    </>
  );
}

const simplifier = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Personnes({ d }: { d: Social }) {
  const [q, setQ] = useState("");
  const [form, setForm] = useState(false);
  const [nombre, setNombre] = useState(PAR_PAGE);
  const message = useMessage();
  const cherche = simplifier(q.trim());
  const suivis = d.dossiers?.filter((x) => !x.closLe).length ?? 0;
  const rows = d.beneficiaires.map((b) => ({ cle: b.id, nom: b.nom, numero: numeroDeBeneficiaire(b), situation: b.situation, association: d.associations.find((a) => a.id === b.associationId)?.nom ?? ""}))
    .filter((r) => !cherche || simplifier(`${r.nom} ${r.numero}`).includes(cherche)).sort((a, b) => a.nom.localeCompare(b.nom));
  return (
    <>
      <div className="card">
        <label className="f">Rechercher<input type="search" placeholder="Nom ou numéro" value={q} onChange={(e) => { setQ(e.target.value); setNombre(PAR_PAGE); }} /></label>
        <div className="mt"><b className="num">{rows.length} fiche{rows.length > 1 ? "s affichées" : " affichée"}</b>{!form && <button type="button" className="btn s" onClick={() => { setForm(true); message.effacer(); }}>Nouveau bénéficiaire</button>}</div>
        {message.affiche}
        {d.dossiers && <div className="mt"><span className="note">Dossiers sensibles suivis : {suivis}. Ils ne sont pas dans cette liste.</span><Lien a="/beneficiaires/dossiers" className="chip">Dossiers sensibles</Lien></div>}
      </div>
      {form && <Nouveau fini={(texte) => { setForm(false); if (texte) message.ok(texte); }} />}
      <div className="card">
        {!rows.length && <p>Aucune fiche.</p>}
        {rows.slice(0, nombre).map((r) => (
          <div className="ligne8" key={r.cle}>
            <div className="mt"><b>{r.nom}</b><span className="tag">Ordinaire</span></div>
            <div className="mt"><span className="note">{[r.numero, r.situation, r.association].filter(Boolean).join(", ")}</span><Lien a={`/beneficiaires/fiche?beneficiaire=${r.cle}`} className="chip" titre={`Fiche : ${r.nom}`}>Fiche</Lien></div>
          </div>
        ))}
        {rows.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({rows.length - nombre})</button>}
      </div>
    </>
  );
}

function Nouveau({ fini }: { fini: (texte?: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { lancer, attente, avis } = useAction();
  // Le super administrateur n'ouvre pas de dossier sensible.
  const ouvre = u.role !== "superadmin";
  const { s, lier } = useChamps({ nom: "", situation: "", type: "enfant", motif: "", tuteur: "" }, message.effacer);
  const [coche, setCoche] = useState(false);
  const orphelin = s.situation === "Orphelin";
  const sensible = ouvre && (coche || orphelin);
  function enregistrer() {
    if (message.refuser([
      ...(s.nom.trim() ? [] : ["Indiquez les noms."]),
      ...(sensible || s.situation ? [] : ["Choisissez la situation."]),
      ...(sensible && !s.motif.trim() ? ["Écrivez le motif."] : []),
      ...(!ouvre && orphelin ? ["Un dossier d'enfant s'ouvre par la Chargée Genre ou le Directeur exécutif."] : []),
    ])) return;
    // Un dossier sensible s'enregistre au serveur, jamais sur l'appareil : la saisie reste à l'écran jusqu'à sa réponse.
    if (sensible) return void lancer(() => creerDossier(u, { type: s.type as DossierSensible["type"], nom: s.nom.trim(), motif: s.motif.trim(), tuteur: s.tuteur.trim(), ouvertLe: aujourdhui() }), "").then((fait) => fait && fini("Dossier sensible enregistré."));
    enregistrerBeneficiaire(u, { nom: s.nom.trim(), situation: s.situation, dateNaissance: null, sexe: "", adresse: "", telephone: "", associationId: null, membreId: null, besoins: "" });
    fini("Fiche enregistrée. Ouvrez-la pour la compléter.");
  }
  return (
    <div className="card">
      <h2 className="petit">Nouveau bénéficiaire</h2>
      <div className="g2 large">
        <label className="f">Noms<input maxLength={300} autoComplete="off" {...lier("nom")} /></label>
        <label className="f">Situation<select {...lier("situation")}><option value="">Choisir</option>{SITUATIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      {ouvre && <label className="ck"><input type="checkbox" checked={sensible} disabled={orphelin} onChange={(e) => setCoche(e.target.checked)} />Dossier sensible (enfant ou famille) : réservé à la Chargée Genre et au Directeur exécutif</label>}
      {sensible && (
        <>
          <div className="g2 large">
            <label className="f">Dossier<select {...lier("type")}><option value="enfant">Enfant</option><option value="famille">Famille</option></select></label>
            <label className="f">Tuteur ou responsable<input maxLength={300} autoComplete="off" {...lier("tuteur")} /></label>
          </div>
          <p className="note">L'enregistrement demande une connexion. Rien de ce dossier n'est gardé sur l'appareil.</p>
          <label className="f">Motif du suivi<textarea maxLength={4000} {...lier("motif")} /></label>
        </>
      )}
      {message.affiche}
      {avis}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" disabled={attente} onClick={enregistrer}>Enregistrer</button><button type="button" className="btn s" onClick={() => fini()}>Renoncer</button></div>
    </div>
  );
}

function Associations({ d }: { d: Social }) {
  const [saisie, setSaisie] = useState<AssociationFeminine | "nouvelle" | null>(null);
  return (
    <>
      {saisie ? <SaisieAssociation key={saisie === "nouvelle" ? "" : saisie.id} avant={saisie === "nouvelle" ? undefined : saisie} fini={() => setSaisie(null)} /> : <button type="button" className="btn s" onClick={() => setSaisie("nouvelle")}>Nouvelle association</button>}
      <div className="card">
        {!d.associations.length && <p>Aucune association.</p>}
        {[...d.associations].sort((a, b) => a.nom.localeCompare(b.nom)).map((a) => (
          <div className="ligne8" key={a.id}>
            <div className="mt"><b>{a.nom}</b><span className={`tag ${a.active ? "ok" : ""}`}>{a.active ? "Active" : "Inactive"}</span></div>
            <span className="note">{[`${a.membres} membres`, a.activite, a.referente && `référente : ${a.referente}`, a.telephone].filter(Boolean).join(", ")}</span>
            <div className="row" style={{ gap: 8 }}><Lien a={`/beneficiaires/accompagnement?association=${a.id}`} className="chip" titre={`Activités : ${a.nom}`}>Activités</Lien><button type="button" className="chip" aria-label={`Modifier : ${a.nom}`} onClick={() => setSaisie(a)}>Modifier</button></div>
          </div>
        ))}
      </div>
    </>
  );
}

function SaisieAssociation({ avant, fini }: { avant: AssociationFeminine | undefined; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ nom: avant?.nom ?? "", membres: avant ? String(avant.membres) : "", activite: avant?.activite ?? "", referente: avant?.referente ?? "", telephone: avant?.telephone ?? "" }, message.effacer);
  const [active, setActive] = useState(avant?.active ?? true);
  function enregistrer() {
    const membres = lireEntier(s.membres);
    if (message.refuser([...(s.nom.trim() ? [] : ["Indiquez le nom."]), ...(membres === null ? ["Le nombre de membres est à corriger."] : [])])) return;
    enregistrerAssociationFeminine(u, { nom: s.nom.trim(), membres: membres!, activite: s.activite.trim(), referente: s.referente.trim(), telephone: s.telephone.trim(), active }, avant);
    annoncer(avant ? "Association modifiée." : "Association enregistrée.");
    fini();
  }
  return (
    <div className="card">
      <h2 className="petit">{avant ? "Modifier l'association" : "Nouvelle association féminine"}</h2>
      <div className="g2 large">
        <label className="f">Nom de l'association<input maxLength={300} {...lier("nom")} /></label>
        <label className="f">Membres<input inputMode="numeric" {...lier("membres")} /></label>
        <label className="f">Activité<input maxLength={300} {...lier("activite")} /></label>
        <label className="f">Référente<input maxLength={300} {...lier("referente")} /></label>
        <label className="f">Téléphone<input inputMode="tel" maxLength={300} {...lier("telephone")} /></label>
      </div>
      <label className="ck"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />Association active</label>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={enregistrer}>Enregistrer l'association</button><button type="button" className="btn s" onClick={fini}>Renoncer</button></div>
    </div>
  );
}
