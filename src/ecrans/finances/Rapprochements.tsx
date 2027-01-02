import { useState } from "react";
import { VoirImage } from "../../composants/Image";
import { controlerComptage, ecartDuComptage, soldeAttendu } from "../../domaine/cloture";
import { deviseDuCompte, estSpecial, nomDuCompte, type CompteId } from "../../domaine/comptes";
import { soldes } from "../../domaine/livre";
import { aujourdhui, finDuMois, formatDate } from "../../domaine/mois";
import { formatMontant, lireMontant } from "../../domaine/montants";
import { peutSaisirFinances } from "../../domaine/roles";
import { enregistrerComptage } from "../../donnees/finances";
import { reduireSouche } from "../../donnees/images";
import { useMagasin } from "../../donnees/magasin";
import { BoutonPhoto, CadreFinances, comptesActifs, sommeSignee, type Finances } from "./commun";

export const Rapprochements = () => <CadreFinances titre="Rapprochement" chemin="/finances/rapprochements">{(f) => <Contenu f={f} />}</CadreFinances>;

const estUneCaisse = (c: CompteId) => c.startsWith("caisse_");
const montantLu = (c: CompteId) => (estUneCaisse(c) ? "Montant compté" : c.startsWith("banque_") ? "Solde du relevé de banque" : "Solde du relevé de l'opérateur");
const FAITS = 12;

function Contenu({ f }: { f: Finances }) {
  const { utilisateur: u } = useMagasin();
  const s = soldes(f.livre.lignes, f.comptes);
  // Un compte spécial fermé reste ici tant que son solde n'est pas à zéro.
  const comptes = [...comptesActifs(f), ...f.comptes.filter((c) => estSpecial(c.id) && (c.actif || s[c.id])).map((c) => c.id)];
  const [compte, setCompte] = useState<CompteId>(comptes[0] ?? "caisse_usd");
  const faits = [...f.comptages].sort((a, b) => b.date.localeCompare(a.date) || b.le - a.le).slice(0, FAITS);
  return (
    <div className="cote">
      <div className="col">
        {peutSaisirFinances(u) ? (
          <>
            <div className="row" role="group" aria-label="Compte">{comptes.map((c) => <button key={c} type="button" className={`chip ${c === compte ? "on" : ""}`} aria-pressed={c === compte} onClick={() => setCompte(c)}>{nomDuCompte(c)}</button>)}</div>
            <Saisie key={`${compte}_${f.comptages.length}`} f={f} compte={compte} />
          </>
        ) : <div className="card">Le comptable rapproche chaque compte avec la caisse comptée ou le relevé. Le Trésorier général consulte le résultat.</div>}
      </div>
      <div className="card">
        <h2>Rapprochements faits</h2>
        {!faits.length && <p>Aucun rapprochement.</p>}
        {faits.map((c) => {
          const ecart = ecartDuComptage(c, f.livre.lignes, f.comptes);
          return (
            <div className="ligne8" key={c.id}>
              <div className="mt"><b>{nomDuCompte(c.compte)}, au {formatDate(c.date)}</b><span className={`tag ${ecart ? "bad" : "ok"}`}>{ecart ? `Écart : ${sommeSignee(ecart, deviseDuCompte(c.compte))}` : "Sans écart"}</span></div>
              <span className="note num">Constaté : {formatMontant(c.montant, deviseDuCompte(c.compte))}. Par {c.parNom}.{c.nonPointees?.length ? ` Écritures absentes du relevé : ${c.nonPointees.length}.` : ""}{c.explication && ` ${c.explication}`}</span>
              <VoirImage collection="copies_comptages" id={c.id} texte="Voir la pièce" nom={`Pièce du rapprochement, ${nomDuCompte(c.compte)}`} />
            </div>
          );
        })}
        <p className="note">Une opération enregistrée après coup peut rouvrir un écart. L'année se clôt quand chaque compte utilisé est juste à la fin de décembre.</p>
      </div>
    </div>
  );
}

function Saisie({ f, compte }: { f: Finances; compte: CompteId }) {
  const { utilisateur: u } = useMagasin();
  const jour = aujourdhui();
  const devise = deviseDuCompte(compte);
  const [date, setDate] = useState(jour);
  const [texte, setTexte] = useState("");
  const [nonPointees, setNonPointees] = useState<string[]>([]);
  const [explication, setExplication] = useState("");
  const [piece, setPiece] = useState<string | null>(null);
  const [erreur, setErreur] = useState("");
  const caisse = estUneCaisse(compte);
  const debut = `${date.slice(0, 7)}-01`;
  // Les écritures laissées de côté la dernière fois restent à pointer, même si elles sont d'un autre mois.
  const anciennes = [...f.comptages].filter((c) => c.compte === compte).sort((a, b) => b.date.localeCompare(a.date) || b.le - a.le)[0]?.nonPointees ?? [];
  const operations = f.livre.lignes.filter((l) => l.compte === compte && l.date <= date && (l.date >= debut || anciennes.includes(l.id))).sort((a, b) => b.date.localeCompare(a.date));
  const retenues = nonPointees.filter((id) => operations.some((l) => l.id === id));
  const livre = soldeAttendu(compte, date, [], f.livre.lignes, f.comptes);
  const attendu = soldeAttendu(compte, date, retenues, f.livre.lignes, f.comptes);
  const montant = lireMontant(texte, devise);
  const ecart = montant === null ? 0 : montant - attendu;

  function enregistrer() {
    const s = { compte, date, montant, explication: ecart ? explication : "", nonPointees: retenues, piece };
    const motifs = controlerComptage(s, jour, attendu);
    if (motifs.length) return setErreur(motifs.join(" "));
    enregistrerComptage(u, { ...s, montant: s.montant!, piece: s.piece! });
  }
  return (
    <>
      <div className="card">
        <h2>{nomDuCompte(compte)}</h2>
        <label className="f">Au<input type="date" max={jour} value={date} onChange={(e) => { setDate(e.target.value); setErreur(""); }} /></label>
        {date && date !== finDuMois(date.slice(0, 7)) && <p className="note">D'habitude, un rapprochement se fait au dernier jour du mois.</p>}
        <div className="dl"><span>Solde du livre</span><span className="num">{formatMontant(livre, devise)}</span></div>
        {attendu !== livre && <div className="dl"><span>Solde attendu sur le relevé</span><span className="num">{formatMontant(attendu, devise)}</span></div>}
        <label className="f">{montantLu(compte)} ({devise})<input inputMode="decimal" value={texte} onChange={(e) => { setTexte(e.target.value); setErreur(""); }} /></label>
        <div className={`al ${montant === null ? "info" : ecart ? "bad" : "ok"}`} role="status">{montant === null ? "Saisissez le montant constaté." : ecart ? `Écart : ${sommeSignee(ecart, devise)}` : "Aucun écart."}</div>
      </div>
      <div className="card">
        <h2 className="petit">{caisse ? "Écritures du mois" : "Pointage avec le relevé"}</h2>
        {!operations.length && <p>Aucune écriture.</p>}
        {operations.map((l) => (
          <div className="dl" key={`${l.id}${l.annulation ? "_annulation" : ""}`}>
            {caisse ? <span>{formatDate(l.date)} · {l.libelle}</span> : (
              <label className="ck"><input type="checkbox" checked={!retenues.includes(l.id)} onChange={(e) => { setNonPointees(e.target.checked ? nonPointees.filter((x) => x !== l.id) : [...nonPointees, l.id]); setErreur(""); }} /><span>{formatDate(l.date)} · {l.libelle}</span></label>
            )}
            <span className="num">{sommeSignee(l.montant, devise)}</span>
          </div>
        ))}
        {!caisse && <p className="note">Décochez une écriture absente du relevé : elle reste à rapprocher.</p>}
      </div>
      <div className="card">
        {ecart !== 0 && <label className="f">Explication de l'écart<textarea maxLength={300} rows={3} value={explication} onChange={(e) => { setExplication(e.target.value); setErreur(""); }} /></label>}
        <BoutonPhoto texte={piece ? "Reprendre la photo" : caisse ? "Photographier le comptage signé" : "Photographier le relevé"} choisie={(x) => { setPiece(x); setErreur(""); }} reduire={reduireSouche} />
        {piece && <p role="status" className="note">Pièce photographiée.</p>}
        {erreur && <div className="al bad" role="alert">{erreur}</div>}
        <button type="button" className="btn" onClick={enregistrer}>Enregistrer le rapprochement</button>
      </div>
    </>
  );
}
