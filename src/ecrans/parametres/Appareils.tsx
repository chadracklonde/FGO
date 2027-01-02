import { useState } from "react";
import { useAction } from "../../composants/action";
import { Lien } from "../../composants/Route";
import { dernierNumero, type AppareilEnregistre, type Compte } from "../../domaine/administration";
import { numeroDeFiche } from "../../domaine/membre";
import { formatInstant } from "../../domaine/mois";
import { peutRegler } from "../../domaine/roles";
import { retirerAppareil, useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { Cadre } from "./Cadre";

export const Appareils = () => <Cadre titre="Appareils et séries" chemin="/parametres/appareils" ouvert={peutRegler}>{() => <Liste />}</Cadre>;

function Liste() {
  const d = useMagasin();
  const { liste, erreur } = useListe<AppareilEnregistre>("appareils");
  const { liste: comptes } = useListe<Compte>("utilisateurs");
  const [confirme, setConfirme] = useState("");
  const [tous, setTous] = useState(false);
  const { lancer, attente, avis } = useAction();
  const appareils = [...(liste ?? [])].sort((a, b) => Number(!!a.retire) - Number(!!b.retire) || (b.vu ?? b.creeLe) - (a.vu ?? a.creeLe));

  const series = appareils.map((a) => ({ a, fiche: dernierNumero(d.membres.map((m) => m.numero), a.id), recu: dernierNumero(d.versements.map((v) => v.numero), a.id) }));
  const sert = (x: (typeof series)[number]) => !!x.fiche || !!x.recu || x.a.id === d.serie;
  const vides = series.filter((x) => !sert(x)).length;
  const utiles = tous ? series : series.filter(sert);

  async function retirer(a: AppareilEnregistre) {
    if (confirme !== a.id) return setConfirme(a.id);
    setConfirme("");
    await lancer(() => retirerAppareil(d.utilisateur.uid, a.id), `Série ${a.id} retirée.`);
  }

  return (
    <>
      {avis}
      {erreur && <div className="al bad">La liste des appareils n'a pas pu être lue.</div>}
      {!liste && !erreur && <p>Chargement des appareils…</p>}
      <div className="grille">
        {utiles.map(({ a, fiche, recu }) => {
          const m = d.membres.find((x) => x.numero === fiche);
          return (
            <div className="card" style={{ gap: 6 }} key={a.id}>
              <div className="row" style={{ justifyContent: "space-between" }}><h2>Série {a.id}</h2><span className={`tag ${a.retire ? "" : "ok"}`}>{a.retire ? "retiré" : a.id === d.serie ? "cet appareil" : "actif"}</span></div>
              <div>
                <div className="dl"><span>Utilisateur</span><span>{comptes?.find((c) => c.id === a.uid)?.nom ?? "…"}</span></div>
                <div className="dl"><span>Appareil</span><span>{a.nom ?? "non précisé"}</span></div>
                <div className="dl"><span>Dernière fiche</span><span className="num">{m ? numeroDeFiche(m) : "aucune"}</span></div>
                <div className="dl"><span>Dernier reçu</span><span className="num">{recu ?? "aucun"}</span></div>
                <div className="dl"><span>Dernière synchronisation</span><span className="num">{a.vu ? formatInstant(a.vu) : "non signalée"}</span></div>
              </div>
              {!a.retire && <button type="button" className="btn s" disabled={attente} onClick={() => void retirer(a)}>{confirme === a.id ? "Confirmer le retrait" : "Retirer cet appareil"}</button>}
              {confirme === a.id && <div className="al bad">Les saisies de cet appareil qui n'ont pas été envoyées seront perdues. Sa série ne sera plus réutilisée. Ses données s'effacent à sa prochaine connexion. Téléphone perdu ou volé : <Lien a={`/parametres/utilisateurs?compte=${a.uid}`}>désactivez aussi le compte</Lien>.</div>}
            </div>
          );
        })}
      </div>
      {liste && vides > 0 && <button type="button" className="btn s" aria-expanded={tous} onClick={() => setTous(!tous)}>{tous ? "Masquer" : "Voir"} les appareils sans fiche ni reçu ({vides})</button>}
      <p className="note">Les appareils sont personnels. Une nouvelle installation reçoit en ligne une nouvelle lettre de série et télécharge toutes les données avant la première saisie. Deux appareils ne peuvent pas produire le même numéro. L'heure de synchronisation est donnée à une heure près.</p>
    </>
  );
}
