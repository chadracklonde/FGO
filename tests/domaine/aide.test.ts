import { expect, test } from "vitest";
import { lienDAide, lireAide, messageDAide, numeroDAide } from "../../src/domaine/aide";

test("le numéro se lit avec ou sans espaces, et demande l'indicatif", () => {
  expect(numeroDAide("+243 900 000 000")).toBe("+243900000000");
  expect(numeroDAide("  ")).toBe("");
  for (const faux of ["0900000000", "243900000000", "+243", "+243 90 appel"]) expect(numeroDAide(faux)).toBeNull();
  expect(lireAide(undefined)).toBe("");
});

test("le message dit la page et le profil, jamais un nom", () => {
  expect(messageDAide("Connexion")).toBe("Bonjour, j'ai besoin d'aide pour me connecter à Hub FGO.\nPage : Connexion.");
  expect(messageDAide("Accueil", "comptable")).toBe("Bonjour, j'ai besoin d'aide sur Hub FGO.\nProfil : Comptable.\nPage : Accueil.");
  expect(lienDAide("+243900000000", "a b\nc")).toBe("https://wa.me/243900000000?text=a%20b%0Ac");
});
