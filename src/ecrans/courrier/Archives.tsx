import { useState } from "react";
import { VoirImage } from "../../composants/Image";
import { CLASSES, controlerArchive, prochaineCote, type Archive, type Classe } from "../../domaine/courrier";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutTenirCourrier, peutVoirCourrier } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { archiver } from "../../donnees/courrier";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { BoutonPhoto } from "../finances/commun";
import { Cadre, Puces, useChamps, useMessage } from "../modules/commun";

export function Archives() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirCourrier(u);
  const { liste } = useListe<Archive>(ouvert ? "archives" : null);
  return <Cadre titre="Archives" chemin="/courrier/archives" ouvert={ouvert} donnees={liste ?? null}>{(archives) => <Contenu archives={archives} />}</Cadre>;
}

const simplifier = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PAR_PAGE = 50;

function Contenu({ archives }: { archives: Archive[] }) {
  const { utilisateur: u } = useMagasin();
  const [q, setQ] = useState("");
  const [classe, setClasse] = useState<Classe | "">("");
  const [form, setForm] = useState(false);
  const [nombre, setNombre] = useState(PAR_PAGE);
  const message = useMessage();
  const cherche = simplifier(q.trim());
  const liste = archives.filter((a) => (!classe || a.classe === classe) && (!cherche || simplifier(`${a.titre} ${a.id}`).includes(cherche))).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="card">
        <label className="f">Rechercher dans les archives<input type="search" placeholder="Titre ou cote" value={q} onChange={(e) => { setQ(e.target.value); setNombre(PAR_PAGE); }} /></label>
        <Puces nom="Classe" actif={classe} choisir={(x) => { setClasse(x); setNombre(PAR_PAGE); }} choix={[["", "Toutes"], ...(Object.entries(CLASSES) as [Classe, string][])] as const} />
        <div className="mt"><b className="num">{liste.length} document{liste.length > 1 ? "s" : ""}</b>{peutTenirCourrier(u) && !form && <button type="button" className="btn s" onClick={() => { setForm(true); message.effacer(); }}>Ajouter un document</button>}</div>
        {message.affiche}
      </div>
      {form && <Ajouter pris={archives.map((a) => a.id)} fini={(cote) => { setForm(false); if (cote) message.ok(`Document archivé sous la cote ${cote}.`); }} />}
      <div className="card">
        {!liste.length && <p>Aucun document.</p>}
        {liste.slice(0, nombre).map((a) => (
          <div className="ligne8" key={a.id}>
            <div className="mt"><b>{a.titre}</b><span className="tag">{a.id}</span></div>
            <span className="note">{CLASSES[a.classe]}, {formatDate(a.date)}.{a.lieu && ` Original : ${a.lieu}.`}{a.courrier && ` Courrier ${a.courrier}.`}</span>
            <VoirImage collection={a.courrier ? "copies_courriers" : "copies_archives"} id={a.courrier ?? a.id} texte="Ouvrir" nom={a.titre} />
          </div>
        ))}
        {liste.length > nombre && <button type="button" className="btn s" onClick={() => setNombre(nombre + PAR_PAGE)}>Afficher la suite ({liste.length - nombre})</button>}
      </div>
      <p className="note">Les procès-verbaux signés restent au registre du conseil, avec leurs propres droits de lecture. Les dossiers d'enfants et de familles ne sont pas classés ici.</p>
    </>
  );
}

function Ajouter({ pris, fini }: { pris: string[]; fini: (cote?: string) => void }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const { s, lier } = useChamps({ titre: "", classe: "administration", date: jour, lieu: "" }, message.effacer);
  const [photo, setPhoto] = useState<string | null>(null);
  const cote = prochaineCote(s.classe as Classe, pris);
  function ajouter() {
    if (message.refuser(controlerArchive(s, jour))) return;
    archiver(u, cote, { ...s, classe: s.classe as Classe }, photo);
    fini(cote);
  }
  return (
    <div className="card">
      <h2 className="petit">Nouveau document, cote {cote}</h2>
      <div className="g2 large">
        <label className="f">Titre<input maxLength={300} {...lier("titre")} /></label>
        <label className="f">Classement<select {...lier("classe")}>{Object.entries(CLASSES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Date du document<input type="date" max={jour} {...lier("date")} /></label>
        <label className="f">Où se trouve l'original<input maxLength={300} {...lier("lieu")} /></label>
      </div>
      <BoutonPhoto texte={photo ? "Reprendre la photo" : "Photographier le document"} reduire={reduireSouche} choisie={setPhoto} />
      {photo && <img className="souche" src={photo} alt="Document photographié" />}
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={ajouter}>Archiver le document</button><button type="button" className="btn s" onClick={() => fini()}>Renoncer</button></div>
    </div>
  );
}
