import { useEffect, useRef, useState } from "react";
import { NotesAssistance } from "../composants/Assistance";
import { usePhoto } from "../composants/photo";
import { useAbsence } from "../composants/Absence";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { titreDe } from "../domaine/association";
import { signataire } from "../domaine/annulations";
import { etatDeCarte, signataireDeLaCarte, type CarteMembre, type EtatDeCarte, type Validation } from "../domaine/carte";
import { nomComplet, type Membre } from "../domaine/membre";
import { formatUsd } from "../domaine/montants";
import { peutImprimerSignee, peutValiderCarte, peutVoirCartes, type Utilisateur } from "../domaine/roles";
import { agir, auNom } from "../donnees/assistance";
import { lireImages, noterImpression, remplacerCarte, validerCarte } from "../donnees/cartes";
import { useMagasin } from "../donnees/magasin";
import { Carte } from "../impressions/Carte";
import { imprimer } from "../impressions/imprimer";

const FILTRES: [EtatDeCarte, string][] = [["avalider", "À valider"], ["aimprimer", "À imprimer"], ["imprimee", "Imprimées"]];
const ETATS: Record<EtatDeCarte, [texte: string, cls: string]> = { avalider: ["à valider", "warn"], aimprimer: ["validée, à imprimer", "ok"], imprimee: ["imprimée", ""] };

/** Pourquoi la signature ne s'imprime pas depuis ce compte. */
export const reserve = (v: Validation | undefined): string => `La signature sort pour ${v?.nom ?? "la personne qui a validé cette carte"} et pour le super administrateur.`;

/** La carte est validée au nom de cette personne, pas du super administrateur. */
const parQui = (u: Utilisateur) => (u.role === "superadmin" ? `au nom de ${auNom(u).nom}` : `par le ${u.role === "secretaire_general" ? "secrétaire général" : "Directeur exécutif"}`);

interface Ligne {
  c: CarteMembre;
  m: Membre;
  etat: EtatDeCarte;
}

export function Cartes({ membreId = null }: { membreId?: string | null }) {
  const d = useMagasin();
  const actifs = d.membres.filter((m) => m.statut === "actif").sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), "fr"));
  const toutes = actifs.flatMap((m): Ligne[] => { const c = d.carteActive(m); return c ? [{ c, m, etat: etatDeCarte(c.code, d) }] : []; });
  // Tant que rien n'est choisi, l'écran suit la carte demandée par le lien.
  const [filtreChoisi, setFiltre] = useState<EtatDeCarte | null>(null);
  const [choix, setChoix] = useState<string | null>(membreId);
  const filtre = filtreChoisi ?? toutes.find((l) => l.m.id === membreId)?.etat ?? "avalider";
  const [message, setMessage] = useState("");
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  const lignes = toutes.filter((l) => l.etat === filtre);
  const choisie = lignes.find((l) => l.m.id === choix) ?? lignes[0];
  // Le coche porte sur la liste « À valider » ; une adhésion qui n'est plus soldée ne se valide pas.
  const u = d.utilisateur;
  const validables = filtre === "avalider" && peutValiderCarte(u) ? lignes.filter((l) => d.etat(l.m).adhesion.soldee) : [];
  const aValider = validables.filter((l) => coches.has(l.c.code));
  const absence = useAbsence();
  const sansCarte = actifs.filter((m) => !d.carteActive(m)).map((m) => ({ m, e: d.etat(m) }));

  function validerCochees() {
    for (const { c, m } of aValider) validerCarte(u, c, m.numero, titreDe(auNom(u), d.association.signataires));
    setFiltre("aimprimer"); setChoix(null); setCoches(new Set());
    setMessage(`${aValider.length} carte${aValider.length > 1 ? "s validées" : " validée"} ${parQui(u)}.`);
  }

  if (!peutVoirCartes(u)) return <Coquille titre="Cartes de membre" chemin="/cartes"><div className="card">Votre rôle ne permet pas de voir les cartes à valider.</div></Coquille>;

  return (
    <Coquille titre="Cartes de membre" chemin="/cartes">
      <div className="grille">
        <div className="col">
          <div className="card">
            <div className="row">
              {FILTRES.map(([k, nom]) => <button key={k} type="button" className={`chip ${filtre === k ? "on" : ""}`} aria-pressed={filtre === k} onClick={() => { setFiltre(k); setChoix(null); setMessage(""); }}>{nom} ({toutes.filter((l) => l.etat === k).length})</button>)}
            </div>
            {lignes.length === 0 && <p>{d.charge ? "Aucune carte dans cette liste." : "Chargement des cartes…"}</p>}
            {validables.length > 1 && (
              <label className="ck"><input type="checkbox" checked={aValider.length === validables.length} onChange={(e) => setCoches(new Set(e.target.checked ? validables.map((l) => l.c.code) : []))} />Tout cocher ({validables.length})</label>
            )}
            {lignes.map((l) => { const ligne = (
              <button key={l.c.code} type="button" className={`ligne ${l === choisie ? "on" : ""}`} aria-pressed={l === choisie} onClick={() => { setFiltre(filtre); setChoix(l.m.id); setMessage(""); }}>
                <span><b>{nomComplet(l.m)}</b><br /><span className="note num">{l.m.numero} · {d.categorieDe(l.m)?.nom}</span></span>
                <span className={`tag ${ETATS[l.etat][1]}`}>{ETATS[l.etat][0]}</span>
              </button>
            ); return validables.length > 1 && validables.includes(l) ? (
              <div key={l.c.code} className="ligne-cochee"><input type="checkbox" aria-label={`Cocher ${nomComplet(l.m)}`} checked={coches.has(l.c.code)} onChange={() => setCoches((x) => new Set(x.has(l.c.code) ? [...x].filter((y) => y !== l.c.code) : [...x, l.c.code]))} />{ligne}</div>
            ) : ligne; })}
            {validables.length > 1 && (
              <>
                {absence.champ}
                <button type="button" className="btn" disabled={!aValider.length} onClick={() => absence.manque() || agir(u, peutValiderCarte, validerCochees)}>Valider les cartes cochées ({aValider.length})</button>
                <p className="note">Ouvrez chaque carte pour vérifier la photo et les noms avant de valider.</p>
              </>
            )}
          </div>
          {sansCarte.length > 0 && (
            <div className="card">
              <h2>Pas encore de carte</h2>
              <div>{sansCarte.map(({ m, e }) => <div className="dl" key={m.id}><Lien a={`/fiche?membre=${m.id}`} className="nom leger">{nomComplet(m)}</Lien><span className="num">{e.adhesion.soldee ? "à préparer sur la fiche" : `adhésion : reste ${formatUsd(e.adhesion.resteCents)}`}</span></div>)}</div>
              <p className="note">La carte est délivrée quand l'adhésion est entièrement payée.</p>
            </div>
          )}
        </div>
        {choisie ? (
          <Detail key={choisie.m.id} l={choisie} message={message} suivre={(etat, texte) => { setFiltre(etat); setChoix(choisie.m.id); setMessage(texte); }} />
        ) : message && <div className="al ok" role="status">{message}</div>}
      </div>
    </Coquille>
  );
}

function Detail({ l: { c, m, etat }, message, suivre }: { l: Ligne; message: string; suivre: (etat: EtatDeCarte, message: string) => void }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const ref = useRef<HTMLDivElement>(null);
  const { photo, absente: photoAbsente } = usePhoto(m.id, d.enLigne);
  const [tirage, setTirage] = useState<{ signature?: string; sceau?: string; nom?: string; fonction?: string } | null>(null);
  const absence = useAbsence();
  const [confirme, setConfirme] = useState(false);
  const [erreur, setErreur] = useState("");
  const soldee = d.etat(m).adhesion.soldee;
  const validation = d.validations_cartes.find((v) => v.code === c.code);
  const pret = photo !== undefined && !tirage;

  // La carte est redessinée avec ou sans signature, puis imprimée quand ses images sont prêtes.
  useEffect(() => {
    if (!tirage) return;
    let actuel = true;
    const element = ref.current!.firstElementChild as HTMLElement;
    void Promise.allSettled([...element.querySelectorAll("img")].map((i) => i.decode?.())).then(() => {
      if (!actuel) return;
      const signee = !!tirage.signature;
      noterImpression(u, c, m.numero, signee, etat !== "avalider");
      imprimer(element, "size:85.6mm 54mm;margin:0");
      setTirage(null);
      suivre(etat === "avalider" ? etat : "imprimee", signee ? "Carte envoyée à l'impression avec signature et sceau. L'impression est enregistrée." : "Carte envoyée à l'impression sans signature ni sceau, à signer à la main. L'impression est enregistrée.");
    });
    return () => { actuel = false; };
    // Un tirage part une seule fois, même si les données changent pendant ce temps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tirage]);

  async function imprimerSignee() {
    setErreur("");
    const { signature, sceau, ...qui } = await lireImages(validation!);
    if (signature && sceau) setTirage({ signature, sceau, ...qui });
    else setErreur("Les images de la signature et du sceau ne sont pas enregistrées, ou pas sur cet appareil. Imprimez sans, ou réessayez avec internet.");
  }
  const sans = (texte: string, cls = "btn s") => <button type="button" className={cls} disabled={!pret} onClick={() => { setErreur(""); setTirage({}); }}>{texte}</button>;

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}><h2>{nomComplet(m)}</h2><span className={`tag ${ETATS[etat][1]}`}>{ETATS[etat][0]}</span></div>
      <span className="note">Recto et verso · 85,6 × 54 mm</span>
      <div ref={ref} className="carte-detail"><Carte membre={m} association={d.association} categorie={d.categorieDe(m)?.nom ?? ""} code={c.code} delivreeLe={c.delivreeLe} photo={photo ?? null} {...signataireDeLaCarte(validation)} {...tirage} /></div>
      {photoAbsente && <div className="al warn">La photo de ce membre n'est pas sur cet appareil. Connectez-vous à internet pour la voir, valider et imprimer.</div>}
      {validation?.le !== undefined && <p className="note">Validée {validation.nom ? `par ${validation.nom}, ` : ""}{signataire({ le: validation.le, absenceDirecteur: !!validation.absenceDirecteur })}.</p>}
      <NotesAssistance objet={`membres/${m.id}`} seulement={/^carte/} />
      {!soldee && <div className="al bad">L'adhésion n'est plus soldée. Cette carte ne peut être ni validée ni imprimée.</div>}
      {soldee && etat === "avalider" && (
        <>
          <div className="al warn">Vérifiez la photo, les noms, la catégorie et l'adresse avant de valider.</div>
          {peutValiderCarte(u) && absence.champ}
          <div className="row">
            {peutValiderCarte(u) && <button type="button" className="btn" disabled={!pret} onClick={() => absence.manque() || agir(u, peutValiderCarte, () => { validerCarte(u, c, m.numero, titreDe(auNom(u), d.association.signataires)); suivre("aimprimer", `Carte validée ${parQui(u)}.`); })}>Valider la carte</button>}
            <Lien a={`/fiche?membre=${m.id}`} className="btn s">Ouvrir la fiche</Lien>
          </div>
          {sans("Imprimer sans validation, à signer à la main", "chip")}
        </>
      )}
      {soldee && etat !== "avalider" && (peutImprimerSignee(u, validation) ? (
        <div className="row"><button type="button" className="btn" disabled={!pret} onClick={() => void imprimerSignee()}>Imprimer avec signature et sceau</button>{sans("Imprimer sans, à signer à la main")}</div>
      ) : (
        <>
          <div className="row">{sans("Imprimer sans signature, à signer à la main")}</div>
          <p className="note">{reserve(validation)}</p>
        </>
      ))}
      {soldee && <Lien a={`/impression?membre=${m.id}`}>Choisir le support : carte PVC, Epson ou feuille A4</Lien>}
      {soldee && !confirme && <button type="button" className={etat === "imprimee" ? "btn s" : "chip"} disabled={!pret} onClick={() => setConfirme(true)}>Déclarer perdue et remplacer</button>}
      {confirme && (
        <div className="al bad">
          <p>L'ancien code QR sera désactivé. Une nouvelle carte sera à valider.</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => { setConfirme(false); remplacerCarte(u, c, m, d.copieDe(m, photo ?? null)); suivre("avalider", "Ancien code QR désactivé. La carte de remplacement est à valider."); }}>Désactiver et remplacer</button>
            <button type="button" className="btn s" onClick={() => setConfirme(false)}>Garder la carte</button>
          </div>
        </div>
      )}
      {erreur && <div className="al bad" role="alert">{erreur}</div>}
      {message && <div className="al ok" role="status">{message}</div>}
    </div>
  );
}
