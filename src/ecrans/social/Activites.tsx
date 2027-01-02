import { useState } from "react";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { etatActivite } from "../../domaine/projets";
import type { Utilisateur } from "../../domaine/roles";
import { lireEntier, TYPES_ACCOMPAGNEMENT, TYPES_FORMATION, type Accompagnement, type ActiviteSociale, type Formation, type TypeAccompagnement, type TypeFormation } from "../../domaine/social";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerActiviteSociale, validerActiviteSociale } from "../../donnees/social";
import { EtatDeValidation, SuiteDeValidation, useChamps, useMessage, Valider } from "../modules/commun";
import { CadreSocial, type Social } from "./commun";

const TITRES = { accompagnements: ["Accompagnement des femmes et des familles", "/beneficiaires/accompagnement"], formations: ["Formations et sensibilisation", "/beneficiaires/formations"] } as const;

/** Accompagnements, ou formations et sensibilisation : la chargée genre enregistre, le Directeur exécutif valide. */
export const ActivitesSociales = ({ genre, association = null }: { genre: ActiviteSociale; association?: string | null }) => (
  <CadreSocial titre={TITRES[genre][0]} chemin={TITRES[genre][1]}>{(d) => <Contenu key={genre} d={d} genre={genre} association={association} />}</CadreSocial>
);

const enregistre = (u: Utilisateur) => u.role === "chargee_genre" || u.role === "superadmin";
const PAR_PAGE = 30;

function Contenu({ d, genre, association }: { d: Social; genre: ActiviteSociale; association: string | null }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const [nombre, setNombre] = useState(PAR_PAGE);
  const [reprise, setReprise] = useState<Accompagnement | Formation | null>(null);
  const nomDe = (id: string | null) => d.associations.find((a) => a.id === id)?.nom ?? "Sans association";
  const liste = (genre === "accompagnements"
    ? d.accompagnements.filter((x) => !association || x.associationId === association).map((x) => ({ x, nom: `${TYPES_ACCOMPAGNEMENT[x.type]}, ${nomDe(x.associationId)}`, detail: `${x.participantes} participantes`, texte: x.compteRendu }))
    : d.formations.map((x) => ({ x, nom: x.theme, detail: [TYPES_FORMATION[x.type], x.lieu, `${x.femmes} femmes, ${x.hommes} hommes`].filter(Boolean).join(", "), texte: "" }))
  ).sort((a, b) => b.x.date.localeCompare(a.x.date) || b.x.le - a.x.le);
  const fini = () => { setReprise(null); message.ok("Enregistrée. Le Directeur exécutif la valide."); };
  const cle = `${reprise?.id}_${liste.length}`;
  return (
    <div className="cote">
      {enregistre(u) && (genre === "accompagnements" ? <SaisieAccompagnement key={cle} d={d} avant={reprise as Accompagnement | null} association={association} fini={fini} /> : <SaisieFormation key={cle} avant={reprise as Formation | null} fini={fini} />)}
      <div className="col">
        {message.affiche}
        {!liste.length && <div className="card">Aucune activité.</div>}
        {liste.slice(0, nombre).map(({ x, nom, detail, texte }) => {
          const v = d.validations.find((y) => y.id === x.id);
          const etat = etatActivite(x, v);
          return (
            <div className="card" key={x.id}>
              <div className="mt"><h2 className="petit">{nom}</h2><EtatDeValidation etat={etat} /></div>
              <p className="note">{formatDate(x.date)}, {detail}. Par {x.parNom}.</p>
              {texte && <p>{texte}</p>}
              {etat !== "a_valider" && <SuiteDeValidation v={v} />}
              {etat === "a_valider" && <Valider permis={(y) => y.role === "directeur"} auteurs={[x.par]} objet={`${nom}, ${formatDate(x.date)}`} decider={(oui, motif) => { validerActiviteSociale(u, genre, x, oui, motif); message.ok(oui ? "Activité validée." : "Activité renvoyée."); }} />}
              {etat === "renvoyee" && enregistre(u) && <button type="button" className="btn s" aria-label={`Corriger : ${nom}`} onClick={() => setReprise(x)}>Corriger</button>}
            </div>
          );
        })}
        {liste.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({liste.length - nombre})</button>}
        <p className="note">Une activité renvoyée ne compte pas dans les chiffres tant qu'elle n'est pas corrigée. N'écrivez pas ici le nom d'un enfant ou d'une famille suivis.</p>
      </div>
    </div>
  );
}

const dateFausse = (date: string) => (!date || date > aujourdhui() ? ["La date est à corriger."] : []);

function SaisieAccompagnement({ d, avant, association, fini }: { d: Social; avant: Accompagnement | null; association: string | null; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ associationId: avant?.associationId ?? association ?? "", type: avant?.type ?? ("activite" as string), date: avant?.date ?? aujourdhui(), participantes: avant ? String(avant.participantes) : "", compteRendu: avant?.compteRendu ?? "" }, message.effacer);
  function enregistrer() {
    const participantes = lireEntier(s.participantes);
    if (message.refuser([...(participantes ? [] : ["Indiquez le nombre de participantes."]), ...dateFausse(s.date)])) return;
    enregistrerActiviteSociale(u, "accompagnements", { associationId: s.associationId || null, type: s.type as TypeAccompagnement, date: s.date, participantes: participantes!, compteRendu: s.compteRendu.trim() }, avant ?? undefined);
    fini();
  }
  return (
    <div className="card">
      <h2 className="petit">{avant ? "Corriger l'activité" : "Nouvelle activité d'accompagnement"}</h2>
      <div className="g2 large">
        <label className="f">Association<select {...lier("associationId")}><option value="">Sans association</option>{d.associations.filter((a) => a.active || a.id === s.associationId).map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
        <label className="f">Type<select {...lier("type")}>{Object.entries(TYPES_ACCOMPAGNEMENT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Date<input type="date" max={aujourdhui()} {...lier("date")} /></label>
        <label className="f">Participantes<input inputMode="numeric" {...lier("participantes")} /></label>
      </div>
      <label className="f">Compte rendu<textarea maxLength={4000} rows={4} {...lier("compteRendu")} /></label>
      {message.affiche}
      <button type="button" className="btn" onClick={enregistrer}>Enregistrer</button>
    </div>
  );
}

function SaisieFormation({ avant, fini }: { avant: Formation | null; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ theme: avant?.theme ?? "", type: avant?.type ?? ("formation" as string), date: avant?.date ?? aujourdhui(), lieu: avant?.lieu ?? "", femmes: avant ? String(avant.femmes) : "", hommes: avant ? String(avant.hommes) : "" }, message.effacer);
  function enregistrer() {
    const femmes = lireEntier(s.femmes);
    const hommes = lireEntier(s.hommes);
    if (message.refuser([...(s.theme.trim() ? [] : ["Indiquez le thème."]), ...(femmes === null || hommes === null || femmes + hommes === 0 ? ["Indiquez le nombre de personnes présentes."] : []), ...dateFausse(s.date)])) return;
    enregistrerActiviteSociale(u, "formations", { theme: s.theme.trim(), type: s.type as TypeFormation, date: s.date, lieu: s.lieu.trim(), femmes: femmes!, hommes: hommes! }, avant ?? undefined);
    fini();
  }
  return (
    <div className="card">
      <h2 className="petit">{avant ? "Corriger l'activité" : "Nouvelle formation ou sensibilisation"}</h2>
      <label className="f">Thème<input maxLength={300} {...lier("theme")} /></label>
      <div className="g2 large">
        <label className="f">Type<select {...lier("type")}>{Object.entries(TYPES_FORMATION).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Date<input type="date" max={aujourdhui()} {...lier("date")} /></label>
        <label className="f">Lieu<input maxLength={300} {...lier("lieu")} /></label>
        <label className="f">Femmes présentes<input inputMode="numeric" {...lier("femmes")} /></label>
        <label className="f">Hommes présents<input inputMode="numeric" {...lier("hommes")} /></label>
      </div>
      {message.affiche}
      <button type="button" className="btn" onClick={enregistrer}>Enregistrer</button>
    </div>
  );
}
