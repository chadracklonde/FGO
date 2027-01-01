import { expect, test } from "vitest";
import type { Compte } from "../../src/domaine/administration";
import { controlerGroupe, controlerMessage, controlerSujet, ecartsDAnnuaire, idDuo, nonLu, type Personne } from "../../src/domaine/messagerie";

test("une conversation à deux a le même identifiant des deux côtés", () => {
  expect(idDuo("zoe", "abel")).toBe("abel_zoe");
  expect(idDuo("abel", "zoe")).toBe("abel_zoe");
});

test("non lu : le dernier message vient d'une autre personne et suit ma lecture", () => {
  const c = { id: "c", dernierLe: 20, dernierPar: "b" };
  expect(nonLu(c, {}, "a")).toBe(true);
  expect(nonLu(c, { c: 10 }, "a")).toBe(true);
  expect(nonLu(c, { c: 20 }, "a")).toBe(false);
  expect(nonLu(c, {}, "b")).toBe(false);
});

test("un texte vide ou trop long est refusé", () => {
  expect(controlerMessage("Bonjour")).toEqual([]);
  expect(controlerMessage(" \n ")).toHaveLength(1);
  expect(controlerMessage("x".repeat(4000))).toEqual([]);
  expect(controlerMessage("x".repeat(4001))).toHaveLength(1);
  expect(controlerSujet(" ", "")).toHaveLength(2);
  expect(controlerGroupe("Bureau", ["a", "b"])).toEqual([]);
  expect(controlerGroupe("", ["a"])).toHaveLength(2);
});

test("l'annuaire suit les comptes ; un compte sans rôle n'y est pas actif", () => {
  const compte = (id: string, o: Partial<Compte> = {}): Compte => ({ id, nom: id, email: `${id}@exemple.org`, role: "comptable", actif: true, remplacantJusquau: null, ...o });
  const fiche = (uid: string, o: Partial<Personne> = {}): Personne => ({ uid, nom: uid, email: `${uid}@exemple.org`, role: "comptable", actif: true, ...o });
  expect(ecartsDAnnuaire([compte("a"), compte("b", { role: "directeur" }), compte("c"), compte("d", { role: null })], [fiche("a"), fiche("b")])).toEqual([
    fiche("b", { role: "directeur" }), fiche("c"), fiche("d", { role: null, actif: false }),
  ]);
});
