import "@fontsource-variable/archivo/standard.css";
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { CodeQr, lienCarte } from "../composants/CodeQr";
import { Logo } from "../composants/Logo";
import { titreDuSignataire, type Association } from "../domaine/association";
import type { Membre } from "../domaine/membre";
import { formatDate } from "../domaine/mois";
import "./carte.css";

// Échelle du dessin : 10 pixels pour 1 mm. Aucun texte sous 20 pixels (5,5 points) à la taille normale.

/** Réduit le texte jusqu'à ce qu'il tienne dans sa zone. */
export function Ajuste({ className, style, children }: { className?: string; style: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = ref.current!;
    const ajuster = () => {
      e.style.fontSize = "";
      if (style.fontSize) e.style.fontSize = `${style.fontSize}px`;
      for (let t = parseFloat(getComputedStyle(e).fontSize); t > 12 && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1); t--) e.style.fontSize = `${t}px`;
    };
    ajuster();
    void document.fonts?.ready.then(ajuster);
  });
  return <div ref={ref} className={className} style={style}>{children}</div>;
}

function Anneaux({ cx, cy, r0, n, pas, couleur, opacite }: { cx: number; cy: number; r0: number; n: number; pas: number; couleur: string; opacite: number }) {
  const a = (28 / 180) * Math.PI;
  return (
    <svg className="fond" width="856" height="540" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const r = r0 + i * pas;
        const [dx, dy] = [r * Math.sin(a), r * Math.cos(a)];
        return <path key={i} d={`M${cx + dx} ${cy - dy} A${r} ${r} 0 1 1 ${cx - dx} ${cy - dy}`} fill="none" stroke={couleur} strokeWidth="1.2" opacity={opacite} />;
      })}
    </svg>
  );
}

export const Silhouette = () => (
  <svg width="196" height="250" viewBox="0 0 100 128" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sans photo">
    <rect width="100" height="128" fill="#dfe8ea" />
    <circle cx="50" cy="48" r="23" fill="#8ea6ae" />
    <path d="M7 128c1-26 17-42 43-42s42 16 43 42z" fill="#8ea6ae" />
  </svg>
);

interface Porteur {
  membre: Membre;
  association: Association;
  categorie: string;
  photo: string | null;
}

interface CarteDelivree extends Porteur {
  apercu?: false;
  code: string;
  delivreeLe: string;
  /** Images appliquées seulement après la validation de la carte. */
  signature?: string | null;
  sceau?: string | null;
  /** Nom et titre de la personne qui a validé la carte. */
  nom?: string;
  fonction?: string;
}

/** Un aperçu n'a ni code QR, ni signature, ni sceau, et disparaît à l'impression. */
export type DonneesCarte = CarteDelivree | (Porteur & { apercu: true });

const Filigrane = () => <div className="filigrane"><span>APERÇU, non valable</span></div>;

export function Carte(carte: DonneesCarte) {
  const { membre: m, association: a, categorie, photo } = carte;
  const delivree = carte.apercu ? null : carte;
  return (
    <div className={`carte-faces ${delivree ? "" : "apercu-carte"}`}>
      <div className="face recto" aria-label="Recto de la carte">
        <Anneaux cx={735} cy={252} r0={128} n={13} pas={17} couleur="#083a4c" opacite={0.085} />
        <div style={{ left: 0, top: 0, width: 856, height: 12, background: "#083a4c" }} />
        <div style={{ left: 0, top: 12, width: 856, height: 4, background: "#1b7a2f" }} />
        <div style={{ left: 38, top: 34, width: 80, height: 94 }}><Logo source={a.logo} /></div>
        <Ajuste className="tx" style={{ left: 132, top: 41, width: 460, fontSize: 36, fontWeight: 800, fontStretch: "88%" }}>{a.nom}</Ajuste>
        <div className="tx" style={{ left: 132, top: 88, fontSize: 22, fontWeight: 500, color: "#33545f" }}>{a.sousTitre}</div>
        <div className="tx lab" style={{ right: 40, top: 42, fontWeight: 400 }}>Carte de membre</div>
        <div className="tx" style={{ right: 40, top: 70, fontSize: 34, fontWeight: 750, fontStretch: "85%", color: "#1b7a2f" }}>N° {m.numero}</div>

        <div style={{ left: 40, top: 148, width: 196, height: 250, borderRadius: 14, overflow: "hidden" }}>
          {photo ? <img src={photo} alt="" style={{ width: 196, height: 250, objectFit: "cover" }} /> : <Silhouette />}
        </div>
        <Ajuste className="tx" style={{ left: 264, top: 146, width: 346, height: 48, fontSize: 40, fontWeight: 850, fontStretch: "96%" }}>{m.nom.toUpperCase()}</Ajuste>
        <Ajuste className="tx" style={{ left: 264, top: 191, width: 346, height: 37, fontSize: 30, fontWeight: 500 }}>{[m.postnom, m.prenom].filter(Boolean).join(" ")}</Ajuste>
        {m.type === "personne" && (
          <>
            <div className="tx lab" style={{ left: 264, top: 244 }}>Né(e) à</div>
            <Ajuste className="tx val" style={{ left: 366, top: 241, width: 246, height: 28 }}>{m.lieuNaissance}</Ajuste>
            <div className="tx lab" style={{ left: 264, top: 278 }}>Le</div>
            <div className="tx val" style={{ left: 366, top: 275 }}>{m.dateNaissance && formatDate(m.dateNaissance)}</div>
          </>
        )}
        {/* Une fonction longue passe à la ligne et repousse l'adresse : rien ne glisse sous le code QR. */}
        <div className="pile" style={{ left: 264, top: 309, width: 348 }}>
          {([["Fonction", m.qualite || categorie], ["Adresse", m.adresse]] as const).map(([titre, valeur]) => (
            <div key={titre}>
              <span className="lab">{titre}</span>
              <Ajuste className="val" style={{ width: 246, maxHeight: 50, fontSize: 21, lineHeight: 1.18 }}>{valeur}</Ajuste>
            </div>
          ))}
        </div>

        {delivree && (
          <>
            <div className="qr"><CodeQr texte={lienCarte(delivree.code)} taille={184} titre="Code QR de la carte" /></div>
            <div className="tx lab" style={{ left: 622, top: 358, width: 200, textAlign: "center" }}>Scanner pour vérifier</div>
            <div className="tx lab" style={{ left: 40, top: 418 }}>Délivrée à {a.lieu}, le <b>{formatDate(delivree.delivreeLe)}</b></div>
          </>
        )}
        <Ajuste className="tx lab" style={{ left: 566, top: delivree?.nom ? 384 : 418, width: 250, fontSize: 20, textAlign: "center" }}>{titreDuSignataire(delivree?.fonction)}</Ajuste>
        <div style={{ left: 586, top: delivree?.nom ? 440 : 456, width: 210, borderBottom: "1.5px dashed #9bb0b7" }} />
        {delivree?.nom && <Ajuste className="tx lab" style={{ left: 536, top: 442, width: 310, fontSize: 20, fontWeight: 700, color: "#083a4c", textAlign: "center" }}>{delivree.nom}</Ajuste>}
        {delivree?.sceau && <img src={delivree.sceau} alt="" style={{ left: delivree.nom ? 484 : 520, top: 376, height: 90 }} />}
        {delivree?.signature && <img src={delivree.signature} alt="" style={{ left: 606, top: delivree.nom ? 402 : 420, width: 170, height: delivree.nom ? 40 : 46, objectFit: "contain" }} />}

        <div style={{ left: 0, top: 468, width: 856, height: 72, background: "#083a4c", color: "#fff" }}>
          <Ajuste className="tx" style={{ left: 40, top: 10, width: 780, fontSize: 21, fontWeight: 600 }}>{a.adresse}</Ajuste>
          <Ajuste className="tx" style={{ left: 40, top: 40, width: 780, fontSize: 20, color: "#d4e2e6" }}>{[a.telephone, a.email].filter(Boolean).join("\u2003\u2003")}</Ajuste>
        </div>
        {!delivree && <Filigrane />}
      </div>

      <div className="face verso" aria-label="Verso de la carte">
        <Anneaux cx={770} cy={118} r0={96} n={20} pas={19} couleur="#ffffff" opacite={0.11} />
        <div style={{ left: 696, top: 56, height: 172 }}><Logo variante="blanc" /></div>
        <div className="tx" style={{ left: 48, top: 48, fontSize: 28, fontWeight: 700, fontStretch: "90%" }}>{a.nom}</div>
        <div className="tx" style={{ left: 48, top: 86, fontSize: 20, color: "#bfd3d9" }}>{a.sousTitre}</div>
        <div className="tx" style={{ left: 46, top: 170, fontSize: 66, fontWeight: 850, fontStretch: "112%", letterSpacing: "-.005em" }}>Laissez-passer</div>
        <div style={{ left: 50, top: 254, width: 96, height: 7, background: "#6fc47a", borderRadius: 4 }} />
        <div style={{ left: 48, top: 286, width: 720, fontSize: 27, lineHeight: 1.4, fontWeight: 450 }}>
          Les autorités tant civiles que militaires sont priées d’apporter leur assistance au porteur de la présente en cas de nécessité.
        </div>
        <div style={{ left: 48, top: 416, width: 760, height: 1, background: "#ffffff40" }} />
        {(a.telephone || a.adresse) && (
          <Ajuste className="tx pied" style={{ left: 48, top: 434, width: 760 }}>
            Carte trouvée ? Merci {a.telephone ? `d’appeler le ${a.telephone}${a.adresse ? " ou " : ""}` : ""}{a.adresse ? "de la rapporter à :" : "."}
          </Ajuste>
        )}
        <Ajuste className="tx pied" style={{ left: 48, top: 462, width: 760 }}>{a.adresse}</Ajuste>
        <Ajuste className="tx pied" style={{ left: 48, top: 490, width: 760 }}>{a.email}</Ajuste>
        {!delivree && <Filigrane />}
      </div>
    </div>
  );
}
