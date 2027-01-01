import type { ReactNode } from "react";
import { Logo } from "../composants/Logo";
import type { Association } from "../domaine/association";

/** Page A4 à l'en-tête de la fondation. `provisoire` : mention en travers de la page. */
export function PageA4({ association: a, titre, sousTitre, provisoire, children, pied }: { association: Association; titre: string; sousTitre: string; provisoire?: string; children: ReactNode; pied: ReactNode }) {
  return (
    <div className="a4 document">
      {provisoire && <div className="provisoire" aria-hidden="true">{provisoire}</div>}
      <header>
        <Logo variante="complet" source={a.logo} />
        <div><strong className="nom-fondation">{a.nom.toUpperCase()} asbl</strong><span>{a.adresse}</span></div>
      </header>
      <h1>{titre}</h1>
      <p className="sous-titre">{sousTitre}</p>
      <div className="corps">{children}</div>
      <div className="pied">{pied}</div>
    </div>
  );
}

export const LigneA4 = ({ nom, valeur, fort }: { nom: string; valeur: string; fort?: boolean }) => <div className={`ligne-a4 ${fort ? "fort" : ""}`}><span>{nom}</span><span className="num">{valeur}</span></div>;

export const Signatures = ({ titres }: { titres: string[] }) => <div className="signatures">{titres.map((t) => <div key={t}>{t}</div>)}</div>;
