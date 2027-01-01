import { useRef, useState } from "react";
import { Coquille } from "../composants/Coquille";
import { usePhoto } from "../composants/photo";
import { useMagasin } from "../donnees/magasin";
import { FicheAdhesion } from "../impressions/FicheAdhesion";
import { imprimer } from "../impressions/imprimer";

export function FicheImprimee({ membreId }: { membreId: string | null }) {
  const d = useMagasin();
  const m = d.membres.find((x) => x.id === membreId);
  const [vierge, setVierge] = useState(!membreId);
  const { photo, absente } = usePhoto(m?.id, d.enLigne);
  const ref = useRef<HTMLDivElement>(null);
  const attente = !vierge && !!m && photo === undefined && !absente;

  return (
    <Coquille titre="Fiche d'adhésion" chemin="/fiche-adhesion">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="row" style={{ gap: 8 }}>
            {membreId && <button type="button" className={`chip ${vierge ? "" : "on"}`} aria-pressed={!vierge} onClick={() => setVierge(false)}>Fiche remplie</button>}
            <button type="button" className={`chip ${vierge ? "on" : ""}`} aria-pressed={vierge} onClick={() => setVierge(true)}>Fiche vierge</button>
          </div>
          <button type="button" className="btn" disabled={attente || (!vierge && !m)} onClick={() => imprimer(ref.current!.firstElementChild as HTMLElement, "size:A4;margin:0")}>Imprimer (A4)</button>
        </div>
        {absente && !vierge && <div className="al warn">La photo de ce membre n'est pas sur cet appareil. La fiche s'imprime sans elle.</div>}
      </div>
      {vierge || m ? (
        <div ref={ref} className="apercu-a4"><FicheAdhesion association={d.association} {...(!vierge && m && { membre: m, categorie: d.categorieDe(m)?.nom, photo })} /></div>
      ) : (
        <div className="card">{d.charge ? "Membre introuvable sur cet appareil." : "Chargement de la fiche…"}</div>
      )}
      <p className="note">La fiche se signe à la main. La fiche signée est conservée.</p>
    </Coquille>
  );
}
