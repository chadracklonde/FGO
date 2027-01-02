import { useState } from "react";
import { aller, Lien } from "../../composants/Route";
import { deviseDuCompte, type CompteId } from "../../domaine/comptes";
import { controlerDon, numeroDeDon, type NatureDeDon, type SaisieDon } from "../../domaine/dons";
import { EMPLACEMENTS, ETATS_DE_BIEN, numeroDeBien } from "../../domaine/inventaire";
import { aujourdhui } from "../../domaine/mois";
import { lireMontant } from "../../domaine/montants";
import { peutTenirDons } from "../../domaine/roles";
import type { Devise } from "../../domaine/types";
import { agir } from "../../donnees/assistance";
import { enregistrerDon } from "../../donnees/dons";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { BoutonPhoto, comptesActifs, equivalent, OptionsDeCompte, useTaux } from "../finances/commun";
import { Puces, useChamps, useMessage } from "../modules/commun";
import { CadreDons, type DonneesDesDons } from "./commun";

export const NouveauDon = () => <CadreDons titre="Nouveau don" chemin="/dons/nouveau">{(d) => <Contenu d={d} />}</CadreDons>;

function Contenu({ d }: { d: DonneesDesDons }) {
  const { utilisateur: u } = useMagasin();
  const [fait, setFait] = useState<ReturnType<typeof enregistrerDon> | null>(null);
  if (!peutTenirDons(u)) return <div className="card">Le comptable enregistre les dons. Votre rôle les consulte dans le <Lien a="/dons">registre</Lien>.</div>;
  if (!fait) return <Saisie d={d} fini={setFait} />;
  return (
    <div className="card">
      <div className="al ok" role="status">Don enregistré sous le numéro {numeroDeDon(fait.don)}.{fait.bien && ` Bien ${numeroDeBien(fait.bien)} ajouté à l'inventaire.`}</div>
      <div className="row"><Lien a={`/dons/recu?don=${fait.don.id}`} className="btn">Voir le reçu</Lien><button type="button" className="btn s" onClick={() => setFait(null)}>Enregistrer un autre don</button></div>
    </div>
  );
}

function Saisie({ d, fini }: { d: DonneesDesDons; fini: (x: ReturnType<typeof enregistrerDon>) => void }) {
  const { utilisateur: u, association } = useMagasin();
  const jour = aujourdhui();
  const message = useMessage();
  const donateurs = [...d.donateurs].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const [qui, setQui] = useState<SaisieDon["donateur"]>(donateurs.length ? "enregistre" : "nouveau");
  const [nature, setNature] = useState<NatureDeDon>("argent");
  const [durable, setDurable] = useState(false);
  const [piece, setPiece] = useState<string | null>(null);
  const { s, poser, lier } = useChamps({ donateurId: "", nom: "", telephone: "", email: "", adresse: "", date: jour, projetId: "", somme: "", devise: "USD", compte: "caisse_usd", description: "", emplacement: "", detenteur: "", etat: "Bon" }, message.effacer);
  const t = useTaux(d.f, "Taux : 1 USD en CDF");
  const devise = s.devise as Devise;
  const argent = nature === "argent";
  const montant = lireMontant(s.somme, devise);
  const comptes = comptesActifs(d.f, devise);

  function changerDevise(x: Devise) {
    const c = comptesActifs(d.f, x);
    poser({ devise: x, compte: deviseDuCompte(s.compte as CompteId) === x ? s.compte : c[0] ?? s.compte });
  }
  function enregistrer() {
    const saisie: SaisieDon = { ...s, donateur: qui, nature, montant, devise, taux: t.taux, tauxConfirme: t.confirme, compte: s.compte as CompteId, durable };
    if (message.refuser(controlerDon(saisie, jour))) return;
    agir(u, peutTenirDons, () => fini(enregistrerDon(u, { ...saisie, montant: montant! }, d.donateurs.find((x) => x.id === s.donateurId) ?? null, piece, { association, projet: d.projets.find((x) => x.id === s.projetId)?.nom ?? "" })));
  }

  return (
    <>
      <div className="card">
        <h2 className="petit">Donateur</h2>
        <Puces nom="Donateur" actif={qui} choisir={(x) => { setQui(x); message.effacer(); }} choix={[["enregistre", "Enregistré"], ["nouveau", "Nouveau"], ["anonyme", "Anonyme"]]} />
        {qui === "enregistre" && <label className="f">Donateur enregistré<select {...lier("donateurId")}><option value="">Choisir</option>{donateurs.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>}
        {qui === "nouveau" && (
          <div className="g2 large">
            <label className="f">Nom ou raison sociale<input maxLength={300} {...lier("nom")} /></label>
            <label className="f">Téléphone<input type="tel" maxLength={300} {...lier("telephone")} /></label>
            <label className="f">E-mail<input type="email" maxLength={300} {...lier("email")} /></label>
            <label className="f">Adresse<input maxLength={300} {...lier("adresse")} /></label>
          </div>
        )}
        {qui === "anonyme" && <p className="note">Aucun nom ni contact n'est enregistré. Le reçu porte « Donateur anonyme ».</p>}
      </div>
      <div className="card">
        <h2 className="petit">Don</h2>
        <Puces nom="Nature du don" actif={nature} choisir={(x) => { setNature(x); message.effacer(); }} choix={[["argent", "Argent"], ["nature", "En nature"]]} />
        <div className="g2 large">
          <label className="f">Date<input type="date" max={jour} {...lier("date")} /></label>
          <label className="f">Réservé à un projet<select {...lier("projetId")}><option value="">Non réservé</option>{d.projets.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>
          {!argent && <label className="f">Description<input maxLength={300} {...lier("description")} /></label>}
          <label className="f">{argent ? "Montant" : "Valeur estimée"}<input inputMode="decimal" {...lier("somme")} /></label>
          <label className="f">{argent ? "Devise" : "Devise de la valeur"}<select value={devise} onChange={(e) => changerDevise(e.target.value as Devise)}><option value="USD">Dollars</option><option value="CDF">Francs</option></select></label>
          {argent && <label className="f">Reçu dans<select {...lier("compte")}><OptionsDeCompte comptes={comptes} /></select></label>}
          {t.champ}
        </div>
        <p className="note num">Équivalent : {equivalent(montant, devise, t.taux)}</p>
        {devise === "CDF" && t.confirmation}
        {!argent && <label className="ck"><input type="checkbox" checked={durable} onChange={(e) => { setDurable(e.target.checked); message.effacer(); }} /><span>Bien durable : l'inscrire à l'inventaire</span></label>}
        {!argent && durable && <ChampsDuLieu lier={lier} />}
        <BoutonPhoto texte={piece ? "Reprendre la pièce" : "Pièce jointe (bordereau, liste signée, photo)"} reduire={reduireSouche} choisie={setPiece} />
        {piece && <img className="souche" src={piece} alt="Pièce jointe" />}
        <div className="al info">{argent ? "À l'enregistrement : un reçu est créé et le don entre dans les Finances comme recette, rubrique Dons." : durable ? "À l'enregistrement : un reçu est créé et le bien entre à l'inventaire. Aucune recette en argent." : "À l'enregistrement : un reçu est créé. Le don reste au registre, sans recette ni bien à l'inventaire."}</div>
        {message.affiche}
        <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={enregistrer}>Enregistrer le don</button><button type="button" className="btn s" onClick={() => aller("/dons")}>Annuler</button></div>
      </div>
      <p className="note">Un don enregistré ne se modifie pas et ne s'efface pas. Une erreur se corrige par une annulation, avec l'accord du Directeur exécutif, comme pour un reçu de cotisation.</p>
    </>
  );
}

/** Emplacement, détenteur et état d'un bien. */
export function ChampsDuLieu({ lier }: { lier: (k: "emplacement" | "detenteur" | "etat") => { value: string; onChange: (e: { target: { value: string } }) => void } }) {
  return (
    <div className="g2 large">
      <label className="f">Emplacement<input maxLength={300} list="emplacements" {...lier("emplacement")} /></label>
      <datalist id="emplacements">{EMPLACEMENTS.map((x) => <option key={x} value={x} />)}</datalist>
      <label className="f">Détenteur<input maxLength={300} {...lier("detenteur")} /></label>
      <label className="f">État<select {...lier("etat")}>{ETATS_DE_BIEN.map((x) => <option key={x}>{x}</option>)}</select></label>
    </div>
  );
}
