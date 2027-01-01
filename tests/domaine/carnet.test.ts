import { expect, test } from "vitest";
import { carnetDejaUtilise, doublonsCarnet, etatRecu } from "../../src/domaine/carnet";

test("état d'un reçu", () => {
  expect(etatRecu({ recu: "electronique" }, false, false)).toBe("electronique");
  expect(etatRecu({ recu: "manuel" }, false, false)).toBe("souche_manquante");
  expect(etatRecu({ recu: "manuel" }, true, false)).toBe("a_verifier");
  expect(etatRecu({ recu: "manuel" }, true, true)).toBe("verifie");
});

test("signale un numéro de carnet saisi deux fois, pas les deux parts d'un même reçu", () => {
  const v = (recuId: string, numeroCarnet: string | null) => ({ recuId, numeroCarnet });
  expect(doublonsCarnet([v("a", "12"), v("b", "12"), v("c", "13"), v("d", null), v("e", null)])).toEqual(["12"]);
  expect(doublonsCarnet([v("a", "12"), v("a", "12")])).toEqual([]);
  expect(doublonsCarnet([v("a", "0012"), v("b", " 12 ")])).toEqual(["12"]);
});

test("reconnaît un numéro déjà utilisé pendant la saisie", () => {
  const liste = [{ recuId: "a", numeroCarnet: "0456" }];
  expect(carnetDejaUtilise(liste, "456")).toBe(true);
  expect(carnetDejaUtilise(liste, "457")).toBe(false);
  expect(carnetDejaUtilise(liste, "")).toBe(false);
  expect(carnetDejaUtilise(liste, "456", "a")).toBe(false);
});
