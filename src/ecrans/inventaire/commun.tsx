import { useState, type ReactNode } from "react";
import { ETATS_DE_SITUATION, type Situation } from "../../domaine/inventaire";
import { peutVoirInventaire } from "../../domaine/roles";
import { useMagasin } from "../../donnees/magasin";
import { useInventaire } from "../../donnees/suivi";
import { Cadre } from "../modules/commun";

export type Parc = NonNullable<ReturnType<typeof useInventaire>>;

export function CadreInventaire({ titre, chemin, children }: { titre: string; chemin: string; children: (d: Parc) => ReactNode }) {
  const { utilisateur: u } = useMagasin();
  const ouvert = peutVoirInventaire(u);
  return <Cadre titre={titre} chemin={chemin} ouvert={ouvert} donnees={useInventaire(ouvert)}>{children}</Cadre>;
}

let retenus: string[] = [];
/** Biens cochés pour les étiquettes : la liste et l'écran des étiquettes gardent le même choix tant que l'application reste ouverte. */
export function useBiensCoches(depart: string[] | null = null): [string[], (x: string[]) => void] {
  const [coches, setCoches] = useState(depart ?? retenus);
  return [coches, (x) => { retenus = x; setCoches(x); }];
}

const CLASSES: Record<Situation["etat"], string> = { service: "ok", demandee: "warn", sorti: "", annule: "bad" };
export const EtatDuBien = ({ s }: { s: Situation }) => <span className={`tag ${CLASSES[s.etat]}`}>{ETATS_DE_SITUATION[s.etat]}</span>;
