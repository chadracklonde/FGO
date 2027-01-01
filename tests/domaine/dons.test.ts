import { expect, test } from "vitest";
import { bilanDesDons, controlerDon, emploiDesDons, filtrerDons, numeroDeDon, texteDuDon, type Don, type SaisieDon } from "../../src/domaine/dons";

const don = (o: Partial<Don> = {}): Don => ({
  id: "d1", numero: "A-000001", date: "2027-01-05", nature: "argent", donateurId: "x1", donateurNom: "Association DÉMO", montant: 30000, devise: "USD", taux: 2800, cents: 30000, compte: "banque_usd",
  description: "", durable: false, codePublic: "a".repeat(32), piece: false, par: "c", parNom: "Comptable Démo", creeLe: 1, ...o,
});
const saisie = (o: Partial<SaisieDon> = {}): SaisieDon => ({
  donateur: "nouveau", donateurId: "", nom: "EXEMPLE", telephone: "", email: "", adresse: "", nature: "argent", date: "2027-01-05", projetId: "", montant: 5000, devise: "USD", taux: 2800, tauxConfirme: false,
  compte: "caisse_usd", description: "", durable: false, emplacement: "", detenteur: "", etat: "Bon", ...o,
});
const jour = "2027-01-05";

test("le numéro porte la série de l'appareil et l'année du don", () => expect(numeroDeDon(don())).toBe("DON-A-000001/2027"));

test("la saisie dit ce qui manque", () => {
  expect(controlerDon(saisie(), jour)).toEqual([]);
  expect(controlerDon(saisie({ donateur: "anonyme", nom: "" }), jour)).toEqual([]);
  expect(controlerDon(saisie({ nom: " " }), jour)).toEqual(["Indiquez le nom du donateur."]);
  expect(controlerDon(saisie({ donateur: "enregistre" }), jour)).toEqual(["Choisissez le donateur."]);
  expect(controlerDon(saisie({ montant: null }), jour)).toEqual(["Indiquez le montant."]);
  expect(controlerDon(saisie({ devise: "CDF", compte: "caisse_cdf", taux: 0 }), jour)).toEqual(["Indiquez le taux du jour."]);
  expect(controlerDon(saisie({ devise: "CDF", compte: "caisse_cdf" }), jour)).toEqual(["Confirmez le taux du jour."]);
  expect(controlerDon(saisie({ compte: "caisse_cdf" }), jour)).toEqual(["Choisissez un compte en dollars."]);
  expect(controlerDon(saisie({ date: "2027-01-06" }), jour)).toEqual(["La date est dans le futur."]);
  expect(controlerDon(saisie({ nature: "nature", montant: null }), jour)).toEqual(["Décrivez le don et indiquez sa valeur estimée."]);
  expect(controlerDon(saisie({ nature: "nature", description: "Riz", compte: "caisse_cdf" }), jour)).toEqual([]);
  expect(controlerDon(saisie({ nature: "nature", description: "Table", durable: true }), jour)).toEqual(["Indiquez l'emplacement et le détenteur du bien."]);
});

test("un don se lit en une ligne", () => {
  expect(texteDuDon(don())).toBe("300,00 $");
  expect(texteDuDon(don({ montant: 280000, devise: "CDF", cents: 10000 }))).toBe("280 000 CDF (100,00 $)");
  expect(texteDuDon(don({ nature: "nature", description: "1 ordinateur portable", cents: 25000, montant: 25000 }))).toBe("1 ordinateur portable, valeur 250,00 $");
});

test("les dépenses du projet consomment d'abord le don le plus ancien", () => {
  const dons = [don({ id: "b", date: "2027-02-01", projetId: "p", cents: 10000 }), don({ id: "a", projetId: "p", cents: 5000 }), don({ id: "n", projetId: "p", nature: "nature" }), don({ id: "x" }), don({ id: "z", projetId: "p" })];
  const e = emploiDesDons(dons, new Set(["z"]), [{ id: "e1", type: "depense", projetId: "p", cents: 7000 }, { id: "e2", type: "depense", projetId: "p", cents: 999 }, { id: "e3", type: "depense", cents: 1 }, { id: "a", type: "recette", projetId: "p", cents: 1 }], new Set(["e2", "z"]));
  expect([...e]).toEqual([["a", { depense: 5000, reste: 0 }], ["b", { depense: 2000, reste: 8000 }]]);
  expect(emploiDesDons(dons, new Set(), [{ id: "e", type: "depense", projetId: "p", cents: 9e9 }], new Set()).get("b")).toEqual({ depense: 10000, reste: 0 });
});

test("le bilan de l'année écarte les dons annulés ; ce qui reste réservé compte toutes les années", () => {
  const dons = [don(), don({ id: "d2", nature: "nature", cents: 4000 }), don({ id: "d3", cents: 1 }), don({ id: "d4", date: "2026-05-01", projetId: "p" })];
  expect(bilanDesDons(dons, new Set(["d3"]), new Map([["d4", { depense: 0, reste: 30000 }]]), "2027")).toEqual({ nombre: 2, argent: 30000, nature: 4000, reserve: 30000 });
});

test("la recherche ignore les accents et la casse", () => {
  const dons = [don(), don({ id: "d2", nature: "nature", donateurNom: "", donateurId: null, numero: "A-000002", date: "2027-01-06" })];
  expect(filtrerDons(dons, "", "demo").map((d) => d.id)).toEqual(["d1"]);
  expect(filtrerDons(dons, "", "anonyme").map((d) => d.id)).toEqual(["d2"]);
  expect(filtrerDons(dons, "", "don-a-000002/2027").map((d) => d.id)).toEqual(["d2"]);
  expect(filtrerDons(dons, "argent", "").map((d) => d.id)).toEqual(["d1"]);
  expect(filtrerDons(dons, "", "").map((d) => d.id)).toEqual(["d2", "d1"]);
});
