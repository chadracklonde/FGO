import { useEffect, useRef, type ReactNode } from "react";
import { aujourdhui } from "../../domaine/mois";
import { peutVoirBeneficiaires, peutVoirChiffresSociaux, peutVoirDossiersSensibles, type Utilisateur } from "../../domaine/roles";
import { sansLesRenvoyees, statistiquesSociales, type Accompagnement, type Aide, type AssociationFeminine, type Beneficiaire, type DossierSensible, type Formation, type StatistiquesSociales, type ValidationSociale } from "../../domaine/social";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { publierStatistiques } from "../../donnees/social";
import { Cadre } from "../modules/commun";

export interface Social {
  beneficiaires: Beneficiaire[];
  associations: AssociationFeminine[];
  aides: Aide[];
  accompagnements: Accompagnement[];
  formations: Formation[];
  validations: ValidationSociale[];
  /** `null` pour qui n'a pas le droit de les lire : rien n'est demandé au serveur. */
  dossiers: DossierSensible[] | null;
  statistiques: (StatistiquesSociales & { id: string })[];
}

function useSocial(u: Utilisateur): Social | null {
  const noms = peutVoirBeneficiaires(u);
  const sensible = peutVoirDossiersSensibles(u);
  const { liste: statistiques } = useListe<StatistiquesSociales & { id: string }>(peutVoirChiffresSociaux(u) ? "statistiques_sociales" : null);
  const { liste: beneficiaires } = useListe<Beneficiaire>(noms ? "beneficiaires" : null);
  const { liste: associations } = useListe<AssociationFeminine>(noms ? "associations_feminines" : null);
  const { liste: aides } = useListe<Aide>(noms ? "aides" : null);
  const { liste: accompagnements } = useListe<Accompagnement>(noms ? "accompagnements" : null);
  const { liste: formations } = useListe<Formation>(noms ? "formations" : null);
  const { liste: validations } = useListe<ValidationSociale>(noms ? "validations_sociales" : null);
  const { liste: dossiers } = useListe<DossierSensible>(sensible ? "dossiers_sensibles" : null);
  if (!statistiques) return null;
  if (!noms) return { beneficiaires: [], associations: [], aides: [], accompagnements: [], formations: [], validations: [], dossiers: null, statistiques };
  return beneficiaires && associations && aides && accompagnements && formations && validations && (dossiers || !sensible)
    ? { beneficiaires, associations, aides, accompagnements, formations, validations, dossiers: dossiers ?? null, statistiques } : null;
}

/** Données comptées : sans les activités renvoyées. */
export const donneesComptees = (d: Social) => ({ ...d, dossiers: d.dossiers ?? [], accompagnements: sansLesRenvoyees(d.accompagnements, d.validations), formations: sansLesRenvoyees(d.formations, d.validations) });

const CHAMPS = ["personnes", "associations", "aides", "enfants", "familles", "dossiersOuverts", "femmesAccompagnees", "femmesFormees", "hommesFormes"] as const;
const empreinte = (s: StatistiquesSociales | undefined) => s && CHAMPS.map((k) => s[k]).join("_");

/** Le Président lit des totaux. L'application de la chargée genre ou du Directeur exécutif les recopie quand ils changent. */
function usePublication(d: Social | null, enLigne: boolean) {
  const envoyee = useRef("");
  useEffect(() => {
    if (!d?.dossiers || !enLigne) return;
    const s = statistiquesSociales(donneesComptees(d), Number(aujourdhui().slice(0, 4)));
    const nouvelle = `${s.annee}_${empreinte(s)}`;
    if (envoyee.current === nouvelle || empreinte(d.statistiques.find((x) => x.annee === s.annee)) === empreinte(s)) return;
    envoyee.current = nouvelle;
    publierStatistiques(s).catch(() => { envoyee.current = ""; });
  }, [d, enLigne]);
}

export function CadreSocial({ titre, chemin, ouvert = peutVoirBeneficiaires, children }: { titre: string; chemin: string; ouvert?: (u: Utilisateur) => boolean; children: (d: Social) => ReactNode }) {
  const { utilisateur: u, enLigne } = useMagasin();
  const d = useSocial(u);
  usePublication(d, enLigne);
  return <Cadre titre={titre} chemin={chemin} ouvert={ouvert(u)} donnees={d}>{children}</Cadre>;
}

/** Totaux de l'année : calculés sur place pour qui lit tout, sinon ceux qui ont été recopiés. */
export const totaux = (d: Social, annee: number): StatistiquesSociales | undefined => (d.dossiers ? statistiquesSociales(donneesComptees(d), annee) : d.statistiques.find((x) => x.annee === annee));
