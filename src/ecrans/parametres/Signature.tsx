import { useEffect, useState } from "react";
import { useAction } from "../../composants/action";
import { fonctionComplete } from "../../domaine/association";
import { formatInstant } from "../../domaine/mois";
import { peutImprimerSignee } from "../../domaine/roles";
import { enregistrerSignature, lireSignataire, retirerSignature, type ImageSignee, type TypeDImage } from "../../donnees/cartes";
import { reduireImage } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { Cadre } from "./Cadre";

export const Signature = () => <Cadre titre="Signature et sceau" chemin="/parametres/signature" ouvert={peutImprimerSignee}>{() => <Images />}</Cadre>;

function Images() {
  const { association } = useMagasin();
  const [choix, setChoix] = useState(0);
  const s = association.signataires[choix];
  const signataire = s && { nom: s.nom, fonction: fonctionComplete(s) };
  return (
    <>
      <div className="al warn">Ces images sont réservées au super admin et au Directeur exécutif. Elles restent dans la base de l'application et ne sont jamais placées dans le dépôt GitHub.</div>
      <div className="card">
        {association.signataires.length ? (
          <label className="f">Signataire<select value={choix} onChange={(e) => setChoix(Number(e.target.value))}>{association.signataires.map((x, i) => <option key={i} value={i}>{x.nom}, {fonctionComplete(x)}</option>)}</select></label>
        ) : <p>Aucun signataire n'est enregistré. Le super admin l'ajoute dans l'onglet Identité, puis vous choisissez les images ici.</p>}
      </div>
      <div className="grille">
        <Bloc id="signature" titre="Signature" signataire={signataire} />
        <Bloc id="sceau" titre="Sceau" signataire={signataire} />
      </div>
      <p className="note">Les images sont apposées sur une carte après sa validation. Les reçus n'en portent pas ; la fiche d'adhésion se signe à la main. Une image sur fond transparent ou blanc donne le meilleur résultat. Demande une connexion.</p>
    </>
  );
}

function Bloc({ id, titre, signataire }: { id: TypeDImage; titre: string; signataire: { nom: string; fonction: string } | undefined }) {
  const { utilisateur: u } = useMagasin();
  const [image, setImage] = useState<ImageSignee | null | undefined>(undefined);
  const [confirme, setConfirme] = useState(false);
  const { lancer, attente, avis, refuser, effacer } = useAction();
  useEffect(() => {
    let actuel = true;
    lireSignataire(id).then((x) => { if (actuel) setImage(x); }, () => { if (actuel) refuser("L'image n'a pas pu être lue. Réessayez avec internet."); });
    return () => { actuel = false; };
    // Lecture unique : les changements faits ici mettent l'état à jour directement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function choisir(fichier: File | undefined) {
    if (!fichier || !signataire) return;
    await lancer(async () => {
      const reduite = await reduireImage(fichier, { largeur: 600, gris: false, maxOctets: 50_000 }).catch(() => { throw new Error("Cette image ne peut pas être lue. Choisissez un fichier PNG, JPEG ou WebP."); });
      await enregistrerSignature(u, id, reduite, signataire);
      setImage({ image: reduite, signataire: signataire.nom, fonction: signataire.fonction, parNom: u.nom, le: Date.now() });
    }, "Image enregistrée.");
  }
  async function retirer() {
    setConfirme(false);
    if (await lancer(() => retirerSignature(u.uid, id), "Image retirée.")) setImage(null);
  }

  return (
    <div className="card">
      <h2>{titre}</h2>
      <div className="vide">
        {image ? <img src={image.image} alt={titre} /> : <span className="note">{image === undefined ? "Lecture de l'image…" : "Aucune image. Les cartes s'impriment sans, pour être signées à la main."}</span>}
      </div>
      {image && (
        <>
          <div className="note num">{image.le ? `Ajoutée le ${formatInstant(image.le)}` : "Ajoutée"}{image.parNom && ` par ${image.parNom}`}{image.signataire && ` · ${image.signataire}, ${image.fonction}`}</div>
          <button type="button" className="btn s" disabled={attente} onClick={() => { effacer(); if (confirme) void retirer(); else setConfirme(true); }}>{confirme ? "Confirmer le retrait" : "Retirer l'image"}</button>
        </>
      )}
      {avis}
      <span className={`btn fichier ${signataire && !attente ? "" : "eteint"}`}>Choisir une image<input type="file" accept="image/*" aria-label={`Choisir une image, ${titre.toLowerCase()}`} disabled={!signataire || attente} onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = ""; }} /></span>
    </div>
  );
}
