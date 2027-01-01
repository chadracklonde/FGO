import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import type { Compte } from "../../src/domaine/administration";
import type { Assistance } from "../../src/domaine/assistance";
import { agir, auNom, definirAssistance } from "../../src/donnees/assistance";
import { Accueil } from "../../src/ecrans/Accueil";
import { Fiche } from "../../src/ecrans/Fiche";
import { Journal } from "../../src/ecrans/parametres/Journal";
import { afficher } from "./outils";

const { listes } = vi.hoisted(() => ({ listes: {} as Record<string, unknown[]> }));
vi.mock("../../src/donnees/administration", () => ({ useListe: (nom: string) => ({ liste: listes[nom] ?? [], erreur: false }) }));
vi.mock("../../src/donnees/membres", async () => ({ suivrePhoto: (await import("./photo")).suiviDePhoto(async () => null) }));
const compte = (id: string, role: Compte["role"], o: Partial<Compte> = {}): Compte => ({ id, nom: `${id} Démo`, email: `${id}@exemple.org`, role, actif: true, remplacantJusquau: null, ...o });
listes.utilisateurs = [compte("u1", "superadmin"), compte("Dir", "directeur"), compte("Compta", "comptable"), compte("Ancien", "directeur", { actif: false }), compte("Neuf", null)];
afterEach(() => { cleanup(); definirAssistance("u1", null); });

const admin = { uid: "u1", nom: "Compte Démo", email: "", role: "superadmin" as const, actif: true, remplacantJusquau: null };
const choix = () => within(screen.getByLabelText("Au nom de")).getAllByRole("option").map((x) => x.textContent);

test("seul le super admin voit la bande d'assistance", () => {
  afficher(<Accueil />, "directeur");
  expect(screen.queryByLabelText(/J'agis au nom de/)).toBeNull();
});

test("le super admin choisit la personne et le motif, puis termine", async () => {
  afficher(<Accueil />, "superadmin");
  await userEvent.click(screen.getByLabelText(/J'agis au nom de/));
  expect(choix()).toEqual(["Choisir", "Compta Démo, Comptable", "Dir Démo, Directeur exécutif"]);
  await userEvent.click(screen.getByRole("button", { name: "Commencer" }));
  expect(screen.getByRole("alert").textContent).toContain("motif");
  expect(auNom(admin).uid).toBe("u1");
  await userEvent.selectOptions(screen.getByLabelText("Au nom de"), "Dir");
  await userEvent.type(screen.getByLabelText("Motif"), "Téléphone en panne");
  await userEvent.click(screen.getByRole("button", { name: "Commencer" }));
  expect(screen.getByText(/Vous agissez au nom de/).textContent).toMatch(/Dir Démo.*Téléphone en panne/);
  expect(auNom(admin)).toMatchObject({ uid: "Dir", role: "directeur" });
  await userEvent.click(screen.getByRole("button", { name: "Terminer" }));
  expect(auNom(admin).uid).toBe("u1");
});

test("une action bloquée ouvre la bande sur les seules personnes qui en ont le droit", () => {
  afficher(<Accueil />, "superadmin");
  const faire = vi.fn();
  act(() => agir(admin, (x) => x.role === "comptable", faire));
  expect(faire).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("au nom de qui");
  expect(choix()).toEqual(["Choisir", "Compta Démo, Comptable"]);
});

test("le nom du super admin ne sort jamais, même sans personne choisie", () => {
  expect(auNom(admin).nom).toBe("Assistance technique");
  expect(auNom({ ...admin, role: "comptable" }).nom).toBe("Compte Démo");
});

const note: Assistance = { id: "j1", par: "u1", pour: "Dir", pourNom: "Dir Démo", motif: "Téléphone en panne", action: "exemption accordée", objet: "membres/m1", propre: true, le: Date.UTC(2026, 11, 31, 10) };

test("la fiche dit ce qui a été fait au nom d'une autre personne, sans nommer le super admin", () => {
  afficher(<Fiche membreId="m1" />, "ca_lecture", { assistances: [note, { ...note, id: "j2", objet: "membres/m2", motif: "Autre fiche" }] });
  const texte = screen.getByText(/fait par le super administrateur au nom de Dir Démo/).textContent!;
  expect(texte).toContain("Exemption accordée");
  expect(texte).toContain("Téléphone en panne");
  expect(screen.queryByText(/Autre fiche/)).toBeNull();
});

test("le journal dit au nom de qui et pourquoi, et marque une décision sur sa propre saisie", () => {
  listes.journal = [{ id: "j1", auteur: "u1", action: "reçu vérifié", objet: "versements/v1", date: note.le }, { id: "j9", auteur: "Dir", action: "fiche modifiée", objet: "membres/m1", date: note.le }];
  listes.assistances = [note];
  afficher(<Journal />, "superadmin");
  expect(screen.getAllByText(/au nom de Dir Démo/)).toHaveLength(1);
  expect(screen.getByText(/Motif : Téléphone en panne/)).toBeTruthy();
  expect(screen.getAllByText("sur sa propre saisie")).toHaveLength(1);
});
