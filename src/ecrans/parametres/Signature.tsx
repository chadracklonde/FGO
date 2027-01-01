import { useEffect, useState } from "react";
import { useAction } from "../../composants/action";
import { titreDe } from "../../domaine/association";
import type { ImageSignee } from "../../domaine/carte";
import { formatInstant } from "../../domaine/mois";
import { memePersonne } from "../../domaine/recherche";
import { ouvreSignature, peutReglerSceau, peutSigner } from "../../domaine/roles";
import { ANCIENNE_SIGNATURE, enregistrerSceau, enregistrerSignature, lireSignataire, retirerSignature } from "../../donnees/cartes";
import { reduireImage } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { Cadre } from "./Cadre";

export const Signature = () => <Cadre titre="Signature et sceau" chemin="/parametres/signature" ouvert={ouvreSignature}>{() => <Images />}</Cadre>;

function Images() {
  const { association, utilisateur: u } = useMagasin();
  const titre = titreDe(u, association.signataires);
  /** La signature du Directeur exécutif a pu être enregistrée avant les signatures personnelles. */
  async function lireLaMienne() {
    const mienne = await lireSignataire(u.uid);
    if (mienne || u.role !== "directeur") return mienne;
    const ancienne = await lireSignataire(ANCIENNE_SIGNATURE);
    return ancienne && (!ancienne.signataire || memePersonne(ancienne.signataire, u.nom)) ? ancienne : null;
  }
  return (
    <>
      <div className="al warn">Ces images restent dans la base de l'application. Votre signature n'est lue que par vous et par le super administrateur, pour imprimer les cartes que vous avez validées.</div>
      <div className="grille">
        {peutSigner(u) && (
          <Bloc titre="Ma signature" lire={lireLaMienne} detail={`Imprimée avec : ${u.nom}, ${titre}`}
            enregistrer={async (image) => { await enregistrerSignature(u, image, titre); return { signataire: u.nom, fonction: titre }; }}
            retirer={() => retirerSignature(u.uid, "signature", u.role === "directeur" ? [u.uid, ANCIENNE_SIGNATURE] : [u.uid])} />
        )}
        <Bloc titre="Sceau" lire={() => lireSignataire("sceau")} {...(peutReglerSceau(u) && {
          enregistrer: async (image: string) => { await enregistrerSceau(u, image); return {}; },
          retirer: () => retirerSignature(u.uid, "sceau", ["sceau"]),
        })} />
      </div>
      {!peutSigner(u) && <p className="note">Le Directeur exécutif et le secrétaire général enregistrent chacun leur signature depuis leur propre compte.</p>}
      <p className="note">Une carte porte la signature, le nom et le titre de la personne qui la valide, avec le sceau. Les reçus n'en portent pas ; la fiche d'adhésion se signe à la main. Une image sur fond transparent ou blanc donne le meilleur résultat. Demande une connexion.</p>
    </>
  );
}

/** Sans `enregistrer` ni `retirer`, l'image se consulte seulement. */
function Bloc({ titre, detail, lire, enregistrer, retirer }: { titre: string; detail?: string; lire: () => Promise<ImageSignee | null>; enregistrer?: (image: string) => Promise<Partial<ImageSignee>>; retirer?: () => Promise<void> }) {
  const { utilisateur: u } = useMagasin();
  const [image, setImage] = useState<ImageSignee | null | undefined>(undefined);
  const [confirme, setConfirme] = useState(false);
  const { lancer, attente, avis, refuser, effacer } = useAction();
  useEffect(() => {
    let actuel = true;
    lire().then((x) => { if (actuel) setImage(x); }, () => { if (actuel) refuser("L'image n'a pas pu être lue. Réessayez avec internet."); });
    return () => { actuel = false; };
    // Lecture unique : les changements faits ici mettent l'état à jour directement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function choisir(fichier: File | undefined) {
    if (!fichier || !enregistrer) return;
    await lancer(async () => {
      const reduite = await reduireImage(fichier, { largeur: 600, gris: false, maxOctets: 50_000 }).catch(() => { throw new Error("Cette image ne peut pas être lue. Choisissez un fichier PNG, JPEG ou WebP."); });
      const qui = await enregistrer(reduite);
      setImage({ image: reduite, ...qui, parNom: u.nom, le: Date.now() });
    }, "Image enregistrée.");
  }
  async function confirmerRetrait() {
    setConfirme(false);
    if (retirer && await lancer(retirer, "Image retirée.")) setImage(null);
  }

  return (
    <div className="card">
      <h2>{titre}</h2>
      {detail && <p className="note">{detail}</p>}
      <div className="vide">
        {image ? <img src={image.image} alt={titre} /> : <span className="note">{image === undefined ? "Lecture de l'image…" : "Aucune image. Les cartes s'impriment sans, pour être signées à la main."}</span>}
      </div>
      {image && <div className="note num">{image.le ? `Ajoutée le ${formatInstant(image.le)}` : "Ajoutée"}{image.parNom && ` par ${image.parNom}`}{image.signataire && ` · ${image.signataire}, ${image.fonction}`}</div>}
      {image && retirer && <button type="button" className="btn s" disabled={attente} onClick={() => { effacer(); if (confirme) void confirmerRetrait(); else setConfirme(true); }}>{confirme ? "Confirmer le retrait" : "Retirer l'image"}</button>}
      {avis}
      {enregistrer && <span className={`btn fichier ${attente ? "eteint" : ""}`}>Choisir une image<input type="file" accept="image/*" aria-label={`Choisir une image, ${titre.toLowerCase()}`} disabled={attente} onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = ""; }} /></span>}
    </div>
  );
}
