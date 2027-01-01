import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const ecoutes = new Map<string, (s: object) => void>();
vi.mock("../../src/donnees/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_: unknown, nom: string) => nom, doc: (_: unknown, ...c: string[]) => c.join("/"), query: (nom: string) => nom, where: () => null, orderBy: () => null,
  onSnapshot: (nom: string, f: (s: object) => void) => { ecoutes.set(nom, f); return () => ecoutes.delete(nom); },
}));
vi.mock("../../src/donnees/magasin", () => {
  const magasin = { versements: [{ id: "v1", creeLe: 7 }], approbations: [] };
  return { lireDoc: (d: object) => d, useMagasin: () => magasin };
});
import { SUIVI_FINANCES, useFinances, useMessagerie } from "../../src/donnees/suivi";

const arrive = (nom: string, docs: Record<string, object> = {}) => act(() => ecoutes.get(nom)!({ docs: Object.entries(docs).map(([id, d]) => ({ id, data: () => d })) }));
beforeEach(() => ecoutes.clear());

test("aucune écoute sans besoin, et toutes se ferment en quittant l'écran", () => {
  const { rerender, unmount } = renderHook(({ actif }) => useFinances(actif), { initialProps: { actif: false } });
  expect(ecoutes.size).toBe(0);
  rerender({ actif: true });
  expect(ecoutes.size).toBe(Object.keys(SUIVI_FINANCES).length);
  unmount();
  expect(ecoutes.size).toBe(0);
});

test("le livre attend toutes les collections, puis suit les recettes du premier lot", () => {
  const { result } = renderHook(() => useFinances(true));
  const e = { type: "recette", rubrique: "cotisation", versementId: "v1", recuId: "v1", date: "2027-01-05", annee: 2027, montant: 500, devise: "USD", taux: 2800, cents: 500, compte: "caisse_usd", libelle: "Reçu", saisiPar: "u" };
  arrive("ecritures", { v1: e });
  expect(result.current).toBe(null);
  for (const nom of Object.keys(SUIVI_FINANCES)) if (nom !== "ecritures") arrive(nom);
  expect(result.current!.ecritures[0]!.creeLe).toBe(7);
  expect(result.current!.livre.lignes).toMatchObject([{ id: "v1", montant: 500 }]);
  arrive("decisions_finances", { autre: { approuve: true, le: 9, rang: 1 } });
  expect(result.current!.livre.lignes).toHaveLength(1);
});

test("la messagerie s'affiche même sans lecture enregistrée", () => {
  const { result } = renderHook(() => useMessagerie("u", true));
  for (const nom of ["annuaire", "conversations", "sujets"]) arrive(nom);
  act(() => ecoutes.get("lectures/u")!({ data: () => undefined }));
  expect(result.current).toEqual({ annuaire: [], conversations: [], sujets: [], lectures: {} });
});
