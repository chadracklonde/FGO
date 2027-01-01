import { expect, test } from "vitest";
import { reconstruireRecu } from "../../src/domaine/recu";
import { CATEGORIES_DE_DEPART } from "../../src/domaine/tarifs";
import type { Versement } from "../../src/domaine/versement";
import { lignesDuTicket } from "../../src/impressions/Ticket";
import { membre } from "../ecrans/outils";

const tarifs = Object.fromEntries(CATEGORIES_DE_DEPART.map((c) => [c.id, c.tarifs]));
const verser = (o: Partial<Versement>): Versement => ({
  id: o.recuId!, recuId: "r1", numero: "A-000001", membreId: "m1", type: "cotisation", montant: 500, devise: "USD", taux: 2800, cents: 500, toleranceCents: 0, date: "2026-02-10",
  caisse: "caisse", recu: "electronique", numeroCarnet: null, encaissePar: "u1", encaisseParNom: "Compte Démo", codePublic: "a".repeat(32), ...o,
});
const adhesion = [verser({ id: "r1", type: "adhesion" }), verser({ id: "r1_cotisation", montant: 300, cents: 300 })];
const lignes = (v: Versement[], id: string) => lignesDuTicket(reconstruireRecu(membre(), v, new Set(), tarifs, id, "Membre physique")!, { lieu: "Kindu" });

test("une adhésion avec surplus se réimprime en un seul reçu", () => {
  expect(lignes(adhesion, "r1")).toEqual(expect.arrayContaining([["Somme", "8,00 $"], ["Adhésion", "5,00 $"], ["Cotisations", "3,00 $"], ["Mars 2026", "3,00 $ · reste 2,00 $"], ["Reste sur l'adhésion", "0,00 $"]]));
});

test("un reçu ancien garde sa situation : les versements suivants ne comptent pas", () => {
  const second = verser({ recuId: "r2", id: "r2", numero: "A-000002", date: "2026-04-05", montant: 560000, devise: "CDF", cents: 200 });
  const troisieme = verser({ recuId: "r3", id: "r3", numero: "A-000003", date: "2026-06-05", montant: 5000, cents: 5000 });
  const t = lignes([...adhesion, second, troisieme], "r2");
  expect(t).toEqual(expect.arrayContaining([["Taux", "1 USD = 2 800 CDF"], ["Équivalent", "2,00 $"], ["Mars 2026", "2,00 $ · soldé"], ["Reste dû au 30/04/2026", "5,00 $"]].map(([k, v]) => [k, expect.stringMatching(new RegExp(v!.replace(/[$·]/g, "\\$&").replace(/ /g, "\\s")))])));
});

test("un reçu inconnu n'a pas de ticket", () => {
  expect(reconstruireRecu(membre(), adhesion, new Set(), tarifs, "x", "")).toBeNull();
});
