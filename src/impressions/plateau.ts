import { CARTE, type Point } from "../domaine/plateau";

/**
 * Feuille A4 avec une face de la carte à chaque emplacement. Une carte couchée est tournée d'un quart de tour, dans un sens au recto et
 * dans l'autre au verso : une fois la carte retournée comme une page, le haut des deux faces est du même côté.
 */
export function feuillePlateau(carte: HTMLElement, face: "recto" | "verso", poses: Point[]): HTMLElement {
  const feuille = document.createElement("div");
  feuille.className = "a4 plateau";
  for (const p of poses) {
    const pose = document.createElement("div");
    pose.className = "pose";
    pose.style.cssText = `left:${p.x}mm;top:${p.y}mm;width:${CARTE.l}mm;height:${CARTE.h}mm`;
    const cadre = carte.cloneNode(false) as HTMLElement;
    const copie = carte.querySelector(`.face.${face}`)!.cloneNode(true) as HTMLElement;
    if (!carte.classList.contains("service")) copie.style.transform = face === "recto" ? "rotate(90deg) translateY(-540px)" : "rotate(-90deg) translateX(-856px)";
    cadre.append(copie);
    pose.append(cadre);
    feuille.append(pose);
  }
  return feuille;
}
