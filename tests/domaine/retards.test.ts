import { expect, test } from "vitest";
import { etatDuMembre, statutDeCotisation } from "../../src/domaine/cotisant";
import type { Membre } from "../../src/domaine/membre";
import { bilanDesCotisations, enTableur, filtrerCotisations, ligneDeCotisation, texteDuRappel } from "../../src/domaine/retards";
import { ficheTest } from "../regles/fiche";

const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
const ligne = (o: Partial<Membre>, mois = "2026-05") => {
  const m: Membre = { ...(ficheTest() as unknown as Membre), id: "m1", ancien: true, premierMoisDu: "2026-02", categories: [{ categorieId: "physique", depuis: "2026-01" }], ...o };
  const e = etatDuMembre(m, [], new Set(), tarifs, mois);
  return ligneDeCotisation(m, e, statutDeCotisation(m, e, mois), { id: "physique", nom: "Membre physique", active: true, tarifs: tarifs.physique }, mois);
};
const retard = ligne({});
const jour = ligne({ id: "m2", nom: "DÉMO", premierMoisDu: "2026-06" });
const suspendu = ligne({ id: "m3", statut: "suspendu", sansCotisation: [{ de: "2026-01", a: null }] });
const adhesion = ligne({ id: "m4", ancien: false, premierMoisDu: null });

test("le bilan compte à part les adhésions non soldées", () => {
  const b = bilanDesCotisations([jour, suspendu, adhesion, retard]);
  expect(b).toMatchObject({ resteCents: 2000, enRetard: 1, aJour: 1, sansDu: 1 });
  expect(b.lignes.map((x) => x.m.id)).toEqual(["m1", "m2", "m3"]);
  expect(b.adhesions.map((x) => x.m.id)).toEqual(["m4"]);
});

test("les filtres", () => {
  const ids = (f: Parameters<typeof filtrerCotisations>[1], c = "") => filtrerCotisations([retard, jour, suspendu], f, c).map((x) => x.m.id);
  expect(ids("")).toEqual(["m1", "m2", "m3"]);
  expect(ids("du")).toEqual(["m1"]);
  expect(ids("retard")).toEqual(["m1"]);
  expect(ids("jour")).toEqual(["m2"]);
  expect(ids("", "autre")).toEqual([]);
});

test("le rappel donne le montant et le premier mois impayé", () => {
  expect(texteDuRappel("Association Démo", retard, "2026-05")).toBe("Association Démo : au 31/05/2026, il vous reste 20,00 $ de cotisation à payer, à partir de février 2026. Merci.");
  expect(texteDuRappel("Association Démo", ligne({ premierMoisDu: "2026-04" }), "2026-05")).toContain("à partir d'avril 2026");
});

test("le tableur : point-virgule, virgule décimale, et aucune formule exécutée", () => {
  const t = enTableur([ligne({ nom: "=1+1", prenom: 'A;"B"', postnom: "" })], "2026", "2026-05").split("\r\n");
  expect(t[0]).toBe("\uFEFFMembre;Numéro;Catégorie;Cotisation par mois (USD);État;Reste à payer (USD);Janv.;Févr.;Mars;Avr.;Mai;Juin;Juil.;Août;Sept.;Oct.;Nov.;Déc.");
  expect(t[1]).toBe(`"'=1+1 A;""B""";A-000001/2027;Membre physique;5,00;En retard · 3 mois;20,00;non dû;dû 5,00;dû 5,00;dû 5,00;dû 5,00;;;;;;;`);
});
