import { useState } from "react";
import { VoirImage } from "../../composants/Image";
import { Lien } from "../../composants/Route";
import { aujourdhui, formatDate } from "../../domaine/mois";
import { formatMontant } from "../../domaine/montants";
import { peutVoirFinances } from "../../domaine/roles";
import { etatAide, ETATS_AIDE, NATURES, numeroDeBeneficiaire, SITUATIONS, type Beneficiaire, type EtatAide, type Suivi } from "../../domaine/social";
import { useListe } from "../../donnees/administration";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { ajouterSuivi, enregistrerBeneficiaire, joindrePieceDAide, remettreAide } from "../../donnees/social";
import { BoutonPhoto } from "../finances/commun";
import { Ligne, useChamps, useMessage } from "../modules/commun";
import { CadreSocial, type Social } from "./commun";

export const FicheBeneficiaire = ({ id }: { id: string | null }) => (
  <CadreSocial titre="Fiche d'un bénéficiaire" chemin="/beneficiaires/fiche">
    {(d) => {
      const b = d.beneficiaires.find((x) => x.id === id);
      return b ? <Contenu key={b.id} b={b} d={d} /> : <div className="card">Choisissez une personne dans <Lien a="/beneficiaires">la liste</Lien>.</div>;
    }}
  </CadreSocial>
);

const CLASSES: Record<EtatAide, string> = { a_demander: "warn", en_circuit: "warn", rejetee: "bad", a_remettre: "ok", remise: "ok" };

function Contenu({ b, d }: { b: Beneficiaire; d: Social }) {
  const { utilisateur: u } = useMagasin();
  const [corrige, setCorrige] = useState(false);
  const { liste: depenses = [] } = useListe<{ id: string }>("depenses", undefined, undefined, peutVoirFinances(u) ? undefined : "aides");
  const { liste: decisions = [] } = useListe<{ id: string; approuve: boolean }>("decisions_depenses");
  const message = useMessage();
  const association = d.associations.find((a) => a.id === b.associationId);
  const aides = d.aides.filter((a) => a.beneficiaireId === b.id).sort((x, y) => y.date.localeCompare(x.date));
  return (
    <div className="cote">
      <div className="col">
        {corrige ? <Modifier b={b} d={d} fini={() => setCorrige(false)} /> : (
          <div className="card">
            <div className="mt"><h2>{b.nom}</h2><span className="tag">{numeroDeBeneficiaire(b)}</span></div>
            <Ligne nom="Situation">{b.situation}</Ligne>
            <Ligne nom="Date de naissance">{b.dateNaissance ? formatDate(b.dateNaissance) : "Non indiquée"}</Ligne>
            <Ligne nom="Adresse">{b.adresse || "Non indiquée"}</Ligne>
            <Ligne nom="Téléphone">{b.telephone || "Non indiqué"}</Ligne>
            <Ligne nom="Association">{association?.nom ?? "Aucune"}</Ligne>
            <Ligne nom="Fiche de membre">{b.membreId || "Aucune"}</Ligne>
            <h2 className="petit">Besoins</h2>
            <p>{b.besoins || "Non indiqués."}</p>
            <button type="button" className="btn s" onClick={() => setCorrige(true)}>Modifier la fiche</button>
          </div>
        )}
      </div>
      <div className="col">
        <div className="card">
          <h2 className="petit">Aides</h2>
          {message.affiche}
          {!aides.length && <p>Aucune aide.</p>}
          {aides.map((a) => {
            const etat = etatAide(a, depenses.some((x) => x.id === a.id), decisions.find((x) => x.id === a.id));
            return (
              <div className="ligne8" key={a.id}>
                <div className="mt"><b>{NATURES[a.nature]}</b><span className="num">{formatMontant(a.montant, a.devise)}</span></div>
                <div className="mt"><span className="note">{[formatDate(a.remiseLe ?? a.date), a.detail, a.enDon && "don en nature"].filter(Boolean).join(", ")}</span><span className={`tag ${CLASSES[etat]}`}>{ETATS_AIDE[etat]}</span></div>
                {!a.enDon && <VoirImage collection="pieces_aides" id={a.id} texte="Voir le justificatif" nom={`Justificatif, ${NATURES[a.nature]}`} />}
                {etat === "a_demander" && <BoutonPhoto texte="Joindre le justificatif" reduire={reduireSouche} choisie={(image) => { joindrePieceDAide(u, a, image); message.ok("Justificatif joint. Le comptable le retrouve en demandant la dépense."); }} />}
                {etat === "a_remettre" && <BoutonPhoto texte="Photographier la décharge signée" reduire={reduireSouche} choisie={(image) => { remettreAide(u, a, aujourdhui(), image); message.ok("Aide remise, décharge jointe."); }} />}
                {etat === "remise" && <VoirImage collection="decharges" id={a.id} texte="Voir la décharge" nom={`Décharge, ${NATURES[a.nature]}`} />}
              </div>
            );
          })}
          <Lien a={`/beneficiaires/aide?beneficiaire=${b.id}`} className="btn">Remettre une aide</Lien>
        </div>
        <Suivis b={b} />
      </div>
    </div>
  );
}

function Suivis({ b }: { b: Beneficiaire }) {
  const { utilisateur: u } = useMagasin();
  const { liste = [] } = useListe<Suivi>("suivis");
  const [note, setNote] = useState("");
  const message = useMessage();
  function ajouter() {
    if (message.refuser(note.trim() ? [] : ["Écrivez la note."])) return;
    ajouterSuivi(u, b, aujourdhui(), note);
    setNote("");
    message.ok("Note ajoutée.");
  }
  return (
    <div className="card">
      <h2 className="petit">Accompagnement</h2>
      {liste.filter((s) => s.beneficiaireId === b.id).sort((x, y) => y.date.localeCompare(x.date) || y.le - x.le).map((s) => <Ligne key={s.id} nom={formatDate(s.date)}>{s.note}<br /><span className="note">{s.parNom}</span></Ligne>)}
      <label className="f">Nouvelle note de suivi<textarea maxLength={4000} value={note} onChange={(e) => { setNote(e.target.value); message.effacer(); }} /></label>
      {message.affiche}
      <button type="button" className="btn s" onClick={ajouter}>Ajouter la note</button>
    </div>
  );
}

function Modifier({ b, d, fini }: { b: Beneficiaire; d: Social; fini: () => void }) {
  const { utilisateur: u } = useMagasin();
  const message = useMessage();
  const { s, lier } = useChamps({ nom: b.nom, situation: b.situation, dateNaissance: b.dateNaissance ?? "", sexe: b.sexe as string, adresse: b.adresse, telephone: b.telephone, associationId: b.associationId ?? "", membreId: b.membreId ?? "", besoins: b.besoins }, message.effacer);
  function enregistrer() {
    if (message.refuser([...(s.nom.trim() ? [] : ["Indiquez les noms."]), ...(s.dateNaissance > aujourdhui() ? ["La date de naissance est dans le futur."] : [])])) return;
    enregistrerBeneficiaire(u, { nom: s.nom.trim(), situation: s.situation, dateNaissance: s.dateNaissance || null, sexe: s.sexe as Beneficiaire["sexe"], adresse: s.adresse.trim(), telephone: s.telephone.trim(), associationId: s.associationId || null, membreId: s.membreId.trim() || null, besoins: s.besoins.trim() }, b);
    fini();
  }
  return (
    <div className="card">
      <h2>Modifier la fiche {numeroDeBeneficiaire(b)}</h2>
      <div className="g2 large">
        <label className="f">Noms<input maxLength={300} {...lier("nom")} /></label>
        <label className="f">Situation<select {...lier("situation")}>{SITUATIONS.filter((x) => x !== "Orphelin" || b.situation === x).map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="f">Date de naissance<input type="date" max={aujourdhui()} {...lier("dateNaissance")} /></label>
        <label className="f">Sexe<select {...lier("sexe")}><option value="">Non indiqué</option><option value="F">Femme</option><option value="M">Homme</option></select></label>
        <label className="f">Adresse<input maxLength={300} {...lier("adresse")} /></label>
        <label className="f">Téléphone<input inputMode="tel" maxLength={300} {...lier("telephone")} /></label>
        <label className="f">Association<select {...lier("associationId")}><option value="">Aucune</option>{d.associations.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
        <label className="f">Numéro de membre, s'il existe<input maxLength={30} {...lier("membreId")} /></label>
      </div>
      <label className="f">Besoins<textarea maxLength={4000} {...lier("besoins")} /></label>
      {message.affiche}
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={enregistrer}>Enregistrer</button><button type="button" className="btn s" onClick={fini}>Renoncer</button></div>
    </div>
  );
}
