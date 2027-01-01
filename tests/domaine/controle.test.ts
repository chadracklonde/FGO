import { expect, test } from "vitest";
import { etatDuControle, recettesParJour, type Controle } from "../../src/domaine/controle";

const marque = (objet: string, verifie: boolean, le = 1): Controle => ({ id: objet + le, cible: "ecritures", objet, verifie, observation: verifie ? "" : "Reçu illisible", par: "t", parNom: "T", le });
const cibles = ["a", "b"].map((objet) => ({ cible: "ecritures" as const, objet }));

test("un groupe se vérifie en entier, et une observation l'emporte", () => {
  expect(etatDuControle([], cibles).etat).toBe("a_verifier");
  expect(etatDuControle([marque("a", true)], cibles).etat).toBe("a_verifier");
  expect(etatDuControle([marque("a", true), marque("b", true)], cibles).etat).toBe("verifie");
  expect(etatDuControle([marque("a", true), marque("b", false)], cibles)).toMatchObject({ etat: "observation", marque: { objet: "b" } });
  expect(etatDuControle([marque("a", true), marque("b", false), marque("b", true, 2)], cibles).etat).toBe("verifie");
});

test("les reçus d'un jour et d'un compte vont ensemble, les autres recettes à part", () => {
  const e = (id: string, recuId?: string, compte = "caisse_usd") => ({ id, recuId, compte, date: "2026-12-10" });
  const g = recettesParJour([e("r1", "r1"), e("r1_cotisation", "r1"), e("r2", "r2"), e("r3", "r3", "caisse_cdf"), e("don")]);
  expect(g.map((x) => [x.liste.length, x.recus])).toEqual([[3, 2], [1, 1], [1, 0]]);
});
