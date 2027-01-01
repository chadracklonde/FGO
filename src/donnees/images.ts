import { cadrageClair, octetsDeDonnees } from "../domaine/image";

const IMAGE_PHOTO = { largeur: 400, gris: false, opaque: true, maxOctets: 50_000 };
const IMAGE_SOUCHE = { largeur: 1000, gris: true, opaque: true, maxOctets: 50_000 };

function toile(l: number, h: number) {
  const c = document.createElement("canvas");
  c.width = l;
  c.height = h;
  return { c, x: c.getContext("2d", { willReadFrequently: true })! };
}

/**
 * Safari ne sait pas écrire le WebP et rend du PNG, bien plus lourd : une photo passe alors en JPEG.
 * Un logo ou une signature reste en PNG, pour garder son fond transparent.
 */
export function encoder(c: HTMLCanvasElement, qualite: number, opaque = false): string {
  const url = c.toDataURL("image/webp", qualite);
  return opaque && !url.startsWith("data:image/webp") ? c.toDataURL("image/jpeg", qualite) : url;
}

/** Réduit une image sur l'appareil. En gris (souche), la recadre aussi sur la feuille. */
export async function reduireImage(fichier: Blob, o: { largeur: number; gris: boolean; opaque?: boolean; maxOctets: number }): Promise<string> {
  const source = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  let cadre = { x: 0, y: 0, l: source.width, h: source.height };
  if (o.gris) {
    const k = Math.min(1, 300 / source.width);
    const l = Math.max(1, Math.round(source.width * k));
    const h = Math.max(1, Math.round(source.height * k));
    const { x } = toile(l, h);
    x.drawImage(source, 0, 0, l, h);
    const p = x.getImageData(0, 0, l, h).data;
    const gris = new Uint8Array(l * h);
    for (let i = 0; i < gris.length; i++) gris[i] = (p[i * 4]! * 299 + p[i * 4 + 1]! * 587 + p[i * 4 + 2]! * 114) / 1000;
    const c = cadrageClair(gris, l, h);
    cadre = { x: c.x / k, y: c.y / k, l: Math.min(c.l / k, source.width), h: Math.min(c.h / k, source.height) };
  }
  for (let largeur = Math.min(o.largeur, Math.round(cadre.l)); largeur >= 100; largeur = Math.round(largeur * 0.85)) {
    const hauteur = Math.max(1, Math.round((cadre.h * largeur) / cadre.l));
    const { c, x } = toile(largeur, hauteur);
    if (o.gris) x.filter = "grayscale(1)";
    if (o.opaque) {
      // Le JPEG rend noir ce qui est transparent.
      x.fillStyle = "#fff";
      x.fillRect(0, 0, largeur, hauteur);
    }
    x.drawImage(source, cadre.x, cadre.y, cadre.l, cadre.h, 0, 0, largeur, hauteur);
    for (const qualite of [0.8, 0.65, 0.5, 0.35]) {
      const url = encoder(c, qualite, o.opaque);
      if (octetsDeDonnees(url) <= o.maxOctets) return url;
    }
  }
  throw new Error("Image impossible à réduire");
}

export const reduirePhoto = (f: Blob) => reduireImage(f, IMAGE_PHOTO);
export const reduireSouche = (f: Blob) => reduireImage(f, IMAGE_SOUCHE);
