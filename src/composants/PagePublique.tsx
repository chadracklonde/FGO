import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { Mention } from "./Mention";

const SITE_DE_LA_FONDATION = "https://fgeorgesokanda.org";

/** Cadre de toute page ouverte par un code QR, sans compte. Le lien vers le site y figure quel que soit le résultat. */
export function PagePublique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="r">
      <main className="seul publique">
        <div className="entete-publique"><Logo /><div><strong>Fondation Georges Okanda</strong><h1>{titre}</h1></div></div>
        {children}
        <a className="btn s" href={SITE_DE_LA_FONDATION}>Aller à l'accueil du site de la fondation</a>
      </main>
      <Mention />
    </div>
  );
}
