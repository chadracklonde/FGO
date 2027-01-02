import { useState } from "react";
import { VoirImage } from "../../composants/Image";
import { controlerCourrier, ORIENTATIONS, prochainCourrier, prochaineCote, suiteSuivante, SUITES, type Archive, type Courrier, type SensCourrier, type Suite } from "../../domaine/courrier";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutTenirCourrier, peutVoirCourrier } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { archiverCourrier, inscrireCourrier, marquerTraite } from "../../donnees/courrier";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { BoutonPhoto } from "../finances/commun";
import { Cadre, Puces, useChamps, useMessage } from "../modules/commun";

export function Registre() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirCourrier(u);
  const { liste: courriers } = useListe<Courrier>(ouvert ? "courriers" : null);
  const { liste: archives } = useListe<Archive>(ouvert ? "archives" : null);
  return <Cadre titre="Courrier reçu et envoyé" chemin="/courrier" ouvert={ouvert} donnees={courriers && archives ? { courriers, archives } : null}>{(d) => <Contenu {...d} />}</Cadre>;
}

const CLASSES: Record<Suite, string> = { a_traiter: "warn", traite: "ok", envoye: "ok", archive: "" };
const PAR_PAGE = 50;

function Contenu({ courriers, archives }: { courriers: Courrier[]; archives: Archive[] }) {
  const { utilisateur: u } = useMagasin();
  const tient = peutTenirCourrier(u);
  const [sens, setSens] = useState<SensCourrier>("recu");
  const [form, setForm] = useState(false);
  const [nombre, setNombre] = useState(PAR_PAGE);
  const message = useMessage();
  const nom = sens === "recu" ? "reçu" : "envoyé";
  const liste = courriers.filter((c) => c.sens === sens).sort((a, b) => b.id.localeCompare(a.id));
  const traiter = (c: Courrier) => {
    if (c.suite === "a_traiter") { marquerTraite(u, c); return message.ok(`Courrier ${c.id} traité.`); }
    const cote = prochaineCote("courrier", archives.map((a) => a.id));
    archiverCourrier(u, c, cote);
    message.ok(`Courrier ${c.id} archivé sous la cote ${cote}.`);
  };
  return (
    <>
      <div className="card">
        <Puces nom="Sens du courrier" actif={sens} choisir={(x) => { setSens(x); setForm(false); setNombre(PAR_PAGE); message.effacer(); }} choix={[["recu", "Reçu"], ["envoye", "Envoyé"]] as const} />
        <div className="mt"><b className="num">{liste.length} courrier{liste.length > 1 ? "s" : ""}</b>{tient && !form && <button type="button" className="btn s" onClick={() => { setForm(true); message.effacer(); }}>Enregistrer un courrier {nom}</button>}</div>
      </div>
      {form && <Inscrire key={sens} sens={sens} pris={courriers.map((c) => c.id)} fini={(numero) => { setForm(false); if (numero) message.ok(`Inscrit sous le numéro ${numero}.`); }} />}
      {message.affiche}
      <div className="card">
        {!liste.length && <p>Aucun courrier.</p>}
        {liste.slice(0, nombre).map((c) => {
          const suivante = suiteSuivante(c.suite);
          return (
            <div className="ligne8" key={c.id}>
              <div className="mt"><b>{c.objet}</b><span className={`tag ${CLASSES[c.suite]}`}>{SUITES[c.suite]}</span></div>
              <span className="note">{c.id}, {formatDate(c.date)}, {c.correspondant}.{c.oriente && ` Orienté vers : ${c.oriente}.`}</span>
              <div className="row" style={{ gap: 8 }}>
                <VoirImage collection="copies_courriers" id={c.id} texte="Voir la copie" nom={`Courrier ${c.id}`} />
                {tient && suivante && <button type="button" className="chip" aria-label={`${suivante === "traite" ? "Marquer traité" : "Archiver"} : ${c.id}`} onClick={() => traiter(c)}>{suivante === "traite" ? "Marquer traité" : "Archiver"}</button>}
              </div>
            </div>
          );
        })}
        {liste.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({liste.length - nombre})</button>}
      </div>
    </>
  );
}

function Inscrire({ sens, pris, fini }: { sens: SensCourrier; pris: string[]; fini: (numero?: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const { s, lier } = useChamps({ date: jour, correspondant: "", objet: "", oriente: sens === "recu" ? ORIENTATIONS[0]! : "" }, message.effacer);
  const [photo, setPhoto] = useState<string | null>(null);
  const numero = prochainCourrier(sens, pris, s.date || jour);
  function inscrire() {
    if (message.refuser(controlerCourrier(s, jour))) return;
    inscrireCourrier(u, numero, { sens, ...s }, photo);
    fini(numero);
  }
  return (
    <div className="card">
      <h2 className="petit">{sens === "recu" ? "Courrier reçu" : "Courrier envoyé"}, n° {numero}</h2>
      <div className="g2 large">
        <label className="f">Date<input type="date" max={jour} {...lier("date")} /></label>
        <label className="f">{sens === "recu" ? "Expéditeur" : "Destinataire"}<input maxLength={300} {...lier("correspondant")} /></label>
        <label className="f">Objet<input maxLength={300} {...lier("objet")} /></label>
        {sens === "recu" && <label className="f">Orienté vers<select {...lier("oriente")}>{ORIENTATIONS.map((x) => <option key={x}>{x}</option>)}</select></label>}
      </div>
      <BoutonPhoto texte={photo ? "Reprendre la photo" : "Photographier le courrier"} reduire={reduireSouche} choisie={setPhoto} />
      {photo && <img className="souche" src={photo} alt="Courrier photographié" />}
      <p className="note">N'inscrivez pas ici le nom d'un enfant ou d'une famille suivis.</p>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={inscrire}>Inscrire au registre</button><button type="button" className="btn s" onClick={() => fini()}>Renoncer</button></div>
    </div>
  );
}
