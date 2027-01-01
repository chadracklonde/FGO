/**
 * Un téléphone se reconnaît à ce que l'appareil déclare ou à son écran tactile sans souris, pas à la largeur de la fenêtre :
 * une fenêtre étroite sur un ordinateur reste un ordinateur.
 */
export function surTelephone(): boolean {
  const n = navigator as Navigator & { userAgentData?: { mobile: boolean } };
  return n.userAgentData?.mobile === true || (n.maxTouchPoints > 0 && !!window.matchMedia?.("(hover: none) and (pointer: coarse)").matches);
}
