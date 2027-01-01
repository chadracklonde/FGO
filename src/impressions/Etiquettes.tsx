import type { CSSProperties } from "react";
import { CodeQr, lienBien } from "../composants/CodeQr";
import { Logo } from "../composants/Logo";
import { numeroDeBien, type Bien, type Taille } from "../domaine/inventaire";

// Les mesures sont en millimètres : --u vaut 1 mm sur le papier, et 1 mm à l'échelle dans un aperçu.

/** Code QR à gauche, texte à droite. Le code ouvre la fiche du bien pour une personne connectée. */
const Etiquette = ({ b, logo }: { b: Bien; logo: string }) => (
  <div className="etq">
    <CodeQr texte={lienBien(b.id)} taille={0} titre={`Code QR de ${numeroDeBien(b)}`} />
    <div className="texte">
      <div className="nom"><Logo source={logo} /><span>Fondation<br />Georges Okanda</span></div>
      <strong>{numeroDeBien(b)}</strong>
      <span className="designation">{b.designation}</span>
    </div>
  </div>
);

/** Une feuille A4 de 4 × 10 cases. `choisir` : rend les cases vides cliquables dans l'aperçu. */
export function FeuilleDEtiquettes({ cases, logo, premiere = 1, choisir }: { cases: (Bien | null)[]; logo: string; premiere?: number; choisir?: (n: number) => void }) {
  return (
    <div className="feuille-etiquettes">
      {cases.map((b, i) => (
        <div key={i} className={choisir && i + 1 < premiere ? "prise" : ""}>
          {b ? <Etiquette b={b} logo={logo} /> : choisir && <button type="button" aria-label={`Commencer à la case ${i + 1}`} onClick={() => choisir(i + 1)}>{i + 1}</button>}
        </div>
      ))}
    </div>
  );
}

/** Étiquette seule, pour une imprimante à rouleau. Le texte suit la taille choisie. */
export const EtiquetteSeule = ({ b, logo, taille: t }: { b: Bien; logo: string; taille: Taille }) => (
  <div className="etiquette-seule" style={{ "--l": t.largeur, "--h": t.hauteur, "--k": Math.min(t.largeur / 50, t.hauteur / 30) } as CSSProperties}><Etiquette b={b} logo={logo} /></div>
);
