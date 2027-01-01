import { expect, test, vi } from "vitest";
import { encoder } from "../../src/donnees/images";

const toile = (formats: string[]) => ({ toDataURL: vi.fn((type: string) => `data:${formats.includes(type) ? type : "image/png"};base64,AAAA`) }) as unknown as HTMLCanvasElement;

test("la photo est en WebP quand le navigateur sait l'écrire", () => {
  expect(encoder(toile(["image/webp", "image/jpeg"]), 0.8, true)).toContain("image/webp");
});

test("sans WebP (Safari), une photo passe en JPEG : le PNG la réduirait à une vignette", () => {
  const c = toile(["image/jpeg"]);
  expect(encoder(c, 0.65, true)).toContain("image/jpeg");
  expect(c.toDataURL).toHaveBeenLastCalledWith("image/jpeg", 0.65);
});

test("une signature ou un logo garde son fond transparent", () => {
  expect(encoder(toile(["image/jpeg"]), 0.8, false)).toContain("image/png");
});
