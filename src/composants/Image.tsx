import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "../donnees/firebase";

/** Photo gardée à part, au même identifiant que son document. Elle se lit seulement quand on l'ouvre. */
export function VoirImage({ collection, id, texte, nom }: { collection: string; id: string; texte: string; nom: string }) {
  const [vu, setVu] = useState(false);
  return (
    <>
      <button type="button" className="chip" aria-expanded={vu} onClick={() => setVu(!vu)}>{vu ? "Masquer" : texte}</button>
      {vu && <Image key={`${collection}/${id}`} collection={collection} id={id} nom={nom} />}
    </>
  );
}

function Image({ collection, id, nom }: { collection: string; id: string; nom: string }) {
  const [image, setImage] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let actif = true;
    void getDoc(doc(db, collection, id)).then((s) => (s.exists() ? (s.data().image as string) : null), () => null).then((x) => { if (actif) setImage(x); });
    return () => { actif = false; };
  }, [collection, id]);
  return image
    ? <a href={image} target="_blank" rel="noopener"><img className="souche grande" src={image} alt={nom} /></a>
    : <div className="vide"><span className="note">{image === undefined ? "Chargement…" : "Photo absente, ou pas encore reçue sur cet appareil."}</span></div>;
}
