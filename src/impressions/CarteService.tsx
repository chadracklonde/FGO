import "@fontsource-variable/archivo/standard.css";
import { numeroDAgent } from "../domaine/agents";
import { CodeQr, lienService } from "../composants/CodeQr";
import { Logo } from "../composants/Logo";
import type { Agent } from "../domaine/agents";
import { titreDuSignataire, type Association } from "../domaine/association";
import { formatDate } from "../domaine/mois";
import { Ajuste, Silhouette } from "./Carte";
import "./carte.css";

// Carte verticale de 54 × 85,6 mm, dessinée à 10 pixels pour 1 mm.

export interface DonneesService {
  agent: Pick<Agent, "lieuNaissance" | "dateNaissance" | "adresse">;
  association: Association;
  /** Contenu de la carte. Sans `code`, c'est un aperçu. */
  code?: string;
  numero: string;
  nom: string;
  photo: string | null;
  fonction: string;
  service: string;
  matricule: string;
  delivreeLe: string;
  expireLe: string;
  telephonePerte: string;
  /** Personne qui a validé. Une carte non validée garde la ligne, sans nom. */
  signataire?: { nom?: string; fonction?: string };
  signature?: string | null;
  sceau?: string | null;
}

export function CarteDeServiceImprimee(c: DonneesService) {
  const a = c.association;
  const [premier, ...suite] = a.nom.toUpperCase().split(" ");
  const lignes = [["Lieu de naissance", c.agent.lieuNaissance], ["Date de naissance", c.agent.dateNaissance ? formatDate(c.agent.dateNaissance) : ""], ["Service", c.service], ["Matricule", numeroDAgent(c.matricule)]];
  const telephone = c.telephonePerte || a.telephone;
  return (
    <div className="carte-faces service">
      <div className="face recto" aria-label="Recto de la carte de service">
        <div style={{ left: 0, top: 0, width: 540, height: 116, background: "#083a4c" }} />
        <div style={{ left: 0, top: 116, width: 540, height: 6, background: "#1b7a2f" }} />
        <div className="plaque"><Logo source={a.logo} /></div>
        <Ajuste className="tx" style={{ left: 136, top: 22, width: 384, fontSize: 30, fontWeight: 700, color: "#fff" }}>{premier}</Ajuste>
        <Ajuste className="tx" style={{ left: 136, top: 57, width: 384, fontSize: 30, fontWeight: 700, color: "#fff" }}>{suite.join(" ")}</Ajuste>
        <div className="tx" style={{ left: 30, top: 132, fontSize: 27, fontWeight: 700 }}>CARTE DE SERVICE</div>
        <Ajuste className="tx" style={{ left: 320, top: 136, width: 190, fontSize: 22, fontWeight: 700, textAlign: "right" }}>N° {c.numero}</Ajuste>
        <div className="photo-service">{c.photo ? <img src={c.photo} alt="" /> : <Silhouette />}</div>
        <Ajuste className="tx noir" style={{ left: 30, top: 420, width: 480, height: 40, fontSize: 32, fontWeight: 700, textAlign: "center" }}>{c.nom}</Ajuste>
        <Ajuste className="tx" style={{ left: 30, top: 462, width: 480, height: 32, fontSize: 25, fontWeight: 700, color: "#1b7a2f", textAlign: "center" }}>{c.fonction}</Ajuste>
        {lignes.map(([nom, v], i) => (
          <div key={nom} style={{ left: 30, top: 500 + i * 26, width: 480, height: 25 }}>
            <div className="tx lab" style={{ left: 0, top: 0 }}>{nom}</div>
            <Ajuste className="tx noir" style={{ left: 202, top: 0, width: 278, height: 25, fontSize: 20, fontWeight: 700 }}>{v}</Ajuste>
          </div>
        ))}
        <div className="tx lab" style={{ left: 30, top: 604 }}>Adresse</div>
        <Ajuste className="noir" style={{ left: 232, top: 604, width: 278, height: 44, fontSize: 20, lineHeight: 1.1, fontWeight: 700 }}>{c.agent.adresse}</Ajuste>
        {c.code && <div style={{ left: 26, top: 652, width: 196, height: 196, background: "#fff" }}><CodeQr texte={lienService(c.code)} taille={196} titre="Code QR de la carte de service" /></div>}
        <div className="tx lab" style={{ left: 250, top: 654 }}>Fait à {a.lieu}, le <b>{formatDate(c.delivreeLe)}</b></div>
        <div className="tx lab" style={{ left: 250, top: 680 }}>Valable jusqu'au <b>{formatDate(c.expireLe)}</b></div>
        <Ajuste className="tx lab" style={{ left: 250, top: 710, width: 266, fontSize: 20, textAlign: "center" }}>{titreDuSignataire(c.signataire?.fonction)}</Ajuste>
        {c.sceau && <img src={c.sceau} alt="" style={{ left: 240, top: 728, height: 92 }} />}
        {c.signature && <img src={c.signature} alt="" style={{ left: 310, top: 736, width: 190, height: 72, objectFit: "contain" }} />}
        <div style={{ left: 250, top: 812, width: 266, borderBottom: "2px solid #546a72" }} />
        {c.signataire?.nom && <Ajuste className="tx noir" style={{ left: 250, top: 820, width: 266, height: 25, fontSize: 20, fontWeight: 700, textAlign: "center" }}>{c.signataire.nom}</Ajuste>}
      </div>
      <div className="face verso" aria-label="Verso de la carte de service">
        <div className="grand-logo"><Logo variante="complet" source={a.logo} /></div>
        <div className="noir" style={{ left: 30, top: 384, width: 480, fontSize: 24, lineHeight: 1.4, textAlign: "center" }}>
          Les autorités civiles, militaires et de la Police Nationale Congolaise sont priées d’apporter leur assistance au porteur de la présente carte en cas de nécessité.
        </div>
        {telephone && (
          <>
            <div className="tx noir" style={{ left: 30, top: 556, width: 480, fontSize: 23, textAlign: "center" }}>Carte retrouvée : appeler le</div>
            <Ajuste className="tx noir" style={{ left: 30, top: 588, width: 480, height: 30, fontSize: 23, fontWeight: 700, textAlign: "center" }}>{telephone}</Ajuste>
          </>
        )}
        <div style={{ left: 0, top: 652, width: 540, height: 204, background: "#083a4c", borderTop: "6px solid #1b7a2f", color: "#fff", textAlign: "center", boxSizing: "border-box" }}>
          <Ajuste className="tx" style={{ left: 20, top: 22, width: 500, fontSize: 22, fontWeight: 700 }}>FGO asbl · Direction Exécutive</Ajuste>
          <Ajuste style={{ left: 30, top: 58, width: 480, height: 54, fontSize: 20, lineHeight: 1.3 }}>{a.adresse}</Ajuste>
          <Ajuste className="tx" style={{ left: 20, top: 120, width: 500, height: 25, fontSize: 20 }}>{a.telephone}</Ajuste>
          <Ajuste className="tx" style={{ left: 20, top: 150, width: 500, height: 25, fontSize: 20 }}>{a.email}</Ajuste>
        </div>
      </div>
    </div>
  );
}

/** Feuille A4 : recto et verso côte à côte, à plier sur le pointillé. */
export const PlancheService = (c: DonneesService) => (
  <div className="a4 planche">
    <div className="pose"><CarteDeServiceImprimee {...c} /></div>
    <svg viewBox="0 0 210 297" width="210mm" height="297mm" aria-hidden="true">
      <path d="M51 22v9M105 22v9M159 22v9M51 122.6v9M105 122.6v9M159 122.6v9M39 34h9M39 119.6h9M162 34h9M162 119.6h9" stroke="#000" strokeWidth=".3" fill="none" />
      <line x1="105" y1="34" x2="105" y2="119.6" stroke="#5d7d84" strokeWidth=".3" strokeDasharray="2 1.5" />
    </svg>
    <p>Découper aux repères, plier sur le pointillé, puis plastifier.<br />Imprimer à 100 % (taille réelle).</p>
  </div>
);
