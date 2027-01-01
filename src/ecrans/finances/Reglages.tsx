import { useState } from "react";
import { useAction } from "../../composants/action";
import { deviseDuCompte, estSpecial, nomDuCompte, type CompteDeTresorerie } from "../../domaine/comptes";
import { aujourdhui } from "../../domaine/mois";
import { lireMontant } from "../../domaine/montants";
import type { Rubrique, Sens } from "../../domaine/rubriques";
import { enregistrerRubrique, initialiserRubriques, reglerCompte } from "../../donnees/finances";
import { useMagasin } from "../../donnees/magasin";
import { lireNombre, type Finances } from "./commun";

/** Solde d'ouverture des comptes et liste des rubriques. Réservé au comptable, avec internet. */
export function Reglages({ f }: { f: Finances }) {
  // Le volet reste comme il était à l'arrivée : sinon il se referme sur le message de création.
  const [aCreer] = useState(!f.rubriques.length);
  return (
    <>
      <details className="card"><summary><b>Comptes et soldes d'ouverture</b></summary><Comptes f={f} /></details>
      <details className="card" open={aCreer}><summary><b>Rubriques</b></summary><Rubriques f={f} /></details>
    </>
  );
}

const enTexte = (c: CompteDeTresorerie) => (deviseDuCompte(c.id) === "USD" ? (c.ouverture / 100).toFixed(2).replace(".", ",") : String(c.ouverture));

function Comptes({ f }: { f: Finances }) {
  // Ici et non dans le formulaire : il se recrée quand le compte change, et le message se perdrait.
  const action = useAction();
  const [choix, setChoix] = useState(f.comptes[0]!.id);
  const c = f.comptes.find((x) => x.id === choix)!;
  return (
    <div className="col">
      <p className="note">Somme présente au début du jour choisi. Les opérations plus anciennes sont réputées comprises dans cette somme.</p>
      <label className="f">Compte à régler<select value={choix} onChange={(e) => { setChoix(e.target.value as typeof choix); action.effacer(); }}>{f.comptes.filter((x) => !estSpecial(x.id)).map((x) => <option key={x.id} value={x.id}>{nomDuCompte(x.id)}{x.actif ? "" : " (non utilisé)"}</option>)}</select></label>
      <Compte key={`${c.id}${c.ouvertLe}${c.ouverture}${c.actif}`} c={c} action={action} />
    </div>
  );
}

function Compte({ c, action }: { c: CompteDeTresorerie; action: ReturnType<typeof useAction> }) {
  const { utilisateur: u } = useMagasin();
  const devise = deviseDuCompte(c.id);
  const jour = aujourdhui();
  const [actif, setActif] = useState(c.actif);
  const [somme, setSomme] = useState(enTexte(c));
  const [date, setDate] = useState(c.ouvertLe ?? "");
  const [tx, setTx] = useState(c.taux ? String(c.taux) : "");
  const { lancer, attente, avis, refuser } = action;

  function enregistrer() {
    const ouverture = lireMontant(somme || "0", devise);
    const taux = lireNombre(tx) || null;
    if (ouverture === null) return refuser("Saisissez la somme d'ouverture.");
    if (ouverture && !date) return refuser("Choisissez le jour d'ouverture.");
    if (date > jour) return refuser("La date est dans le futur.");
    if (ouverture && devise === "CDF" && !taux) return refuser("Saisissez le taux du jour d'ouverture.");
    void lancer(() => reglerCompte(u.uid, c, { id: c.id, actif, ouverture, ouvertLe: date || null, taux }), "Compte enregistré.");
  }

  return (
    <>
      <label className="ck"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /><span>Compte utilisé par la fondation</span></label>
      <div className="g2 large">
        <label className="f">Somme d'ouverture ({devise})<input inputMode="decimal" value={somme} onChange={(e) => setSomme(e.target.value)} /></label>
        <label className="f">Jour d'ouverture<input type="date" max={jour} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        {devise === "CDF" && <label className="f">Taux de ce jour (1 USD = … CDF)<input inputMode="decimal" value={tx} onChange={(e) => setTx(e.target.value)} /></label>}
      </div>
      {avis}
      <button type="button" className="btn s" disabled={attente} onClick={enregistrer}>Enregistrer le compte</button>
    </>
  );
}

const idDe = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);

function Rubriques({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const { lancer, attente, avis, refuser } = useAction();
  const [nom, setNom] = useState("");
  const [sens, setSens] = useState<Sens>("depense");

  function ajouter() {
    const id = idDe(nom);
    if (!id) return refuser("Saisissez le nom de la rubrique.");
    if (f.rubriques.some((r) => r.id === id || r.nom.toLowerCase() === nom.trim().toLowerCase())) return refuser("Cette rubrique existe déjà.");
    void lancer(() => enregistrerRubrique(u.uid, null, { id, nom: nom.trim(), sens, active: true }), "Rubrique ajoutée.").then((fait) => fait && setNom(""));
  }
  const basculer = (r: Rubrique) => void lancer(() => enregistrerRubrique(u.uid, r, { ...r, active: !r.active }), r.active ? "Rubrique désactivée." : "Rubrique réactivée.");

  return (
    <div className="col">
      {!f.rubriques.length && (
        <div className="al warn">
          Aucune rubrique : les saisies sont impossibles.
          <div style={{ marginTop: 8 }}><button type="button" className="btn" disabled={attente} onClick={() => void lancer(() => initialiserRubriques(u.uid), "Rubriques de départ créées.")}>Créer les rubriques de départ</button></div>
        </div>
      )}
      {(["recette", "depense"] as const).map((x) => f.rubriques.some((r) => r.sens === x) && (
        <div key={x}>
          <h3>{x === "recette" ? "Recettes" : "Dépenses"}</h3>
          {f.rubriques.filter((r) => r.sens === x).map((r) => <div className="inter" key={r.id}><span className={r.active ? "" : "raye"}>{r.nom}</span><button type="button" className="chip" disabled={attente} aria-label={`${r.active ? "Désactiver" : "Réactiver"} ${r.nom}`} onClick={() => basculer(r)}>{r.active ? "Désactiver" : "Réactiver"}</button></div>)}
        </div>
      ))}
      <div className="g2 large">
        <label className="f">Nouvelle rubrique<input value={nom} onChange={(e) => setNom(e.target.value)} /></label>
        <label className="f">Sens<select value={sens} onChange={(e) => setSens(e.target.value as Sens)}><option value="depense">Dépense</option><option value="recette">Recette</option></select></label>
      </div>
      {avis}
      <button type="button" className="btn s" disabled={attente} onClick={ajouter}>Ajouter la rubrique</button>
      <p className="note">Une rubrique se désactive, elle ne se supprime pas.</p>
    </div>
  );
}
