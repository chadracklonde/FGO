import { useRef, useState } from "react";
import { CARTE, deplacer, emplacements, lireDecalages, PAGE, poses, SANS_DECALAGE, type ChoixEmplacement, type Decalages, type Point } from "../domaine/plateau";
import { surTelephone } from "../domaine/telephone";
import { imprimer } from "../impressions/imprimer";
import { feuillePlateau } from "../impressions/plateau";

const CLE = "fgo:plateau-epson";
const A4 = "size:A4 portrait;margin:0";
const PAS = 0.5;
const CHOIX: [ChoixEmplacement, string][] = [["1", "Emplacement 1"], ["2", "Emplacement 2"], ["deux", "Les deux (deux exemplaires)"]];
const enMm = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("fr-FR")} mm`;

/** Place des cartes sur le plateau. Le réglage appartient à l'imprimante de ce poste : il reste sur l'appareil. */
export function usePlateau() {
  const [choix, setChoix] = useState<ChoixEmplacement>("1");
  const [decalages, setDecalages] = useState(() => lireDecalages(localStorage.getItem(CLE)));
  return {
    choix, setChoix, decalages,
    regler: (d: Decalages) => { setDecalages(d); localStorage.setItem(CLE, JSON.stringify(d)); },
    imprimerFace: (carte: HTMLElement, face: "recto" | "verso") => imprimer(feuillePlateau(carte, face, poses(choix, decalages)), A4),
  };
}
export type Plateau = ReturnType<typeof usePlateau>;

export const directPossible = () => !surTelephone();
export const APRES_RECTO = "Laissez sécher, retournez la carte comme une page de livre dans le même emplacement, puis imprimez le verso.";

/** Contours seuls. Le cadre intérieur est à 5 mm des bords : ce qu'on mesure de chaque côté donne l'écart à corriger. */
function Contours({ p }: { p: Plateau }) {
  return (
    <svg viewBox={`0 0 ${PAGE.l} ${PAGE.h}`} role="img" aria-label="Place des cartes sur la feuille A4">
      {poses(p.choix, p.decalages).map(({ e, x, y }) => (
        <g key={e} fill="none" stroke="#000" strokeWidth=".3">
          <rect x={x} y={y} width={CARTE.l} height={CARTE.h} />
          <rect x={x + 5} y={y + 5} width={CARTE.l - 10} height={CARTE.h - 10} strokeDasharray="2 1" />
          <path d={`M${x + CARTE.l / 2 - 5} ${y + CARTE.h / 2}h10M${x + CARTE.l / 2} ${y + CARTE.h / 2 - 5}v10`} />
          <text x={x + CARTE.l / 2} y={y + 25} fontSize="12" textAnchor="middle" fill="#000" stroke="none">{e}</text>
        </g>
      ))}
    </svg>
  );
}

export function ReglagePlateau({ p }: { p: Plateau }) {
  const contours = useRef<HTMLDivElement>(null);
  if (!directPossible()) return <div className="al warn">L'impression directe se fait depuis un ordinateur relié à l'imprimante.</div>;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="al warn">À régler avec votre imprimante : la position de départ n'est pas une cote officielle d'Epson. Faites l'essai d'alignement avant d'utiliser une carte.</div>
      <div>
        <b>Dans la fenêtre d'impression</b>
        <ol className="note" style={{ margin: "4px 0 0", paddingLeft: 20 }}>
          <li>Papier A4, portrait, marges « Aucune », échelle 100 %.</li>
          <li>Ouvrez « Imprimer avec la boîte de dialogue système », puis les préférences de l'Epson.</li>
          <li>Source « plateau disque/carte d'identité », type « carte PVC ».</li>
          <li>Insérez le plateau seulement quand l'imprimante le demande.</li>
          <li>Recto d'abord. {APRES_RECTO}</li>
        </ol>
      </div>
      <span className="etiquette">Emplacement de la carte sur le plateau</span>
      <div className="row" style={{ gap: 8 }}>{CHOIX.map(([k, nom]) => <button key={k} type="button" className={`chip ${p.choix === k ? "on" : ""}`} aria-pressed={p.choix === k} onClick={() => p.setChoix(k)}>{nom}</button>)}</div>
      <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
        <div ref={contours}><div className="schema-plateau"><Contours p={p} /></div></div>
        <div className="col" style={{ gap: 8, flex: "1 1 230px" }}>
          {emplacements(p.choix).map((e) => (["x", "y"] as const).map((axe) => <Decalage key={e + axe} p={p} e={e} axe={axe} />))}
          <button type="button" className="chip" style={{ alignSelf: "flex-start" }} onClick={() => p.regler(SANS_DECALAGE)}>Remettre à zéro</button>
        </div>
      </div>
      <button type="button" className="btn s" onClick={() => imprimer(contours.current!.firstElementChild as HTMLElement, A4)}>Essai d'alignement</button>
      <p className="note">L'essai imprime seulement les contours. Sur une feuille A4 ordinaire, vérifiez la taille : 54 × 85,6 mm. Puis sur une carte d'essai dans le plateau, mesurez la place du cadre en pointillés : il doit être à 5 mm de chaque bord. Corrigez l'écart avec les boutons. Le réglage reste sur cet ordinateur.</p>
    </div>
  );
}

function Decalage({ p, e, axe }: { p: Plateau; e: "1" | "2"; axe: keyof Point }) {
  const nom = axe === "x" ? "horizontal" : "vertical";
  const [moins, plus] = axe === "x" ? ["vers la gauche", "vers la droite"] : ["vers le haut", "vers le bas"];
  const bouton = (pas: number, signe: string, sens: string) => <button type="button" className="chip" aria-label={`Emplacement ${e}, ${sens}`} title={sens} onClick={() => p.regler(deplacer(p.decalages, e, axe, pas))}>{signe}</button>;
  return (
    <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
      <span style={{ flex: 1 }}>{e}, {nom}</span>
      {bouton(-PAS, axe === "x" ? "←" : "↑", moins)}
      <output className="num" style={{ minWidth: 72, textAlign: "center" }} aria-label={`Emplacement ${e}, décalage ${nom}`}>{enMm(p.decalages[e][axe])}</output>
      {bouton(PAS, axe === "x" ? "→" : "↓", plus)}
    </div>
  );
}
