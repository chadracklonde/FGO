import { decider, donnerAvis, type ObjetDuCircuit } from "../../src/donnees/circuit";
import type { Qualite } from "../../src/domaine/circuit";
import type { Depense } from "../../src/domaine/depenses";
import type { Paie } from "../../src/domaine/paie";
import { auNom } from "../../src/donnees/assistance";
import type { Utilisateur } from "../../src/domaine/roles";

/** Titre auquel la personne décide, sauf délégation. Un rôle sans pouvoir essaie comme le Directeur exécutif. */
const qualiteDe = (u: Utilisateur): Qualite => (({ secretaire_general: "absence", president: "president" }) as Record<string, Qualite>)[auNom(u).role ?? ""] ?? "directeur";
export const objetDepense = (d: Depense): ObjetDuCircuit => ({ genre: "depenses", id: d.id, nom: d.numero, auteur: d.saisiPar });
export const objetPaie = (p: Paie): ObjetDuCircuit => ({ genre: "paies", id: p.id, nom: p.mois, auteur: p.prepareePar });
export const trancher = (u: Utilisateur, o: ObjetDuCircuit, oui = true, motif = oui ? "" : "À revoir", delegation?: string) =>
  decider(u, o, oui, motif, delegation ? { qualite: "delegation", delegation } : { qualite: qualiteDe(u) });
export const aviser = (u: Utilisateur, o: ObjetDuCircuit, favorable = true, motif = favorable ? "" : "À revoir") => donnerAvis(u, o, favorable, motif, qualiteDe(u));
