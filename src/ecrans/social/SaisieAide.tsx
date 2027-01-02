import { useState } from "react";
import { annoncer } from "../../composants/Annonce";
import { texteDesSeuils, useSeuils } from "../../composants/Circuit";
import { aller } from "../../composants/Route";
import { auDessus } from "../../domaine/circuit";
import { aujourdhui } from "../../domaine/mois";
import { lireMontant } from "../../domaine/montants";
import type { Projet } from "../../domaine/projets";
import { controlerAide, NATURES, numeroDeBeneficiaire, type Nature } from "../../domaine/social";
import type { Devise } from "../../domaine/types";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { reduireSouche } from "../../donnees/images";
import { enregistrerAide } from "../../donnees/social";
import { BoutonPhoto } from "../finances/commun";
import { useChamps, useMessage } from "../modules/commun";
import { CadreSocial, type Social } from "./commun";

export const SaisieAide = ({ beneficiaire }: { beneficiaire: string | null }) => <CadreSocial titre="Remettre une aide" chemin="/beneficiaires/aide">{(d) => <Formulaire d={d} depart={beneficiaire ?? ""} />}</CadreSocial>;

function Formulaire({ d, depart }: { d: Social; depart: string }) {
  const { utilisateur: u } = useMagasin();
  const seuils = useSeuils();
  const message = useMessage();
  const { liste: projets = [] } = useListe<Projet>("projets");
  const { s, lier } = useChamps({ beneficiaireId: depart, date: aujourdhui(), nature: "vivres", detail: "", valeur: "", devise: "USD", projetId: "" }, message.effacer);
  const [enDon, setEnDon] = useState(false);
  const [piece, setPiece] = useState<string | null>(null);
  const devise = s.devise as Devise;
  const montant = lireMontant(s.valeur, devise);
  const b = d.beneficiaires.find((x) => x.id === s.beneficiaireId);
  const saisie = { beneficiaireId: b?.id ?? "", date: s.date, nature: s.nature as Nature, enDon, montant };
  function enregistrer() {
    if (message.refuser(controlerAide(saisie))) return;
    enregistrerAide(u, { ...saisie, montant: montant!, numero: b!.numero, detail: s.detail.trim(), devise, projetId: s.projetId || null }, enDon ? null : piece);
    aller(`/beneficiaires/fiche?beneficiaire=${b!.id}`);
    annoncer(enDon ? "Aide enregistrée." : "Aide enregistrée. Le comptable demande la dépense, puis l'aide se remet après approbation.");
  }
  return (
    <div className="card">
      <label className="f">Bénéficiaire<select {...lier("beneficiaireId")}><option value="">Choisir</option>{[...d.beneficiaires].sort((x, y) => x.nom.localeCompare(y.nom)).map((x) => <option key={x.id} value={x.id}>{x.nom}, {numeroDeBeneficiaire(x)}</option>)}</select></label>
      <div className="g2 large">
        <label className="f">Date<input type="date" {...lier("date")} /></label>
        <label className="f">Nature<select {...lier("nature")}>{Object.entries(NATURES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="f">Valeur<input inputMode="decimal" {...lier("valeur")} /></label>
        <label className="f">Devise<select {...lier("devise")}><option value="USD">Dollars</option><option value="CDF">Francs</option></select></label>
      </div>
      <label className="f">Détail, sans nom de personne<input maxLength={200} {...lier("detail")} /></label>
      <label className="f">Projet<select {...lier("projetId")}><option value="">Aucun projet</option>{projets.filter((p) => p.etat !== "termine").map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>
      <label className="ck"><input type="checkbox" checked={enDon} onChange={(e) => { setEnDon(e.target.checked); message.effacer(); }} />Tirée d'un don en nature déjà reçu (aucune dépense)</label>
      <div className="al info">
        {enDon ? "Aide en nature reçue en don : elle sort du stock, sans dépense."
          : devise === "CDF" ? `Crée une dépense. Jusqu'à ${texteDesSeuils(seuils)}, le Directeur exécutif approuve ; au-dessus, le Président approuve après son avis. La conversion se fait au taux du jour de la demande.`
          : montant && auDessus(montant, seuils) ? "Crée une dépense au-dessus du seuil : avis du Directeur exécutif, puis approbation du Président."
          : "Crée une dépense dans le seuil : approbation du Directeur exécutif avant la remise."}
        {!enDon && " Le comptable enregistre la demande avec la pièce. Il voit le numéro du bénéficiaire, pas son nom."}
      </div>
      {!enDon && (
        <>
          <span className="etiquette">Justificatif, s'il existe déjà : devis, facture ou ordonnance</span>
          {piece && <div className="vide"><img src={piece} alt="Justificatif de l'aide" /></div>}
          <BoutonPhoto texte={piece ? "Reprendre la photo" : "Photographier le justificatif"} choisie={setPiece} reduire={reduireSouche} />
          <p className="note">Le comptable le retrouve en demandant la dépense, et le voit. Évitez une pièce qui montre un nom.</p>
        </>
      )}
      {message.affiche}
      <button type="button" className="btn" onClick={enregistrer}>Enregistrer l'aide</button>
      <p className="note">Au moment de la remise, photographiez la décharge signée depuis la fiche du bénéficiaire.</p>
    </div>
  );
}
