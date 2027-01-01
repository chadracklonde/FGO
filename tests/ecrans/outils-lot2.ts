import { lireComptes } from "../../src/domaine/comptes";
import { tenirLivre, type Ecriture } from "../../src/domaine/livre";
import { datesDAnnulation } from "../../src/domaine/operations";
import { RUBRIQUES_DE_DEPART } from "../../src/domaine/rubriques";
import type { useAgents, useFinances, useMessagerie } from "../../src/donnees/suivi";

export type F = NonNullable<ReturnType<typeof useFinances>>;
export type A = NonNullable<ReturnType<typeof useAgents>>;
export type M = NonNullable<ReturnType<typeof useMessagerie>>;

/** Données fictives des finances, avec un livre tenu comme dans l'application. */
export function finances(o: Partial<Omit<F, "livre" | "annulees" | "comptes">> & { comptes?: Parameters<typeof lireComptes>[0] } = {}): F {
  const d = {
    ecritures: [], rubriques: RUBRIQUES_DE_DEPART, exercices: [], comptages: [], budgets: [], transmissions_budgets: [], avis_budgets: [], decisions_budgets: [], controles: [], delegations: [], avis_depenses: [], depenses: [], decisions_depenses: [], mouvements: [], demandes_finances: [], decisions_finances: [], etats_annuels: [], assistances: [], ...o,
    comptes: lireComptes(o.comptes ?? []),
  };
  const annulees = datesDAnnulation(d.ecritures, [], d.decisions_finances);
  return { ...d, annulees, livre: tenirLivre({ ...d, annulees }) };
}

export const agents = (o: Partial<A> = {}): A => ({
  agents: [], remunerations: [], conges: [], agents_comptes: [], avances: [], paies: [], avis_paies: [], approbations_paies: [], refus_paies: [], cartes_service: [], validations_service: [], impressions_service: [], assistances: [], ...o,
});

export const ecriture = (o: Partial<Ecriture> = {}): Ecriture => ({
  id: "e1", type: "recette", rubrique: "don", date: "2026-12-10", annee: 2026, montant: 50000, devise: "USD", taux: 2800, cents: 50000, compte: "banque_usd", libelle: "Don d'essai", saisiPar: "u9", creeLe: 1, ...o,
});
