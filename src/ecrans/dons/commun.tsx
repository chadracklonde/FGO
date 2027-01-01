import type { ReactNode } from "react";
import { bilanDesDons, emploiDesDons, type Don } from "../../domaine/dons";
import type { Projet } from "../../domaine/projets";
import { peutVoirDons } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { useDons } from "../../donnees/suivi";
import { CadreFinances, type Finances } from "../finances/commun";

export interface DonneesDesDons {
  f: Finances;
  dons: Don[];
  donateurs: NonNullable<ReturnType<typeof useDons>>["donateurs"];
  projets: Projet[];
  /** Dons annulés. */
  annules: Set<string>;
  emplois: ReturnType<typeof emploiDesDons>;
  nomDuProjet: (d: Don) => string;
}

export const CadreDons = ({ titre, chemin, children }: { titre: string; chemin: string; children: (d: DonneesDesDons) => ReactNode }) => (
  <CadreFinances titre={titre} chemin={chemin} ouvert={peutVoirDons}>{(f) => <Charger f={f}>{children}</Charger>}</CadreFinances>
);

function Charger({ f, children }: { f: Finances; children: (d: DonneesDesDons) => ReactNode }) {
  const { utilisateur: u } = useMagasin();
  const d = useDons(peutVoirDons(u));
  const { liste: projets } = useListe<Projet>("projets");
  if (!d || !projets) return <p role="status">Chargement des dons…</p>;
  const annules = new Set(f.decisions_finances.filter((x) => x.approuve).map((x) => x.id));
  return children({
    f, ...d, projets, annules,
    emplois: emploiDesDons(d.dons, annules, f.ecritures, new Set(f.annulees.keys())),
    nomDuProjet: (x) => (x.projetId ? projets.find((p) => p.id === x.projetId)?.nom ?? "Projet supprimé" : "Non réservé"),
  });
}

export const bilan = (d: Pick<DonneesDesDons, "annules" | "emplois">, dons: Don[], annee = "") => bilanDesDons(dons, d.annules, d.emplois, annee);
