import { expect, test } from "vitest";
import { lireListe } from "../../src/domaine/import";

test("lit les lignes correctes et signale les autres", () => {
  const r = lireListe("Membre Test;10 USD;03/07/2026\nX;abc;03/07/2026");
  expect(r.lignes).toEqual([{ nom: "Membre Test", montantCents: 1000, dateAdhesion: "2026-07-03" }]);
  expect(r.erreurs).toEqual([{ ligne: 2, motif: "Montant illisible : abc" }]);
});

test("accepte les variantes de saisie et garde le numéro des lignes", () => {
  const r = lireListe("\uFEFFA;5$;1/7/2026\r\n\r\nB;2,50 usd;03/07/2026\r\nC;5;31/02/2026\r\n;5;03/07/2026\r\nD;5000 CDF;03/07/2026");
  expect(r.lignes.map((l) => [l.nom, l.montantCents, l.dateAdhesion])).toEqual([["A", 500, "2026-07-01"], ["B", 250, "2026-07-03"]]);
  expect(r.erreurs.map((e) => e.ligne)).toEqual([4, 5, 6]);
});
