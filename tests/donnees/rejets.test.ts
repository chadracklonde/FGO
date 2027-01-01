import { beforeEach, expect, test } from "vitest";
import { ajouterSaisie, lireSaisies, refuserSaisie, retirerSaisie, suivreSaisies } from "../../src/donnees/rejets";

beforeEach(() => localStorage.clear());
const saisie = (id: string, uid = "u1") => ({ id, uid, resume: "Versement A-000001", donnees: { cents: 500 } });

test("une saisie attend, puis disparaît une fois envoyée", () => {
  ajouterSaisie(saisie("j1"));
  expect(lireSaisies("u1").map((s) => s.etat)).toEqual(["attente"]);
  retirerSaisie("j1");
  expect(lireSaisies("u1")).toEqual([]);
});

test("une saisie refusée reste visible avec son motif et ses données", () => {
  ajouterSaisie(saisie("j1"));
  refuserSaisie("j1", "Droits insuffisants");
  expect(lireSaisies("u1")[0]).toMatchObject({ etat: "refusee", motif: "Droits insuffisants", donnees: { cents: 500 } });
});

test("chacun voit ses propres saisies", () => {
  ajouterSaisie(saisie("j1", "u1"));
  ajouterSaisie(saisie("j2", "u2"));
  expect(lireSaisies("u1").map((s) => s.id)).toEqual(["j1"]);
});

test("prévient les écrans à chaque changement", () => {
  let n = 0;
  const arreter = suivreSaisies(() => n++);
  ajouterSaisie(saisie("j1"));
  refuserSaisie("j1", "x");
  arreter();
  retirerSaisie("j1");
  expect(n).toBe(2);
});
