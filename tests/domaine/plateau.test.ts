import { expect, test } from "vitest";
import { DEPART, deplacer, emplacements, lireDecalages, poses, SANS_DECALAGE } from "../../src/domaine/plateau";

test("les emplacements choisis, à leur position de départ", () => {
  expect(emplacements("2")).toEqual(["2"]);
  expect(poses("deux", SANS_DECALAGE)).toEqual([{ e: "1", ...DEPART["1"] }, { e: "2", ...DEPART["2"] }]);
});

test("un décalage ne touche que son emplacement et s'ajoute au dixième près", () => {
  let d = SANS_DECALAGE;
  for (let i = 0; i < 3; i++) d = deplacer(d, "1", "x", 0.5);
  d = deplacer(d, "1", "y", -0.5);
  expect(d).toEqual({ "1": { x: 1.5, y: -0.5 }, "2": { x: 0, y: 0 } });
  expect(poses("1", d)).toEqual([{ e: "1", x: DEPART["1"].x + 1.5, y: DEPART["1"].y - 0.5 }]);
});

test("la carte reste dans la feuille A4", () => {
  let d = SANS_DECALAGE;
  for (let i = 0; i < 100; i++) d = deplacer(d, "1", "x", -0.5);
  expect(poses("1", d)[0]!.x).toBe(0);
  for (let i = 0; i < 1000; i++) d = deplacer(d, "2", "y", 0.5);
  expect(poses("2", d)[0]!.y).toBeCloseTo(296 - 85.6);
});

test("un réglage illisible ou incomplet revient à zéro", () => {
  for (const t of [null, "", "{", "3", '{"1":{"x":"a"}}', '{"1":{"x":1,"y":2}}']) expect(lireDecalages(t)).toEqual(SANS_DECALAGE);
  const d = { "1": { x: 1.5, y: -0.5 }, "2": { x: 0, y: 2 } };
  expect(lireDecalages(JSON.stringify(d))).toEqual(d);
});
