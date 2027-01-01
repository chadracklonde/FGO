import { expect, test } from "vitest";
import { controlerEnvoi, destinataires, limiteSms, lienDEnvoi, MODELES, numeroInternational, remplir } from "../../src/domaine/envois";
import type { Membre } from "../../src/domaine/membre";

const m = (id: string, o: Partial<Membre> = {}) => ({ id, nom: id, postnom: "", prenom: "", type: "personne", statut: "actif", telephone: "+243 810 000 001", ...o }) as Membre;
const lignes = [{ m: m("a"), resteCents: 200 }, { m: m("b", { type: "groupe" }), resteCents: 0 }, { m: m("c", { statut: "sorti" }), resteCents: 500 }, { m: m("d"), resteCents: 0 }];
const ids = (x: { m: Membre }[]) => x.map((l) => l.m.id);

test("le nom et le montant se remplissent partout dans le texte", () =>
  expect(remplir("{nom}, {montant}. {nom}", { nom: "EXEMPLE $& Nadine", montant: "2,00 $" })).toBe("EXEMPLE $& Nadine, 2,00 $. EXEMPLE $& Nadine"));

test("chaque genre a ses modèles, et seul un rappel parle d'argent", () => {
  expect(MODELES.filter((x) => x.genre === "rappel").map((x) => x.nom)).toEqual(["Rappel de cotisation", "Second rappel"]);
  for (const x of MODELES) expect(x.texte.includes("{montant}")).toBe(x.genre === "rappel");
});

test("un rappel ne part jamais à qui ne doit rien", () => {
  expect(ids(destinataires(lignes, "retard", true))).toEqual(["a"]);
  expect(ids(destinataires(lignes, "actifs", false))).toEqual(["a", "b", "d"]);
  expect(ids(destinataires(lignes, "actifs", true))).toEqual(["a"]);
  expect(ids(destinataires(lignes, "physiques", false))).toEqual(["a", "d"]);
});

test("le numéro prend l'indicatif du pays", () => {
  expect(numeroInternational("+243 810 000 001")).toBe("243810000001");
  expect(numeroInternational("0810 000 001")).toBe("243810000001");
  expect(numeroInternational("00243810000001")).toBe("243810000001");
  expect(numeroInternational("810000001")).toBe("243810000001");
  expect(numeroInternational("+32 470 00 00 00")).toBe("32470000000");
  for (const x of ["", "12", "inconnu"]) expect(numeroInternational(x)).toBeNull();
  // Deux numéros sur une fiche : le premier.
  expect(numeroInternational("0810000001 / 0990000002")).toBe("243810000001");
});

test("le lien ouvre le message prêt", () => {
  expect(lienDEnvoi("whatsapp", "243810000001", "Bonjour & merci")).toBe("https://wa.me/243810000001?text=Bonjour%20%26%20merci");
  expect(lienDEnvoi("sms", "243810000001", "Bonjour")).toBe("sms:+243810000001?body=Bonjour");
});

test("un texte vide ne part pas", () => {
  expect(controlerEnvoi(" ")).toEqual(["Écrivez le message."]);
  expect(controlerEnvoi("x".repeat(1001))).toHaveLength(1);
  expect(controlerEnvoi("Réunion du … à … h")).toEqual(["Complétez le texte à la place des « … »."]);
  expect(controlerEnvoi("Bonjour")).toEqual([]);
});

test("un SMS simple tient 160 caractères, ou 70 avec un signe hors de l'alphabet des SMS", () => {
  expect(limiteSms("Il reste 2,00 $ à régler, l'été.")).toBe(160);
  expect(limiteSms("Reçu")).toBe(70);
});
