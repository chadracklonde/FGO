import { expect, test } from "vitest";
import { cadrageClair, octetsDeDonnees } from "../../src/domaine/image";

test("recadre sur la zone claire de la photo (la souche)", () => {
  const l = 20, h = 10;
  const gris = new Uint8Array(l * h).fill(40);
  for (let y = 2; y < 8; y++) for (let x = 5; x < 17; x++) gris[y * l + x] = 220;
  expect(cadrageClair(gris, l, h)).toEqual({ x: 5, y: 2, l: 12, h: 6 });
});

test("garde toute la photo si la souche ne se distingue pas", () => {
  expect(cadrageClair(new Uint8Array(200).fill(200), 20, 10)).toEqual({ x: 0, y: 0, l: 20, h: 10 });
  const petit = new Uint8Array(200).fill(40);
  petit[55] = 255;
  expect(cadrageClair(petit, 20, 10)).toEqual({ x: 0, y: 0, l: 20, h: 10 });
});

test("compte les octets d'une image en base64", () => {
  expect(octetsDeDonnees("data:image/webp;base64,AAAA")).toBe(3);
  expect(octetsDeDonnees("data:image/webp;base64,AAA=")).toBe(2);
});
