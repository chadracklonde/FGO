import { afterEach, expect, test, vi } from "vitest";
import { surTelephone } from "../../src/domaine/telephone";

const ecran = (tactile: boolean, points: number, mobile?: boolean) => {
  vi.stubGlobal("matchMedia", () => ({ matches: tactile }));
  Object.defineProperty(navigator, "maxTouchPoints", { value: points, configurable: true });
  Object.defineProperty(navigator, "userAgentData", { value: mobile === undefined ? undefined : { mobile }, configurable: true });
};
afterEach(() => vi.unstubAllGlobals());

test("un téléphone se reconnaît à ses capacités", () => {
  ecran(false, 5, true); // Android qui annonce une souris
  expect(surTelephone()).toBe(true);
  ecran(true, 5); // iPhone : aucune déclaration
  expect(surTelephone()).toBe(true);
});

test("un ordinateur reste un ordinateur, avec ou sans écran tactile", () => {
  ecran(false, 0, false);
  expect(surTelephone()).toBe(false);
  ecran(false, 10, false);
  expect(surTelephone()).toBe(false);
  ecran(false, 0);
  expect(surTelephone()).toBe(false);
});
