import { expect, test } from "vitest";
import { copieModifiee } from "../../src/domaine/carte";
import { etatDuMembre } from "../../src/domaine/cotisant";
import type { Membre } from "../../src/domaine/membre";
import { accorderExemption, champsDeLaModification, changerAdhesion, changerCategorie, controlerSaisie, exemptionEnCours, lignesDeChangements, retirerExemption, saisieDepuis } from "../../src/domaine/modification";
import { ficheTest } from "../regles/fiche";

const membre = (o: Partial<Membre> = {}): Membre => ({ ...(ficheTest() as unknown as Membre), id: "m1", categories: [{ categorieId: "physique", depuis: "2026-01" }], dateAdhesion: "2025-12-15", ...o });
const mois = "2027-03";
const noms = { nomDeCategorie: (id: string) => `Membre ${id}`, moisCourant: mois };

test("un changement de catégorie garde les mois passés et remplace un changement prévu", () => {
  const c = [{ categorieId: "physique", depuis: "2026-01" }];
  expect(changerCategorie(c, "simple", mois)).toEqual([...c, { categorieId: "simple", depuis: mois }]);
  expect(changerCategorie([...c, { categorieId: "simple", depuis: "2027-04" }], "bureaux", mois)).toEqual([...c, { categorieId: "bureaux", depuis: mois }]);
  expect(changerCategorie([...c, { categorieId: "simple", depuis: "2027-04" }], "physique", mois)).toEqual(c);
  expect(changerCategorie([{ categorieId: "physique", depuis: mois }], "simple", mois)).toEqual([{ categorieId: "simple", depuis: mois }]);
});

test("une exemption retirée garde les mois déjà exemptés ; une exemption à venir disparaît", () => {
  const e = accorderExemption([], "2027-01", null);
  expect(exemptionEnCours(e, mois)).toEqual({ de: "2027-01", a: null });
  expect(retirerExemption(e, mois)).toEqual([{ de: "2027-01", a: "2027-02" }]);
  expect(retirerExemption(accorderExemption([], mois, "2027-06"), mois)).toEqual([]);
  expect(exemptionEnCours([{ de: "2027-01", a: "2027-02" }], mois)).toBeNull();
  expect(exemptionEnCours(undefined, mois)).toBeNull();
});

test("les mois exemptés ne sont pas dus, et le retour d'une suspension ne touche pas à l'exemption", () => {
  const tarifs = { physique: [{ depuis: "2000-01", adhesionCents: 500, cotisationCents: 500 }] };
  const m = membre({ ancien: true, premierMoisDu: "2027-01", exemptions: [{ de: "2027-02", a: null }], statut: "suspendu", sansCotisation: [{ de: "2027-03", a: null }] });
  expect(etatDuMembre(m, [], new Set(), tarifs, mois).mois.map((x) => x.mois)).toEqual(["2027-01"]);
  const f = saisieDepuis(m, mois);
  expect(champsDeLaModification(m, f, { ...f, statut: "actif" }, mois)).toEqual({ statut: "actif", sansCotisation: [] });
});

test("l'adhésion corrigée d'un ancien membre suit dans la somme déjà payée", () => {
  const cotisation = { type: "cotisation" as const, cents: 1000, date: "2026-02-01" };
  const m = membre({ ancien: true, reprises: [{ type: "adhesion", cents: 500, date: "2025-12-15" }, cotisation] });
  expect(changerAdhesion(m, "2025-11-02", 300)).toEqual({ dateAdhesion: "2025-11-02", adhesionCents: 300, reprises: [{ type: "adhesion", cents: 300, date: "2025-11-02" }, cotisation] });
  expect(changerAdhesion(m, "2025-11-02", 0).reprises).toEqual([cotisation]);
  expect(changerAdhesion(membre(), "2025-11-02", 300)).toEqual({ dateAdhesion: "2025-11-02", adhesionCents: 300 });
});

test("seuls les champs changés sont écrits", () => {
  const m = membre({ situations: ["Autre"] });
  const f = saisieDepuis(m, mois);
  expect(champsDeLaModification(m, f, f, mois)).toEqual({});
  expect(champsDeLaModification(m, f, { ...f, telephone: " 1 ", situations: ["Autre", "Orphelin"], statut: "suspendu", moisStatut: "2027-04", categorieId: "simple", moisCategorie: "2027-05", adhesion: "3,5" }, mois)).toEqual({
    telephone: "1", situations: ["Autre", "Orphelin"], statut: "suspendu", sansCotisation: [{ de: "2027-04", a: null }],
    categories: [{ categorieId: "physique", depuis: "2026-01" }, { categorieId: "simple", depuis: "2027-05" }], adhesionCents: 350, dateAdhesion: "2025-12-15",
  });
  const prevu = membre({ categories: [{ categorieId: "physique", depuis: "2026-01" }, { categorieId: "simple", depuis: "2027-05" }] });
  const p = saisieDepuis(prevu, mois);
  expect(p.categorieId).toBe("physique");
  expect(champsDeLaModification(prevu, p, { ...p, annulerPrevu: true }, mois)).toEqual({ categories: [{ categorieId: "physique", depuis: "2026-01" }] });
});

test("le récapitulatif nomme l'ancienne et la nouvelle valeur, et le mois d'effet", () => {
  const m = membre({ telephone: "1" });
  const f = saisieDepuis(m, mois);
  const l = lignesDeChangements(m, f, { ...f, telephone: "", dateNaissance: "1990-01-02", statut: "suspendu", categorieId: "simple", moisCategorie: "2027-04", situations: ["Autre"], adhesion: "3", exemption: { de: mois, a: null } }, { ...noms, photo: true });
  expect(l).toEqual([
    ["Date de naissance", "14/05/1994 → 02/01/1990"],
    ["Téléphone", "1 → vide"],
    ["Statut", "Actif → Suspendu, à partir de mars 2027"],
    ["Catégorie", "Membre physique → Membre simple, à partir d'avril 2027"],
    ["Situation", "aucune → Autre"],
    ["Montant de l'adhésion", "5,00 $ → 3,00 $"],
    ["Exemption", "à partir de mars 2027, sans date de fin"],
    ["Photo", "remplacée"],
  ]);
});

test("une modification impossible est expliquée", () => {
  const m = membre({ ancien: true });
  const f = saisieDepuis(m, mois);
  const regles = { jour: "2027-03-10", miseEnService: "2026-12-01", moisCourant: mois, peutModifierAdhesion: true };
  expect(controlerSaisie(m, f, f, regles)).toEqual([]);
  expect(controlerSaisie(m, f, { ...f, nom: "", dateAdhesion: "2026-12-01", adhesion: "x" }, regles)).toEqual(["le nom", "une date d'adhésion antérieure au 01/12/2026", "le montant de l'adhésion"]);
  expect(controlerSaisie(m, f, { ...f, dateAdhesion: "" }, regles)).toEqual(["la date d'adhésion"]);
  expect(controlerSaisie(membre(), f, { ...f, dateAdhesion: "2027-04-01" }, regles)).toEqual(["une date d'adhésion passée"]);
  expect(controlerSaisie(m, f, { ...f, statut: "suspendu", moisStatut: "2027-02", categorieId: "simple", moisCategorie: "2027-02" }, regles)).toEqual(["un mois d'effet qui n'est pas passé"]);
});

test("la copie publique reçoit ce qui change, et perd ce qui est masqué", () => {
  const avant = { numero: "A-1", nom: "ESSAI", categorie: "x", historique: [], resteCents: 500, resteAu: "2027-03-10", active: true };
  const m = membre();
  expect(copieModifiee(avant, avant, m, m, "2027-03-10")).toEqual({ ecrire: {}, retirer: [] });
  expect(copieModifiee(avant, { ...avant, categorie: "y", resteCents: 100, active: false, photo: "p" }, m, m, "2027-03-10")).toEqual({ ecrire: { categorie: "y", resteCents: 100, active: false, photo: "p", resteAu: "2027-03-10" }, retirer: [] });
  const mineur = { numero: "A-1", nom: "ESSAI", categorie: "x", active: true };
  expect(copieModifiee(avant, mineur, m, membre({ dateNaissance: "2020-01-01" }), "2027-03-10")).toEqual({ ecrire: {}, retirer: ["photo", "historique", "resteCents", "resteAu"] });
});
