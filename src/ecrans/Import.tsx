import { useState } from "react";
import { useAction } from "../composants/action";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { dateDeMiseEnService } from "../domaine/association";
import { classer, lireTableau, type Choix, type LigneLue } from "../domaine/import";
import { formatDate } from "../domaine/mois";
import { peutEditerFiches } from "../domaine/roles";
import { lireFichier } from "../donnees/fichier";
import { useMagasin } from "../donnees/magasin";
import { importerMembres } from "../donnees/membres";

export function Import() {
  const d = useMagasin();
  const miseEnService = dateDeMiseEnService(d.association);
  const [fichier, setFichier] = useState<{ nom: string; lignes: LigneLue[] } | null>(null);
  const [choix, setChoix] = useState<Record<number, Choix>>({});
  const [fait, setFait] = useState("");
  const { lancer, attente, avis } = useAction();

  if (!peutEditerFiches(d.utilisateur)) return <Coquille titre="Import des adhérents" chemin="/import"><div className="card">Votre rôle ne permet pas d'importer des fiches.</div></Coquille>;

  // Après l'import, les fiches créées ne doivent pas s'afficher comme des doublons.
  const lignes = fichier && miseEnService && !fait ? classer(fichier.lignes, choix, { categories: d.categories, miseEnService, membres: d.membres }) : [];
  const pretes = lignes.filter((l) => l.pret);
  const choisir = (ligne: number, x: Choix) => setChoix({ ...choix, [ligne]: { ...choix[ligne], ...x } });

  const ouvrir = (f: File | undefined) =>
    f && lancer(async () => {
      const lues = lireTableau(await lireFichier(f).catch((e: Error) => { throw /^(Ancien format|Ce fichier n'est pas un tableur)/.test(e.message) ? e : new Error("Ce fichier ne peut pas être lu. Enregistrez la liste au format .xlsx ou CSV."); }));
      if (!lues.length) throw new Error("Ce fichier ne contient aucune ligne.");
      setChoix({});
      setFait("");
      setFichier({ nom: f.name, lignes: lues });
    }, "Fichier lu. Vérifiez les lignes avant l'import.");

  const importer = () =>
    lancer(async () => {
      const crees = importerMembres(d.utilisateur.uid, pretes.map((l) => ({ nom: l.nom, montantCents: l.montantCents!, dateAdhesion: l.dateAdhesion!, categorieId: l.categorieId })), miseEnService);
      const reste = lignes.length - crees.length;
      setFait(`${crees.length} fiche${crees.length > 1 ? "s créées" : " créée"}, à compléter.${reste ? ` ${reste} ligne${reste > 1 ? "s ne sont pas importées" : " n'est pas importée"}.` : ""}`);
    }, "Les fiches partent vers le serveur. Gardez l'application ouverte jusqu'à « En ligne · synchronisé ».");

  return (
    <Coquille titre="Import des adhérents" chemin="/import">
      <div className="card">
        <h2>1. Choisir le fichier</h2>
        <p className="note">Liste actuelle des adhérents : nom (post-nom et prénom dans la même colonne ou à part), montant payé en dollars, date d'adhésion (JJ/MM/AAAA). Tableur .xlsx ou CSV.</p>
        <div className="dl"><span>Mise en service</span><span className="num">{miseEnService ? formatDate(miseEnService) : "non réglée"}</span></div>
        {!miseEnService ? <div className="al warn">L'administrateur technique doit d'abord régler la date de mise en service dans les paramètres.</div>
          : !d.enLigne || !d.serie ? <div className="al warn">L'import demande internet et un appareil déjà enregistré.</div>
          : <span className="btn s fichier">{fichier ? `${fichier.nom} (${fichier.lignes.length} ligne${fichier.lignes.length > 1 ? "s" : ""})` : "Choisir le fichier"}<input type="file" accept=".xlsx,.xls,.csv,text/csv" aria-label="Choisir le fichier" disabled={attente} onChange={(e) => { void ouvrir(e.target.files?.[0]); e.target.value = ""; }} /></span>}
        {avis}
      </div>
      {lignes.length > 0 && (
        <div className="card">
          <h2>2. Vérifier les lignes</h2>
          <strong className="num" role="status">{pretes.length} {pretes.length > 1 ? "lignes prêtes" : "ligne prête"} sur {lignes.length}</strong>
          {!fait && !pretes.length && (
            <div className="al bad" role="alert">Aucune ligne ne peut être importée pour l'instant. Le fichier doit contenir trois colonnes : le nom, le montant payé en dollars et la date d'adhésion. Une première ligne de titres (« Nom », « Montant », « Date ») aide à les reconnaître.</div>
          )}
          {lignes.map((l) => (
            <div className="entree" key={l.ligne}>
              <div className="row" style={{ justifyContent: "space-between", gap: 8 }}><b>{l.nom || `Ligne ${l.ligne}`}</b><span className={`tag ${l.cls}`}>{l.etat}</span></div>
              <div className="note num">{l.info}</div>
              {l.doublon && !fait && (
                <button type="button" className="chip" style={{ alignSelf: "flex-start" }} aria-label={choix[l.ligne]?.garder ? `Ignorer la ligne ${l.ligne}` : `Garder quand même la ligne ${l.ligne}`} onClick={() => choisir(l.ligne, { garder: !choix[l.ligne]?.garder })}>{choix[l.ligne]?.garder ? "Ignorer cette ligne" : "Garder quand même"}</button>
              )}
              {(l.choisirDate || l.choisirCategorie) && (
                <div className="g2 large">
                  {l.choisirDate && <label className="f">Date d'adhésion<input type="date" value={choix[l.ligne]?.date ?? ""} onChange={(e) => choisir(l.ligne, { date: e.target.value })} /></label>}
                  {l.choisirCategorie && <label className="f">Catégorie<select value={choix[l.ligne]?.categorieId ?? ""} onChange={(e) => choisir(l.ligne, { categorieId: e.target.value })}><option value="">Choisir</option>{d.categories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {(lignes.length > 0 || fait) && (
        <div className="card">
          <h2>3. Importer</h2>
          <p>L'argent reçu avant la mise en service est noté sur les fiches, sans créer de recette. Les fiches se complètent ensuite.</p>
          <p className="note">Sans date de naissance, un membre est traité comme un mineur sur la page publique de sa carte. Complétez les fiches avant de préparer les cartes.</p>
          {fait ? (
            <><div className="al ok" role="status">{fait}</div><Lien a="/membres" className="btn s">Voir la liste des membres</Lien></>
          ) : (
            <button type="button" className="btn" disabled={attente || !pretes.length} onClick={() => void importer()}>{pretes.length > 1 ? `Importer les ${pretes.length} fiches prêtes` : "Importer la fiche prête"}</button>
          )}
        </div>
      )}
    </Coquille>
  );
}
