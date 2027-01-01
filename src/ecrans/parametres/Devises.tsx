import { useState } from "react";
import { useAction } from "../../composants/action";
import { formatDate } from "../../domaine/mois";
import { controlerSeuils, lireSeuils, type Seuils } from "../../domaine/circuit";
import { formatUsd, lireMontant, SEUIL_RESTE_MAX_CDF } from "../../domaine/montants";
import { peutRegler, peutReglerSeuil, peutVoirDevises } from "../../domaine/roles";
import { dernierTaux } from "../../domaine/versement";
import { useMagasin } from "../../donnees/magasin";
import { enregistrerAssociation } from "../../donnees/parametres";
import { enregistrerParametre, useParametre } from "../../donnees/reglages";
import { Cadre } from "./Cadre";

export const Devises = () => <Cadre titre="Devises et taux" chemin="/parametres/devises" ouvert={peutVoirDevises}>{() => <Reglages />}</Cadre>;

const nombre = (n: number) => n.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ");

function Reglages() {
  const d = useMagasin();
  const ecrit = peutRegler(d.utilisateur);
  const [saisi, setSaisi] = useState<string | null>(null);
  const { lancer, attente, avis, refuser, effacer } = useAction();
  const seuil = saisi ?? String(d.association.seuilResteCdf);
  const valide = /^\d{1,4}$/.test(seuil) && Number(seuil) <= SEUIL_RESTE_MAX_CDF;
  const taux = dernierTaux(d.versements);
  const reference = taux ?? 2800;
  const historique = [...new Map([...d.versements].sort((a, b) => b.date.localeCompare(a.date) || b.numero.localeCompare(a.numero)).map((v) => [`${v.date} ${v.encaisseParNom} ${v.taux}`, v])).values()].slice(0, 10);

  async function enregistrer() {
    if (!valide) return refuser(`Saisissez un montant entre 0 et ${nombre(SEUIL_RESTE_MAX_CDF)} CDF.`);
    if (await lancer(() => enregistrerAssociation(d.utilisateur.uid, d.association, { seuilResteCdf: Number(seuil) }), "Seuil enregistré.")) setSaisi(null);
  }

  return (
    <div className="grille">
      <div className="col">
        <div className="card">
          <h2>Devises</h2>
          <div>
            <div className="dl"><span>Dollar</span><span>USD</span></div>
            <div className="dl"><span>Franc congolais</span><span>CDF</span></div>
            <div className="dl"><span>Montants des catégories</span><span>en USD</span></div>
          </div>
          <p className="note">Chaque devise a sa caisse et son solde.</p>
        </div>
        <div className="card">
          <h2>Petit reste toléré en francs</h2>
          <label className="f">Seuil (CDF), de 0 à 5 000<input type="number" min="0" max={SEUIL_RESTE_MAX_CDF} inputMode="numeric" disabled={!ecrit} value={seuil} onChange={(e) => { setSaisi(e.target.value); effacer(); }} /></label>
          {avis}
          <p className="note">Au taux de {nombre(reference)}, {valide ? nombre(Number(seuil)) : "…"} CDF valent {valide ? formatUsd((Number(seuil) * 100) / reference) : "…"}. Un reste dû inférieur ou égal compte comme payé quand le versement est en francs.</p>
          {ecrit && <button type="button" className="btn" disabled={attente} onClick={() => void enregistrer()}>Enregistrer</button>}
        </div>
        <Approbation />
      </div>
      <div className="card">
        <h2>Taux de change</h2>
        <div>
          <div className="dl gros"><span>Dernier taux saisi</span><span className="num">{taux ? `1 USD = ${nombre(taux)} CDF` : "aucun"}</span></div>
          {historique.map((v) => <div className="dl" key={v.id}><span className="num">{formatDate(v.date)} · {v.encaisseParNom}</span><span className="num">{nombre(v.taux)}</span></div>)}
        </div>
        <p className="note">Le taux se saisit à chaque versement et reste attaché à l'opération. Le dernier est proposé et doit être confirmé ; un écart de plus de 10 % déclenche une alerte.</p>
      </div>
    </div>
  );
}

/** Jusqu'à ces sommes, le Directeur exécutif approuve. */
function Approbation() {
  const s = useParametre("seuils", lireSeuils);
  return s && <FormulaireDuSeuil key={`${s.usd}_${s.cdf}`} s={s} />;
}

function FormulaireDuSeuil({ s }: { s: Seuils }) {
  const { utilisateur: u } = useMagasin();
  const ecrit = peutReglerSeuil(u);
  const [usd, setUsd] = useState((s.usd / 100).toFixed(2).replace(".", ","));
  const [cdf, setCdf] = useState(String(s.cdf));
  const { lancer, attente, avis, refuser, effacer } = useAction();
  function enregistrer() {
    const lu = { usd: lireMontant(usd, "USD"), cdf: lireMontant(cdf, "CDF") };
    const motifs = controlerSeuils(lu);
    if (motifs.length) return refuser(motifs.join(" "));
    void lancer(() => enregistrerParametre(u.uid, "seuils", s, lu), "Seuil d'approbation enregistré.");
  }
  return (
    <div className="card">
      <h2>Seuil d'approbation des dépenses</h2>
      <div className="g2 large">
        <label className="f">En dollars<input inputMode="decimal" disabled={!ecrit} value={usd} onChange={(e) => { setUsd(e.target.value); effacer(); }} /></label>
        <label className="f">En francs<input inputMode="numeric" disabled={!ecrit} value={cdf} onChange={(e) => { setCdf(e.target.value); effacer(); }} /></label>
      </div>
      {avis}
      {ecrit && <button type="button" className="btn" disabled={attente} onClick={enregistrer}>Enregistrer le seuil</button>}
      <p className="note">Jusqu'à cette somme comprise, le Directeur exécutif approuve. Au-dessus, il donne son avis et le Président approuve. Seul le Président change ce seuil.</p>
    </div>
  );
}
