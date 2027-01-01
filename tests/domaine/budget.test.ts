import { expect, test } from "vitest";
import { comparerBudget, controlerBudget } from "../../src/domaine/budget";
import type { LigneDuLivre } from "../../src/domaine/livre";
import { RUBRIQUES_DE_DEPART } from "../../src/domaine/rubriques";
import { enTableurCsv } from "../../src/domaine/tableur";

const l = (o: Partial<LigneDuLivre>): LigneDuLivre => ({ id: "x", source: "depense", rubrique: "loyer", compte: "caisse_usd", date: "2027-03-01", annee: 2027, tardive: false, annulation: false, montant: -100, cents: -100, libelle: "", ...o });

test("prévu, réalisé et écart par rubrique", () => {
  const r = comparerBudget(
    { annee: 2027, lignes: { loyer: 400, cotisation: 1000, transport: 50 } },
    [l({}), l({ cents: -50 }), l({ annee: 2026, cents: -999 }), l({ source: "recette", rubrique: "cotisation", cents: 1200 }), l({ rubrique: "fournitures", cents: -30 })],
    RUBRIQUES_DE_DEPART, 2027,
  );
  expect(r).toEqual([
    { rubrique: "cotisation", nom: "Cotisations", sens: "recette", prevu: 1000, realise: 1200, reste: -200, part: 1.2 },
    { rubrique: "loyer", nom: "Loyer", sens: "depense", prevu: 400, realise: 150, reste: 250, part: 0.375 },
    { rubrique: "fournitures", nom: "Fournitures", sens: "depense", prevu: 0, realise: 30, reste: -30, part: null },
    { rubrique: "transport", nom: "Transport", sens: "depense", prevu: 50, realise: 0, reste: 50, part: 0 },
  ]);
  expect(comparerBudget(undefined, [], RUBRIQUES_DE_DEPART, 2027)).toEqual([]);
});

test("un budget ne porte que des montants positifs sur des rubriques connues", () => {
  expect(controlerBudget({ annee: 2027, lignes: { loyer: 400 } }, RUBRIQUES_DE_DEPART)).toEqual([]);
  expect(controlerBudget({ annee: 2027, lignes: { loyer: -1, inconnue: 5 } }, RUBRIQUES_DE_DEPART)).toHaveLength(2);
});

test("un fichier pour tableur neutralise les formules et garde les nombres", () => {
  const f = enTableurCsv(["Libellé", "USD"], [["=1+1", -2.5], ['Dit "X"; Y', 3]]);
  expect(f).toBe("\uFEFFLibellé;USD\r\n'=1+1;-2,5\r\n\"Dit \"\"X\"\"; Y\";3");
});
