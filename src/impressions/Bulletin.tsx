import { STATUTS_AGENT, type Agent, numeroDAgent } from "../domaine/agents";
import type { Association } from "../domaine/association";
import type { Ecriture } from "../domaine/livre";
import { formatDate, nomLong } from "../domaine/mois";
import { formatMontant } from "../domaine/montants";
import { bulletin, type ElementDePaie, type Paie } from "../domaine/paie";
import type { Devise } from "../domaine/types";
import { LigneA4, PageA4, Signatures } from "./A4";

const MODES = { caisse: "en espèces", banque: "par la banque", mobile: "par monnaie mobile" };

/** Bulletin d'un salarié, ou reçu d'indemnité d'une autre personne. */
export function BulletinImprime({ association: a, agent, paie, paiements, restes, affiliation, provisoire }: {
  association: Association; agent: Agent; paie: Paie; paiements: Ecriture[]; restes: Record<Devise, number>; affiliation: string; provisoire: boolean;
}) {
  const b = bulletin(paie, agent.id)!;
  const salarie = agent.statut === "salarie";
  const devises = (["USD", "CDF"] as const).filter((d) => [...b.gains, ...b.retenues].some((e) => e.devise === d));
  const texte = (t: Record<Devise, number>, ds: readonly Devise[] = devises) => ds.map((d) => formatMontant(t[d], d)).join(" et ");
  const total = (l: ElementDePaie[]) => l.reduce((t, e) => ({ ...t, [e.devise]: t[e.devise] + e.montant }), { USD: 0, CDF: 0 });
  const reste = (["USD", "CDF"] as const).filter((d) => restes[d]);
  const siens = paiements.filter((e) => b.net[e.devise]);
  const nommer = (e: ElementDePaie) => (e.nature === "salaire" ? (salarie ? "Salaire de base" : "Indemnité du mois") : e.nature === "avance" ? "Avance remboursée" : e.libelle);
  const principales: ElementDePaie[] = ["IRPP", "CNSS"].flatMap((n) => (salarie && !b.retenues.some((e) => e.libelle === n) ? [{ nature: "retenue" as const, libelle: n, montant: 0, devise: devises[0]! }] : []));
  return (
    <PageA4 association={a} titre={salarie ? "BULLETIN DE PAIE" : "REÇU D'INDEMNITÉ"} sousTitre={`N° P-${paie.mois}-${numeroDAgent(b.matricule)}${paie.rang > 1 ? `-${paie.rang}` : ""} · ${nomLong(paie.mois)}`}
      {...(provisoire && salarie && { provisoire: "MODÈLE PROVISOIRE" })}
      pied={<><p>Fait à {a.lieu}.</p><Signatures titres={["Signature de l'agent", "Pour la Direction Exécutive"]} /></>}>
      <LigneA4 fort nom="Noms" valeur={b.nom} />
      <LigneA4 nom="Matricule" valeur={numeroDAgent(b.matricule)} />
      <LigneA4 nom="Fonction" valeur={b.fonction} />
      <LigneA4 nom="Statut" valeur={STATUTS_AGENT[agent.statut]} />
      {salarie && affiliation && <LigneA4 nom="Numéro de l'employeur à la sécurité sociale" valeur={affiliation} />}
      <h2>Gains</h2>
      {b.gains.map((e, i) => <LigneA4 key={i} nom={nommer(e)} valeur={formatMontant(e.montant, e.devise)} />)}
      <LigneA4 fort nom="Total des gains" valeur={texte(total(b.gains))} />
      <h2>Retenues</h2>
      {[...b.retenues, ...principales].map((e, i) => <LigneA4 key={i} nom={e.libelle === "CNSS" ? "CNSS, part du salarié" : nommer(e)} valeur={formatMontant(e.montant, e.devise)} />)}
      <LigneA4 fort nom="Total des retenues" valeur={texte(total(b.retenues))} />
      <div className="net"><span>Net payé</span><span className="num">{texte(b.net)}</span></div>
      <p>{siens.length ? siens.map((e) => `Payé le ${formatDate(e.date)} · ${MODES[e.compte.split("_")[0] as keyof typeof MODES]}`).join(", ") : "Pas encore payé"}. Reste à rembourser sur les avances : {texte(restes, reste.length ? reste : [devises[0]!])}.</p>
    </PageA4>
  );
}
