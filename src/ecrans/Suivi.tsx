import { Lien } from "../composants/Route";
import { etatActe, type Acte, type ValidationActe } from "../domaine/conseil";
import { observationsOuvertes, type Controle } from "../domaine/controle";
import { etatActivite, type Activite, type Projet, type ValidationActivite } from "../domaine/projets";
import { peutVoirActes, peutVoirBeneficiaires, peutVoirChiffresSociaux, peutVoirControle } from "../domaine/roles";
import type { Accompagnement, Formation, StatistiquesSociales, ValidationSociale } from "../domaine/social";
import { useListe } from "../donnees/administration";
import { useMagasin } from "../donnees/magasin";

/** Projets, bénéficiaires, conseil et contrôle sur le tableau de bord. Des nombres seulement. */
export function Suivi({ controles, jour }: { controles: Controle[]; jour: string }) {
  const { utilisateur: u } = useMagasin();
  const social = peutVoirBeneficiaires(u);
  const actesLus = peutVoirActes(u);
  const { liste: projets = [] } = useListe<Projet>("projets");
  const { liste: activites = [] } = useListe<Activite>("activites");
  const { liste: validations = [] } = useListe<ValidationActivite>("validations_activites");
  const { liste: accompagnements = [] } = useListe<Accompagnement>(social ? "accompagnements" : null);
  const { liste: formations = [] } = useListe<Formation>(social ? "formations" : null);
  const { liste: sociales = [] } = useListe<ValidationSociale>(social ? "validations_sociales" : null);
  const { liste: statistiques = [] } = useListe<StatistiquesSociales>(peutVoirChiffresSociaux(u) ? "statistiques_sociales" : null);
  const { liste: actes = [] } = useListe<Acte>(actesLus ? "actes" : null);
  const { liste: valides = [] } = useListe<ValidationActe>(actesLus ? "validations_actes" : null);
  const attend = (liste: { id: string; rang: number }[], v: { id: string; valide: boolean; rang: number }[]) => liste.filter((x) => etatActivite(x, v.find((y) => y.id === x.id)) === "a_valider").length;
  const s = statistiques.find((x) => x.annee === Number(jour.slice(0, 4)));
  const lignes: [string, number, string][] = [
    ["Projets en cours", projets.filter((p) => p.etat === "en_cours").length, "/projets"],
    ["Activités de projet à valider", attend(activites, validations), "/projets"],
    ...(social ? [["Accompagnements à valider", attend(accompagnements, sociales), "/beneficiaires/accompagnement"], ["Formations à valider", attend(formations, sociales), "/beneficiaires/formations"]] as [string, number, string][] : []),
    ...(s ? [["Bénéficiaires suivis", s.personnes + s.enfants + s.familles, "/beneficiaires"]] as [string, number, string][] : []),
    ...(actesLus ? [["Décisions stratégiques à valider", actes.filter((a) => etatActe(a, valides.find((v) => v.id === a.id)) === "a_valider").length, "/conseil/decisions"]] as [string, number, string][] : []),
    ...(peutVoirControle(u) ? [["Observations du Trésorier", observationsOuvertes(controles), "/controle"]] as [string, number, string][] : []),
  ];
  return (
    <section className="col">
      <h2>Programmes et conseil</h2>
      <div className="card" style={{ gap: 2 }}>{lignes.map(([nom, n, a]) => <div className="dl" key={nom}><span>{nom}</span><span className="num"><Lien a={a} titre={`${nom} : ${n}`}>{n}</Lien></span></div>)}</div>
    </section>
  );
}
