import { qualiteDePresidence, type Delegation } from "../../domaine/circuit";
import { etatActe, type Acte, type EtatActe, type ValidationActe } from "../../domaine/conseil";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { peutTenirConseil, peutVoirActes, type Utilisateur } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { auNom } from "../../donnees/assistance";
import { enregistrerActe, validerActe } from "../../donnees/conseil";
import { useMagasin } from "../../donnees/magasin";
import { Cadre, SuiteDeValidation, useChamps, useMessage, Valider } from "../modules/commun";
import { CLASSES_ACTE, prochainActe } from "./Conseil";

const ETATS: Record<EtatActe, string> = { pris: "Enregistrée", a_valider: "À valider", valide: "Validée", renvoye: "Renvoyée" };

export function Decisions() {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirActes(u);
  const { liste: actes } = useListe<Acte>(ouvert ? "actes" : null);
  const { liste: validations } = useListe<ValidationActe>(ouvert ? "validations_actes" : null);
  const { liste: delegations } = useListe<Delegation>(ouvert ? "delegations" : null);
  return (
    <Cadre titre="Décisions stratégiques à valider" chemin="/conseil/decisions" ouvert={ouvert} donnees={actes && validations && delegations ? { actes, validations, delegations } : null}>
      {(d) => <Contenu {...d} />}
    </Cadre>
  );
}

function Contenu({ actes, validations, delegations }: { actes: Acte[]; validations: ValidationActe[]; delegations: Delegation[] }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const qualite = (x: Utilisateur) => qualiteDePresidence(x, "decisions", 0, delegations, jour);
  const liste = actes.filter((a) => a.strategique).map((a) => { const v = validations.find((x) => x.id === a.id); return { a, v, etat: etatActe(a, v) }; })
    .sort((x, y) => Number(y.etat === "a_valider") - Number(x.etat === "a_valider") || y.a.numero.localeCompare(x.a.numero));
  return (
    <div className="cote">
      <div className="col">
        {message.affiche}
        {!liste.length && <div className="card">Aucune décision stratégique.</div>}
        {liste.map(({ a, v, etat }) => (
          <div className="card" key={a.id}>
            <div className="mt"><h2 className="petit">{a.titre}</h2><span className={`tag ${CLASSES_ACTE[etat]}`}>{ETATS[etat]}</span></div>
            <p className="note num">{a.numero}, soumise le {formatDate(a.date)} par {a.parNom}{a.pv && `, ${a.pv}`}.</p>
            {a.texte && <p>{a.texte}</p>}
            <SuiteDeValidation v={v} />
            {etat === "a_valider" && (
              <Valider permis={(x) => qualite(x) !== null} auteurs={[a.par]} objet={a.titre} noms={["Valider la décision", "Renvoyer"]} decider={(oui, motif) => {
                validerActe(u, a, oui, motif, qualite(auNom(u))!);
                message.ok(oui ? "Décision validée et inscrite aux actes." : "Décision renvoyée.");
              }} />
            )}
          </div>
        ))}
      </div>
      {peutTenirConseil(u) ? <Soumettre actes={actes} /> : <div className="card">Le Secrétaire général soumet les décisions. Le Président les valide, ou le Secrétaire général s'il a reçu une délégation expresse.</div>}
    </div>
  );
}

function Soumettre({ actes }: { actes: Acte[] }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier, vider } = useChamps({ titre: "", texte: "" }, message.effacer);
  function soumettre() {
    if (message.refuser(s.titre.trim() ? [] : ["Indiquez l'intitulé."])) return;
    const date = aujourdhui();
    enregistrerActe(u, { numero: prochainActe(actes, date), titre: s.titre, texte: s.texte, date, strategique: true, pv: null });
    vider();
    message.ok("Décision soumise au Président.");
  }
  return (
    <div className="card">
      <h2>Soumettre une décision au Président</h2>
      <label className="f">Intitulé<input maxLength={300} {...lier("titre")} /></label>
      <label className="f">Détail<textarea maxLength={4000} rows={4} {...lier("texte")} /></label>
      {message.affiche}
      <button type="button" className="btn" onClick={soumettre}>Soumettre</button>
      <p className="note">Vous validez à la place du Président seulement si sa délégation couvre les décisions stratégiques, et jamais une décision que vous avez soumise. Une décision renvoyée se soumet de nouveau sous un autre numéro.</p>
    </div>
  );
}
