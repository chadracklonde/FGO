import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { effacerAnnonce } from "../../src/composants/Annonce";
import { ASSOCIATION_DE_DEPART } from "../../src/domaine/association";
import { copiePublique } from "../../src/domaine/carte";
import { etatDuMembre } from "../../src/domaine/cotisant";
import type { Membre } from "../../src/domaine/membre";
import { aujourdhui, moisDe } from "../../src/domaine/mois";
import { detailDeVersement } from "../../src/domaine/publique";
import { reconstruireRecu } from "../../src/domaine/recu";
import type { Role } from "../../src/domaine/roles";
import { CATEGORIES_DE_DEPART } from "../../src/domaine/tarifs";
import { Contexte, type Magasin } from "../../src/donnees/magasin";
import { ficheTest } from "../regles/fiche";

export const membre = (o: Partial<Membre> = {}): Membre => ({
  ...(ficheTest() as unknown as Membre), id: "m1", nom: "Exemple", postnom: "Kilo", prenom: "Nadine", dateNaissance: "1998-02-14",
  categories: [{ categorieId: "physique", depuis: "2026-01" }], adhesionCents: 500, premierMoisDu: null, ancien: false, reprises: [], ...o,
});

export function afficher(ecran: ReactNode, role: Role, o: Partial<Magasin> = {}) {
  effacerAnnonce();
  const membres = o.membres ?? [membre()];
  const versements = o.versements ?? [];
  const tarifs = Object.fromEntries(CATEGORIES_DE_DEPART.map((c) => [c.id, c.tarifs]));
  const etat: Magasin["etat"] = (m, plus = [], moins = []) => etatDuMembre(m, [...versements, ...plus], new Set(moins), tarifs, moisDe(aujourdhui()));
  const magasin: Magasin = {
    membres, versements, categories: CATEGORIES_DE_DEPART, annulations: [], approbations: [], refus_annulations: [], carnets: [], verifications: [], ecarts: [], cartes_membres: [], validations_cartes: [], impressions_cartes: [], assistances: [],
    utilisateur: { uid: "u1", nom: "Compte Démo", email: "demo@exemple.org", role, actif: true, remplacantJusquau: null },
    association: ASSOCIATION_DE_DEPART, complet: true, charge: true, enLigne: true, saisies: [], derniereSynchro: null, serie: "A", annules: new Set(),
    etat, motifDe: () => "Cotisation : essai", recuDe: (m, id) => reconstruireRecu(m, versements, new Set(), tarifs, id, "Membre physique"), categorieDe: (m) => CATEGORIES_DE_DEPART.find((c) => c.id === m.categories[0]!.categorieId), carteActive: (m) => o.cartes_membres?.find((c) => c.membreId === m.id && c.active),
    detailDe: (m, prevus) => detailDeVersement(m, "Membre physique", prevus, { parts: [], resteCents: 0 }, ASSOCIATION_DE_DEPART, aujourdhui()),
    copieDe: (m, photo) => copiePublique({ membre: m, association: ASSOCIATION_DE_DEPART, categorie: "", dateAdhesion: null, historique: [], resteCents: 0, photo, aujourdhui: aujourdhui() }),
    ...o,
  };
  return render(<Contexte value={magasin}>{ecran}</Contexte>);
}
