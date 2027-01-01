import { useRef, useState } from "react";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { useMagasin } from "../donnees/magasin";
import { imprimer } from "../impressions/imprimer";
import { Ticket, type Papier } from "../impressions/Ticket";

const CLE = "fgo:papier";
const MARGE = 5;

export function TicketDeCaisse({ recuId }: { recuId: string | null }) {
  const d = useMagasin();
  const ref = useRef<HTMLDivElement>(null);
  const [papier, setPapier] = useState<Papier>(localStorage.getItem(CLE) === "80" ? 80 : 58);
  const v = d.versements.find((x) => x.recuId === recuId);
  const m = v && d.membres.find((x) => x.id === v.membreId);
  const refus = !v || !m ? (d.charge ? "Ce reçu n'est pas sur cet appareil." : "Chargement du reçu…")
    : d.annules.has(v.recuId) ? "Ce reçu est annulé. Il ne s'imprime plus."
    : d.carnets.some((c) => c.recuId === recuId) || v.recu === "manuel" ? "Ce versement a un reçu du carnet. Il n'a pas de ticket." : "";

  const choisir = (p: Papier) => { setPapier(p); localStorage.setItem(CLE, String(p)); };
  function lancer() {
    const ticket = ref.current!.firstElementChild as HTMLElement;
    // Une page à la hauteur du reçu : l'imprimante ne déroule pas de papier blanc.
    imprimer(ticket, `size:${papier}mm ${Math.ceil((ticket.offsetHeight * 25.4) / 96) + 2 * MARGE}mm;margin:${MARGE}mm ${papier === 58 ? 5 : 4}mm`);
  }

  return (
    <Coquille titre="Reçu à ticket" chemin="/encaisser">
      {refus ? <div className="card"><p>{refus}</p></div> : (
        <>
          <div className="card">
            <span className="etiquette">Papier</span>
            <div className="row" style={{ gap: 8 }}>{([58, 80] as const).map((p) => <button key={p} type="button" className={`chip ${papier === p ? "on" : ""}`} aria-pressed={papier === p} onClick={() => choisir(p)}>{p} mm</button>)}</div>
            <button type="button" className="btn" onClick={lancer}>Imprimer le ticket</button>
          </div>
          <div ref={ref} className="apercu-ticket"><Ticket recu={d.recuDe(m!, v!.recuId)!} association={d.association} papier={papier} /></div>
          <p className="note">Le reçu porte le nom de la personne qui encaisse, sans sceau. Il montre la situation au moment de son émission.</p>
        </>
      )}
      <div className="row"><Lien a="/versements" className="btn s">Voir les versements</Lien></div>
    </Coquille>
  );
}
