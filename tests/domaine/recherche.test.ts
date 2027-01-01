import { expect, test } from "vitest";
import type { Membre } from "../../src/domaine/membre";
import { filtrerMembres } from "../../src/domaine/recherche";
import { dernierTaux, type Versement } from "../../src/domaine/versement";
import { ficheTest } from "../regles/fiche";

const ligne = (o: Partial<Membre>, cle: "jour" | "retard" = "jour") => ({ m: { ...(ficheTest() as unknown as Membre), ...o }, categorieId: "physique", cotisation: { cle, texte: "" } });
const liste = [
  ligne({ id: "1", nom: "DÉMO", prenom: "Élise", telephone: "+243 000 000 101", situations: ["Orphelin"] }),
  ligne({ id: "2", nom: "TEST", prenom: "Paul", numero: "B-000004", statut: "suspendu", telephone: "+243 000 000 102" }, "retard"),
];
const filtre = (o: object) => filtrerMembres(liste, { texte: "", categorieId: "", situation: "", statut: "", cotisation: "", ...o }).map((x) => x.m.id);

test("cherche sans tenir compte des accents ni de l'ordre", () => {
  expect(filtre({ texte: "elise demo" })).toEqual(["1"]);
  expect(filtre({ texte: "b-000004" })).toEqual(["2"]);
  expect(filtre({ texte: "000 000 102" })).toEqual(["2"]);
  expect(filtre({ texte: "absent" })).toEqual([]);
});

test("combine les filtres", () => {
  expect(filtre({})).toEqual(["1", "2"]);
  expect(filtre({ situation: "Orphelin" })).toEqual(["1"]);
  expect(filtre({ statut: "suspendu", cotisation: "retard" })).toEqual(["2"]);
  expect(filtre({ statut: "suspendu", cotisation: "jour" })).toEqual([]);
});

test("propose le taux saisi en dernier, pas celui de la date la plus récente", () => {
  const v = (taux: number, date: string, creeLe: number) => ({ taux, date, creeLe }) as Versement;
  expect(dernierTaux([v(2850, "2026-08-01", 20), v(2800, "2026-12-01", 10)])).toBe(2850);
  expect(dernierTaux([])).toBeNull();
});
