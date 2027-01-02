import { expect, test } from "vitest";
import { AGENT_VIDE, numeroDAgent, type Agent } from "../../src/domaine/agents";
import { codeDeService, contenuPublic, controlerImpression, copieRetiree, copieService, finDeValidite, lireReglagesAgents, manquesDeLaCarte, numeroDeService, verdict, type CopieService } from "../../src/domaine/service";

const a: Agent = { ...AGENT_VIDE, id: "a", matricule: "A-000001", nom: "essai", prenom: "Nadine", fonction: "Secrétaire", service: "Administration", adresse: "Avenue fictive 12", telephone: "000", dateNaissance: "1994-05-14", lieuNaissance: "Ville-Exemple", debut: "2026-01-01", creePar: "u" };
const copie = copieService(a, "A-000007", "data:photo", "2027-01-05", "2028-01-05");

test("la copie publique ne montre ni adresse, ni naissance, ni contact", () => {
  expect(copie).toEqual({ numero: "A-000007", nom: "ESSAI Nadine", photo: "data:photo", fonction: "Secrétaire", service: "Administration", matricule: "A-000001", delivreeLe: "2027-01-05", expireLe: "2028-01-05", etat: "a_valider" });
  expect(JSON.stringify(copie)).not.toMatch(/fictive|1994|Ville|000"$/);
});

test("fin de validité : durée réglée, bornée par la fin de l'engagement", () => {
  expect(finDeValidite("2027-02-28", 12, null)).toBe("2028-02-28");
  expect(finDeValidite("2027-08-31", 6, null)).toBe("2028-02-29");
  expect(finDeValidite("2027-02-28", 12, "2027-06-30")).toBe("2027-06-30");
  expect(finDeValidite("2027-02-28", 12, "2030-01-01")).toBe("2028-02-28");
  expect(lireReglagesAgents(undefined).validiteMois).toBe(12);
  expect(lireReglagesAgents({ validiteMois: 6 })).toMatchObject({ validiteMois: 6, telephonePerte: "" });
});

test("verdict de la page publique", () => {
  const v = (o: Partial<CopieService>, jour = "2027-05-01") => verdict({ ...copie, ...o } as CopieService, jour);
  expect(v({})).toBe("a_valider");
  expect(v({ etat: "valable" })).toBe("valable");
  expect(v({ etat: "valable" }, "2028-01-05")).toBe("valable");
  expect(v({ etat: "valable" }, "2028-01-06")).toBe("expiree");
  expect(v({ etat: "perdue" }, "2028-01-06")).toBe("perdue");
  expect(verdict(null, "2027-05-01")).toBe("inconnue");
});

test("lien du code QR et informations manquantes", () => {
  const code = "a".repeat(32);
  expect(codeDeService(`/s/${code}`)).toBe(code);
  expect(codeDeService("/s/court")).toBe("");
  expect(codeDeService(`/c/${code}`)).toBe(null);
  expect(manquesDeLaCarte(a, "x")).toEqual([]);
  expect(manquesDeLaCarte({ ...a, service: "", dateNaissance: null }, null)).toEqual(["la photo", "le service", "la date de naissance"]);
});

test("suspendue ou expirée : photo, nom et état ; perdue ou annulée : ni photo ni nom", () => {
  const reduite = { numero: "A-000007", nom: "ESSAI Nadine", photo: "data:photo" };
  expect(copieRetiree(copie, "suspendue")).toEqual({ ...reduite, etat: "suspendue" });
  for (const etat of ["perdue", "annulee"] as const) expect(copieRetiree(copie, etat)).toEqual({ numero: "A-000007", etat });
  const valable: CopieService = { ...copie, etat: "valable" };
  expect(contenuPublic(valable, "2028-01-05")).toEqual({ verdict: "valable", ...valable });
  expect(contenuPublic(valable, "2028-01-06")).toEqual({ verdict: "expiree", ...reduite, etat: "valable" });
  expect(contenuPublic({ ...copie, etat: "perdue" }, "2027-05-01")).toEqual({ verdict: "perdue", numero: "A-000007", etat: "perdue" });
  expect(contenuPublic(null, "2027-05-01")).toEqual({ verdict: "inconnue" });
});

test("le support d'impression est à choisir", () => {
  expect(controlerImpression(null)).toHaveLength(1);
  expect(controlerImpression("pvc")).toEqual([]);
  expect(controlerImpression("a4")).toEqual([]);
});

test("agents et cartes de service ont leur préfixe ; la valeur gardée ne change pas", () => {
  expect([numeroDAgent("A-000001"), numeroDeService("A-000001")]).toEqual(["AG-A-000001", "CS-A-000001"]);
});
