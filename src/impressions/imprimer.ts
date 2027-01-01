/** Imprime un seul élément de la page, sans le menu ni la mention de l'auteur. */
export function imprimer(element: HTMLElement, page: string): void {
  document.querySelectorAll(".impression").forEach((e) => e.remove());
  const copie = document.createElement("div");
  copie.className = "impression";
  const style = document.createElement("style");
  style.textContent = `@page{${page}}@media print{#racine{display:none}}`;
  copie.append(style, element.cloneNode(true));
  document.body.append(copie);
  addEventListener("afterprint", () => copie.remove(), { once: true });
  window.print();
}
