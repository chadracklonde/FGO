import { useRef, useState } from "react";
import { Coquille } from "../composants/Coquille";
import { usePhoto } from "../composants/photo";
import { aller, Lien } from "../composants/Route";
import { etatDeCarte, signataireDeLaCarte } from "../domaine/carte";
import { nomComplet } from "../domaine/membre";
import { aujourdhui, formatDate } from "../domaine/mois";
import { peutImprimerSignee, peutVoirCartes } from "../domaine/roles";
import { SUPPORTS, type ChoixSupport } from "../domaine/service";
import { lireImages, noterImpression } from "../donnees/cartes";
import { useMagasin } from "../donnees/magasin";
import { Carte } from "../impressions/Carte";
import { APRES_EPSON, CONSIGNE_EPSON, preparerFichiers } from "../impressions/fichiers";
import { reserve } from "./Cartes";
import { APRES_RECTO, directPossible, ReglagePlateau, usePlateau } from "./ImpressionDirecte";
import { imprimer } from "../impressions/imprimer";

const ETATS = { avalider: "à valider", aimprimer: "validée", imprimee: "imprimée" };

export function Impression({ membreId }: { membreId: string | null }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const ref = useRef<HTMLDivElement>(null);
  const [support, setSupport] = useState<ChoixSupport>("pvc");
  const [occupe, setOccupe] = useState(false);
  const [a4, epson, direct] = [support === "a4", support === "epson", support === "direct"];
  const plateau = usePlateau();
  // Le verso qui suit son recto est la même impression : il n'est pas noté deux fois.
  const [rectoDe, setRectoDe] = useState<string | null>(null);
  const [images, setImages] = useState<{ signature: string; sceau: string; nom?: string; fonction?: string } | null>(null);
  const [message, setMessage] = useState<{ cls: string; texte: string } | null>(null);

  const cartes = d.membres
    .filter((m) => m.statut === "actif" && d.etat(m).adhesion.soldee)
    .flatMap((m) => { const c = d.carteActive(m); return c ? [{ m, c, etat: etatDeCarte(c.code, d) }] : []; })
    .sort((x, y) => nomComplet(x.m).localeCompare(nomComplet(y.m), "fr"));
  const choisie = membreId ? cartes.find((x) => x.m.id === membreId) : cartes[0];
  const { photo, absente } = usePhoto(choisie?.m.id, d.enLigne);

  if (!peutVoirCartes(u)) return <Coquille titre="Impression d'une carte" chemin="/cartes"><div className="card">Votre rôle ne permet pas d'imprimer les cartes.</div></Coquille>;

  const validee = !!choisie && choisie.etat !== "avalider";
  const validation = d.validations_cartes.find((v) => v.code === choisie?.c.code);
  const tirages = choisie ? [...(d.impressions_cartes.find((i) => i.code === choisie.c.code)?.tirages ?? [])].reverse() : [];

  async function apposer(oui: boolean) {
    setMessage(null);
    if (!oui) return setImages(null);
    const { signature, sceau, ...qui } = await lireImages(validation!);
    if (signature && sceau) setImages({ signature, sceau, ...qui });
    else setMessage({ cls: "bad", texte: "Les images de la signature et du sceau ne sont pas enregistrées, ou pas sur cet appareil." });
  }

  async function lancer(face: "recto" | "verso" = "recto") {
    const element = ref.current!.firstElementChild as HTMLElement;
    await Promise.allSettled([...element.querySelectorAll("img")].map((i) => i.decode?.()));
    let enregistrer: (() => void) | null = null;
    if (epson) {
      setOccupe(true);
      try {
        enregistrer = await preparerFichiers(element, `carte-${choisie!.m.numero}`);
      } catch {
        return setMessage({ cls: "bad", texte: "Les fichiers n'ont pas pu être préparés. Rien n'est enregistré. Réessayez avec internet." });
      } finally {
        setOccupe(false);
      }
    }
    const suite = direct && face === "verso" && rectoDe === choisie!.c.code;
    if (!suite) noterImpression(u, choisie!.c, choisie!.m.numero, !!images, validee);
    setRectoDe(direct && face === "recto" ? choisie!.c.code : null);
    if (enregistrer) enregistrer();
    else if (direct) plateau.imprimerFace(element, face);
    else imprimer(element, a4 ? "size:A4;margin:0" : "size:85.6mm 54mm;margin:0");
    if (direct) return setMessage({ cls: "ok", texte: face === "recto" ? `Recto envoyé à l'impression. ${APRES_RECTO}` : "Verso envoyé à l'impression. Laissez sécher 24 heures avant d'empiler les cartes." });
    setMessage({ cls: "ok", texte: `${epson ? "Recto et verso téléchargés" : "Carte envoyée à l'impression"} ${images ? "avec signature et sceau" : "sans signature ni sceau"}.${validee ? "" : " L'impression est notée dans le journal."}${epson ? ` ${APRES_EPSON}` : ""}` });
  }

  const faces = choisie && <Carte membre={choisie.m} association={d.association} categorie={d.categorieDe(choisie.m)?.nom ?? ""} code={choisie.c.code} delivreeLe={choisie.c.delivreeLe} photo={photo ?? null} {...signataireDeLaCarte(validation)} {...images} />;
  return (
    <Coquille titre="Impression d'une carte" chemin="/cartes">
      <div className="grille">
        <div className="card">
          <label className="f">Carte
            <select value={choisie?.m.id ?? ""} onChange={(e) => aller(`/impression?membre=${e.target.value}`)}>
              {!choisie && <option value="">Choisir</option>}
              {cartes.map((x) => <option key={x.c.code} value={x.m.id}>{nomComplet(x.m)} · {ETATS[x.etat]}</option>)}
            </select>
          </label>
          {!choisie && <p>{!d.charge ? "Chargement des cartes…" : cartes.length ? "Ce membre n'a pas de carte à imprimer." : "Aucune carte n'est prête."}</p>}
          {choisie && (
            <>
              <span className="etiquette">Support</span>
              <div className="row" style={{ gap: 8 }}>
                {(["pvc", "epson", "direct", "a4"] as const).map((k) => <button key={k} type="button" className={`chip ${support === k ? "on" : ""}`} aria-pressed={support === k} disabled={occupe} onClick={() => { setSupport(k); setMessage(null); }}>{SUPPORTS[k]}</button>)}
              </div>
              {epson && <p className="note">{CONSIGNE_EPSON}</p>}
              {direct && <ReglagePlateau p={plateau} />}
              {peutImprimerSignee(u, validation) && validee && <label className="ck"><input type="checkbox" checked={!!images} onChange={(e) => void apposer(e.target.checked)} />Apposer la signature et le sceau</label>}
              {!validee && <div className="al warn">Carte non validée : elle s'imprime sans signature ni sceau, pour être signée à la main.</div>}
              {validee && !peutImprimerSignee(u, validation) && <p className="note">{reserve(validation)}</p>}
              {absente && <div className="al warn">La photo de ce membre n'est pas sur cet appareil. Connectez-vous à internet pour imprimer.</div>}
              {direct && <div className="row">{(["recto", "verso"] as const).map((face, i) => <button key={face} type="button" className={`btn ${i ? "s" : ""}`} disabled={photo === undefined || !directPossible()} onClick={() => void lancer(face)}>{i + 1}. Imprimer le {face}</button>)}</div>}
              {!direct && <button type="button" className="btn" disabled={photo === undefined || occupe} onClick={() => void lancer()}>{occupe ? "Préparation des fichiers…" : epson ? "Télécharger le recto et le verso" : "Imprimer"}</button>}
            </>
          )}
          {message && <div className={`al ${message.cls}`} role={message.cls === "bad" ? "alert" : "status"}>{message.texte}</div>}
          <Lien a={`/cartes${choisie ? `?membre=${choisie.m.id}` : ""}`}>Retour aux cartes</Lien>
        </div>
        {choisie && (
          <div className="col">
            <div className="card">
              <h2>{a4 ? "Feuille A4" : "Aperçu à l'impression"}</h2>
              <div ref={ref} className={a4 ? "apercu-a4" : "carte-detail"}>
                {a4 ? <div className="a4 feuille">{faces}<p>Imprimer à 100 %, découper sur les pointillés, coller recto et verso.</p></div> : faces}
              </div>
            </div>
            <div className="card">
              <h2>Impressions enregistrées</h2>
              {tirages.length ? <div>{tirages.map((t) => <div className="dl" key={t.le}><span className="num">{formatDate(aujourdhui(new Date(t.le)))}</span><span>{t.signee ? "avec signature et sceau" : "sans signature"}</span></div>)}</div> : <p className="note">Aucune impression enregistrée pour cette carte{validee ? "" : " depuis sa validation"}.</p>}
            </div>
          </div>
        )}
      </div>
    </Coquille>
  );
}
