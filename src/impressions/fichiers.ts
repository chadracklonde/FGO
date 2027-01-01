import { telecharger } from "../composants/partage";
import { inscrireResolution } from "../domaine/png";
import styles from "./carte.css?inline";

/** Les cartes sont dessinées à 10 pixels par millimètre. Doublé, cela donne 508 points par pouce et la taille exacte de 85,6 × 54 mm. */
const ECHELLE = 2;

/** Pour le logiciel d'Epson : le plateau et le logiciel changent selon le modèle, donc aucune mise en page. */
export const CONSIGNE_EPSON = "Deux images PNG, recto et verso, au format exact de la carte (85,6 × 54 mm). Placez-les dans Epson Photo+, ou dans le logiciel de votre imprimante Epson, en taille réelle, avec son plateau pour cartes PVC. Il faut des cartes PVC imprimables au jet d'encre. Faites un essai sur une carte avant une série.";
export const APRES_EPSON = "Si un seul fichier arrive, autorisez les téléchargements multiples dans le navigateur, puis recommencez.";

async function enDonnees(url: string): Promise<string> {
  if (url.startsWith("data:")) return url;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Fichier absent : ${url}`);
  const b = await r.blob();
  return new Promise((resolve, reject) => {
    const l = new FileReader();
    l.onload = () => resolve(l.result as string);
    l.onerror = () => reject(l.error);
    l.readAsDataURL(b);
  });
}

/** Une image SVG ne charge rien d'extérieur : les polices de la carte y sont copiées. */
async function polices(): Promise<string> {
  const regles = [...document.styleSheets].flatMap((f) => [...f.cssRules].filter((r) => r instanceof CSSFontFaceRule && r.cssText.includes("Archivo")).map((r) => [r.cssText, f.href ?? location.href] as const));
  return (await Promise.all(regles.map(async ([texte, base]) => {
    const url = /url\("?([^")]+)"?\)/.exec(texte)![1]!;
    return texte.replace(url, await enDonnees(new URL(url, base).href));
  }))).join("\n");
}

async function enPng(face: HTMLElement, service: boolean, css: string): Promise<Blob> {
  const [l, h] = service ? [540, 856] : [856, 540];
  const cadre = document.createElement("div");
  cadre.className = `carte-faces ${service ? "service" : ""}`;
  cadre.style.cssText = "zoom:1;display:block;font-size:16px;line-height:1.4";
  const style = document.createElement("style");
  // Coins droits et aucun contour : le fond va jusqu'au bord, la carte PVC donne l'arrondi.
  style.textContent = `${css}\n${styles}\n*{box-sizing:border-box}.carte-faces .face{border-radius:0;box-shadow:none}`;
  const copie = face.cloneNode(true) as HTMLElement;
  const images = [...face.querySelectorAll("img")];
  await Promise.all([...copie.querySelectorAll("img")].map(async (i, n) => { i.src = await enDonnees(images[n]!.src); }));
  cadre.append(style, copie);
  const contenu = new XMLSerializer().serializeToString(cadre);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${l * ECHELLE}" height="${h * ECHELLE}" viewBox="0 0 ${l} ${h}"><foreignObject width="${l}" height="${h}">${contenu}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const toile = document.createElement("canvas");
  [toile.width, toile.height] = [l * ECHELLE, h * ECHELLE];
  const x = toile.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, toile.width, toile.height);
  x.drawImage(image, 0, 0);
  const png = await new Promise<Blob | null>((fini) => toile.toBlob(fini, "image/png"));
  if (!png) throw new Error("Image non produite");
  return new Blob(inscrireResolution(new Uint8Array(await png.arrayBuffer()), ECHELLE * 10_000), { type: "image/png" });
}

/** Dessine le recto et le verso de la carte affichée. Rend de quoi les télécharger, une fois l'impression notée. */
export async function preparerFichiers(carte: HTMLElement, nom: string): Promise<() => void> {
  await document.fonts.ready;
  const css = await polices();
  const faces = [...carte.querySelectorAll<HTMLElement>(".face")];
  const images = await Promise.all(faces.map((f) => enPng(f, carte.classList.contains("service"), css)));
  const base = nom.replace(/[^\w-]+/g, "-");
  return () => images.forEach((b, i) => setTimeout(() => telecharger(`${base}-${i ? "verso" : "recto"}.png`, b, "image/png"), i * 400));
}
