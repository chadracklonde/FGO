import { useRef, useState } from "react";
import { NotesAssistance } from "../../composants/Assistance";
import { VoirImage } from "../../composants/Image";
import { partager } from "../../composants/partage";
import { Lien } from "../../composants/Route";
import { numeroDeDon, type Don } from "../../domaine/dons";
import { etatDemande } from "../../domaine/operations";
import { numeroDeBien } from "../../domaine/inventaire";
import { useMagasin } from "../../donnees/magasin";
import { useInventaire } from "../../donnees/suivi";
import { imprimer } from "../../impressions/imprimer";
import { RecuDeDon, texteDuRecuDeDon } from "../../impressions/RecuDeDon";
import { DemanderAnnulation } from "../finances/commun";
import { CadreDons, type DonneesDesDons } from "./commun";

export const EcranDuRecu = ({ id }: { id: string | null }) => (
  <CadreDons titre="Reçu de don" chemin="/dons/recu">
    {(d) => {
      const x = d.dons.find((y) => y.id === id);
      return x ? <Contenu key={x.id} d={d} x={x} /> : <div className="card">Choisissez un don dans <Lien a="/dons">le registre</Lien>.</div>;
    }}
  </CadreDons>
);

function Contenu({ d, x }: { d: DonneesDesDons; x: Don }) {
  const { association } = useMagasin();
  const ref = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  const inventaire = useInventaire(x.durable);
  const bien = inventaire?.biens.find((b) => b.id === x.id);
  const detail = { ...(bien ? { bien: numeroDeBien(bien) } : {}), ...(x.projetId ? { projet: d.nomDuProjet(x) } : {}) };
  const annule = d.annules.has(x.id);
  const enAttente = etatDemande(d.f.demandes_finances.find((y) => y.id === x.id), d.f.decisions_finances.find((y) => y.id === x.id)) === "demande";
  const envoyer = () => void partager(`Reçu ${numeroDeDon(x)}`, texteDuRecuDeDon(x, detail, association)).then(
    (r) => setMessage(r === "copie" ? "Texte du reçu copié. Collez-le dans votre message." : ""), () => setMessage("Le partage n'a pas pu s'ouvrir."));
  return (
    <>
      <div className="card">
        {annule ? <div className="al bad">Ce don est annulé. Son reçu n'a plus de valeur et ne s'imprime plus.</div> : x.durable && !bien ? <p role="status">Chargement du bien…</p> : (
          <div className="row">
            <button type="button" className="btn" onClick={() => imprimer(ref.current!.firstElementChild as HTMLElement, "size:A4;margin:12mm")}>Imprimer ou enregistrer en PDF</button>
            <button type="button" className="btn s" onClick={envoyer}>Partager le reçu</button>
          </div>
        )}
        {message && <div className="al ok" role="status">{message}</div>}
        {x.piece && <VoirImage collection="pieces_dons" id={x.id} texte="Voir la pièce jointe" nom="Pièce jointe au don" />}
        <NotesAssistance objet={`dons/${x.id}`} dans={d.f.assistances} />
        <DemanderAnnulation f={d.f} cible="dons" id={x.id} resume={numeroDeDon(x)} />
        {enAttente && <p>Cette annulation s'approuve dans <Lien a="/finances/approbations">Finances, À approuver</Lien>.</p>}
      </div>
      <div ref={ref}><RecuDeDon don={x} detail={detail} association={association} /></div>
      <p className="note">Le reçu porte le nom de la personne qui enregistre, sans signature ni sceau. Le code QR ouvre une page publique avec le détail du don et le nom du donateur ; un donateur anonyme le reste.</p>
    </>
  );
}
