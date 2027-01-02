import { useEffect, useState } from "react";
import { NotesAssistance } from "../composants/Assistance";
import { useAbsence } from "../composants/Absence";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { signataire } from "../domaine/annulations";
import { nomComplet } from "../domaine/membre";
import { formatDate } from "../domaine/mois";
import { lireMontant } from "../domaine/montants";
import { peutPhotographier, peutVerifier, peutVoirSouches, voitToutesLesSouches, type Utilisateur } from "../domaine/roles";
import { lireSouches, montantCorrespond, sommeDuRecu, type EtatSouche, type Souche } from "../domaine/souches";
import { agir } from "../donnees/assistance";
import { reduireSouche } from "../donnees/images";
import { useMagasin } from "../donnees/magasin";
import { ajouterSouche, lireSouche, signalerEcart, verifierRecu, type Carnet } from "../donnees/souches";

const FILTRES: [EtatSouche, string][] = [["a_verifier", "À vérifier"], ["souche_manquante", "Souche manquante"], ["ecart", "Écarts"], ["verifie", "Vérifiées"]];
export const ETATS: Record<EtatSouche, [texte: string, cls: string]> = {
  a_verifier: ["à vérifier", "warn"], souche_manquante: ["souche manquante", "bad"], ecart: ["écart signalé", "bad"], verifie: ["vérifié", "ok"],
};

export function Souches() {
  const d = useMagasin();
  const u = d.utilisateur;
  const toutes = lireSouches(d).filter((s) => voitToutesLesSouches(u) || s.par === u.uid);
  const [voulu, setFiltre] = useState<EtatSouche | null>(null);
  // Tant que la personne n'a pas choisi, l'écran s'ouvre sur la première liste qui contient une souche.
  const filtre = voulu ?? FILTRES.find(([k]) => k !== "verifie" && toutes.some((s) => s.etat === k))?.[0] ?? "a_verifier";
  const [choix, setChoix] = useState<string | null>(null);
  const lignes = toutes.filter((s) => s.etat === filtre);
  const choisie = toutes.find((s) => s.recuId === choix) ?? lignes[0];
  const nomDe = (s: Souche) => {
    const m = d.membres.find((x) => x.id === s.membreId);
    return m ? nomComplet(m) : "";
  };

  if (!peutVoirSouches(u)) return <Coquille titre="Souches" chemin="/souches"><div className="card">Votre rôle ne permet pas de voir les souches.</div></Coquille>;

  return (
    <Coquille titre="Souches" chemin="/souches">
      <div className="grille">
        <div className="card">
          <div className="row">
            {FILTRES.map(([k, nom]) => (
              <button key={k} type="button" className={`chip ${filtre === k ? "on" : ""}`} aria-pressed={filtre === k} onClick={() => { setFiltre(k); setChoix(null); }}>
                {nom} ({toutes.filter((s) => s.etat === k).length})
              </button>
            ))}
          </div>
          {lignes.length === 0 && <p>{d.charge ? "Aucune souche dans cette liste." : "Chargement des souches…"}</p>}
          {lignes.map((s) => (
            <button key={s.recuId} type="button" className={`ligne ${s.recuId === choisie?.recuId ? "on" : ""}`} aria-pressed={s.recuId === choisie?.recuId} onClick={() => setChoix(s.recuId)}>
              <span><b>{nomDe(s)}</b><br /><span className="note num">Carnet {s.numeroCarnet} · reçu {s.numero} · {formatDate(s.date)}</span></span>
              <span><b className="num">{sommeDuRecu(s)}</b><br /><span className={`tag ${ETATS[s.etat][1]}`}>{ETATS[s.etat][0]}</span></span>
            </button>
          ))}
          <p className="note">Toute souche est vérifiée par le Directeur exécutif, ou le secrétaire général en son absence. La personne qui a encaissé ne vérifie pas ses propres reçus.</p>
        </div>
        {choisie && <Detail key={choisie.recuId} s={choisie} membre={nomDe(choisie)} suivre={(etat) => { setFiltre(etat); setChoix(choisie.recuId); }} />}
      </div>
    </Coquille>
  );
}

function Detail({ s, membre, suivre }: { s: Souche; membre: string; suivre: (etat: EtatSouche) => void }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const m = d.membres.find((x) => x.id === s.membreId);
  const carnet: Carnet = { recuId: s.recuId, numeroCarnet: s.numeroCarnet, par: s.par, photo: s.etat !== "souche_manquante" };
  const permis = (x: Utilisateur) => peutVerifier(x, s.par, s.pour);
  const absence = useAbsence();
  // Une image absente de l'appareil est redemandée au retour du réseau.
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const aPhoto = carnet.photo;
  useEffect(() => {
    if (!aPhoto) return;
    let actuel = true;
    void lireSouche(s.recuId).then((x) => { if (actuel) setImage(x); });
    return () => { actuel = false; };
  }, [s.recuId, aPhoto, d.enLigne]);

  return (
    <div className="card">
      <h2>Reçu {s.numero} · carnet {s.numeroCarnet}</h2>
      <div className="dl"><span>Membre</span><span>{membre}</span></div>
      <div className="dl"><span>Motif</span><span>{m && d.motifDe(m, s.recuId)}</span></div>
      <div className="dl"><span>Montant saisi</span><span className="num">{sommeDuRecu(s)}</span></div>
      <div className="dl"><span>Encaissé par</span><span>{s.encaisseParNom}</span></div>
      {s.doublon && <div className="al bad">Le numéro de carnet {s.numeroCarnet} est porté par un autre reçu. Comparez les deux souches.</div>}
      {!aPhoto && (
        <>
          <div className="al warn">Souche manquante. La personne qui a encaissé photographie la souche du carnet.</div>
          {peutPhotographier(u, s.par) && <Photographier enregistrer={(x) => { ajouterSouche(u, carnet, x); suivre("a_verifier"); }} />}
        </>
      )}
      {aPhoto && image && <img className="souche grande" src={image} alt={`Souche du carnet ${s.numeroCarnet}`} />}
      {aPhoto && image === undefined && <p className="note">Ouverture de la photo…</p>}
      {aPhoto && image === null && <div className="al warn">La photo n'est pas sur cet appareil. Connectez-vous à internet pour la voir.</div>}
      {s.etat === "a_verifier" && image && peutVerifier(u, s.par, s.pour) && (
        <>{absence.champ}<Comparer
          s={s}
          verifier={() => absence.manque() || agir(u, permis, () => { verifierRecu(u, carnet); suivre("verifie"); })}
          signaler={(lu) => absence.manque() || agir(u, permis, () => { signalerEcart(u, carnet, lu); suivre("ecart"); })}
        /></>
      )}
      {s.etat === "verifie" && <div className="al ok">Vérifié {signataire(d.verifications.find((v) => v.recuId === s.recuId))}.</div>}
      {s.etat === "ecart" && <div className="al bad">Écart signalé au comptable {signataire(d.ecarts.find((v) => v.recuId === s.recuId))}. La correction passe par une annulation.</div>}
      {s.etat === "ecart" && <div className="row"><Lien a={`/versements?q=${encodeURIComponent(s.numero)}`} className="btn s">Ouvrir le versement</Lien></div>}
      <NotesAssistance objet={`versements/${s.recuId}`} />
    </div>
  );
}

function Comparer({ s, verifier, signaler }: { s: Souche; verifier: () => unknown; signaler: (montantLu: number | null) => unknown }) {
  const [lu, setLu] = useState("");
  const [alerte, setAlerte] = useState<"" | "vide" | "ecart">("");

  function marquer() {
    const egal = montantCorrespond(lu, s);
    if (egal) return verifier();
    setAlerte(egal === null ? "vide" : "ecart");
  }

  return (
    <>
      <label className="f">Montant lu sur la souche ({s.devise})<input inputMode="decimal" autoComplete="off" value={lu} onChange={(e) => { setLu(e.target.value); setAlerte(""); }} /></label>
      {alerte === "ecart" && <div className="al bad" role="alert">Écart : le montant lu ne correspond pas au montant enregistré ({sommeDuRecu(s)}). Signalez-le ; la correction passe par une annulation.</div>}
      {alerte === "vide" && <div className="al bad" role="alert">Saisissez le montant lu sur la souche.</div>}
      <div className="row">
        <button type="button" className="btn" onClick={marquer}>Marquer vérifié</button>
        <button type="button" className="btn s" onClick={() => signaler(lireMontant(lu, s.devise))}>Signaler un écart</button>
      </div>
    </>
  );
}

function Photographier({ enregistrer }: { enregistrer: (image: string) => void }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [lisible, setLisible] = useState(false);
  const [erreur, setErreur] = useState("");

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setErreur("");
    setLisible(false);
    try {
      setPhoto(await reduireSouche(fichier));
    } catch {
      setErreur("Cette image n'a pas pu être lue. Prenez une autre photo.");
    }
  }

  return (
    <>
      <label className={`btn fichier ${photo ? "s" : ""}`}>{photo ? "Reprendre la photo" : "Photographier la souche"}<input type="file" accept="image/*" capture="environment" onChange={(e) => void choisir(e.target.files?.[0])} /></label>
      {photo && (
        <>
          <img className="souche grande" src={photo} alt="Photo de la souche" />
          <label className="ck fort"><input type="checkbox" checked={lisible} onChange={(e) => { setLisible(e.target.checked); setErreur(""); }} /><span>La photo est lisible</span></label>
          <button type="button" className="btn" onClick={() => (lisible ? enregistrer(photo) : setErreur("Cochez la lisibilité de la photo."))}>Enregistrer la photo</button>
        </>
      )}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
    </>
  );
}
