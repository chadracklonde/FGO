import type { CartePublique } from "../domaine/carte";
import { formatDate, nomCourt, suiteDeMois } from "../domaine/mois";
import { formatUsd } from "../domaine/montants";

const ETATS = { paye: ["paye", "payé"], partiel: ["reste", "partiel"], du: ["du", "dû"] } as const;

/** Ce qu'affiche la page publique d'une carte valable : rien que le contenu de sa copie publique. */
export function VueCarte({ copie: c }: { copie: CartePublique }) {
  const annee = c.historique?.[0]?.mois.slice(0, 4);
  const lignes = [
    c.numero && ["Numéro de carte", c.numero],
    c.categorie && ["Catégorie", c.categorie],
    c.dateAdhesion && ["Membre depuis", formatDate(c.dateAdhesion)],
    c.resteCents !== undefined && ["Reste à payer", formatUsd(c.resteCents)],
  ].filter((x) => !!x);
  return (
    <>
      {c.mention !== false && <div className="al ok verdict"><div className="big">Carte valable</div><div>Cette carte est enregistrée par la fondation.</div></div>}
      {(c.photo || c.nom || lignes.length > 0) && (
        <div className="card">
          {c.photo && <img className="photo-publique" src={c.photo} alt="Photo du membre" />}
          {c.nom && <h2 style={{ textAlign: "center" }}>{c.nom}</h2>}
          <div>{lignes.map(([k, v]) => <div className="dl" key={k}><span>{k}</span><span className="num">{v}</span></div>)}</div>
        </div>
      )}
      {annee && (
        <div className="card">
          <h2>Cotisations {annee}</h2>
          <div className="mois annee">
            {suiteDeMois(`${annee}-01`, `${annee}-12`).map((mois) => {
              const e = c.historique!.find((x) => x.mois === mois);
              const [cls, texte] = e ? ETATS[e.etat] : ["rien", "–"];
              return <div key={mois} className={cls}><strong>{nomCourt(mois)}</strong><small>{texte}</small></div>;
            })}
          </div>
        </div>
      )}
      {c.resteAu && <p className="note">Situation au {formatDate(c.resteAu)}, jour du dernier versement enregistré ou de la dernière mise à jour de la carte.</p>}
      {!c.photo && !c.historique && <p className="note">Pour un membre mineur, la photo et l'historique ne sont pas montrés.</p>}
    </>
  );
}
