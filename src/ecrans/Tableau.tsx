import { useMemo, useState } from "react";
import { Barres } from "../composants/Barres";
import { Coquille } from "../composants/Coquille";
import { Lien } from "../composants/Route";
import { budgetApprouve, comparerBudget } from "../domaine/budget";
import { deviseDuCompte, estSpecial, nomDuCompte } from "../domaine/comptes";
import { etatDuCompte, virementsEnAttente } from "../domaine/comptes-speciaux";
import { statutDeCotisation } from "../domaine/cotisant";
import { aujourdhui, formatInstant, moisDe, nomLong } from "../domaine/mois";
import { formatMontant, formatUsd } from "../domaine/montants";
import { ligneDeCotisation } from "../domaine/retards";
import { partieDuTableau, peutVoirCartes, peutVoirSouches } from "../domaine/roles";
import { lireSouches } from "../domaine/souches";
import { aControler, evolution, tableauDeLArgent, tableauDesCotisations, tableauDesMembres } from "../domaine/tableau";
import { useMagasin } from "../donnees/magasin";
import { useFinances } from "../donnees/suivi";
import { Suivi } from "./Suivi";
import { comptesActifs, depensesEtats, type Finances } from "./finances/commun";

export function Tableau() {
  const d = useMagasin();
  const partie = partieDuTableau(d.utilisateur);
  const f = useFinances(partie === "tout");
  const jour = aujourdhui();
  const mois = moisDe(jour);
  const lignes = useMemo(() => d.membres.map((m) => { const e = d.etat(m); return ligneDeCotisation(m, e, statutDeCotisation(m, e, mois), d.categorieDe(m), mois); }), [d, mois]);

  return (
    <Coquille titre="Tableau de bord" chemin="/tableau">
      {!partie ? <div className="card">Votre rôle ne donne pas accès à cet écran.</div> : (
        <>
          <div className="al info">{d.derniereSynchro ? `Dernière synchronisation : ${formatInstant(d.derniereSynchro)}.` : "Cet appareil n'a pas encore été synchronisé."} Les saisies faites hors ligne sur un autre appareil et pas encore envoyées n'y figurent pas.</div>
          <Membres lignes={lignes} jour={jour} />
          {partie === "tout" && (
            <>
              <Cotisations lignes={lignes} jour={jour} />
              {f ? <><Argent f={f} lignes={lignes} jour={jour} /><Suivi controles={f.controles} jour={jour} /></> : <p role="status">Chargement des finances…</p>}
            </>
          )}
        </>
      )}
    </Coquille>
  );
}

type Lignes = ReturnType<typeof ligneDeCotisation>[];
const minuscule = (t: string) => t.toLowerCase();
const Chiffre = ({ nom, valeur, couleur }: { nom: string; valeur: string | number; couleur?: string }) => <div><span className="note">{nom}</span><div className="big num" style={{ color: couleur }}>{valeur}</div></div>;
const Ligne = ({ nom, valeur }: { nom: string; valeur: string | number }) => <div className="dl"><span>{nom}</span><span className="num">{valeur}</span></div>;

function Membres({ lignes, jour }: { lignes: Lignes; jour: string }) {
  const t = tableauDesMembres(lignes, jour);
  const points = evolution({ lignes, livre: [] }, moisDe(jour));
  return (
    <section className="col">
      <h2>Membres</h2>
      <div className="kpi">
        <Chiffre nom="Total" valeur={lignes.length} />
        <Chiffre nom={`Nouveaux en ${minuscule(nomLong(moisDe(jour)).split(" ")[0]!)}`} valeur={t.adhesionsDuMois} />
        <Chiffre nom={`Nouveaux en ${jour.slice(0, 4)}`} valeur={t.adhesionsDeLAnnee} />
      </div>
      <div className="g2 large">
        <div className="card" style={{ gap: 2 }}><h3>Par catégorie</h3>{t.parCategorie.map((x) => <Ligne key={x.nom} nom={x.nom} valeur={x.n} />)}<p className="note">Membres actifs.</p></div>
        <div className="card" style={{ gap: 2 }}>
          <h3>Par situation</h3>
          <Ligne nom="Actifs" valeur={t.parStatut.actif - t.exemptes} /><Ligne nom="Suspendus" valeur={t.parStatut.suspendu} /><Ligne nom="Sortis" valeur={t.parStatut.sorti} /><Ligne nom="Exemptés" valeur={t.exemptes} />
        </div>
      </div>
      <div className="card"><h3>Membres inscrits, fin de mois</h3><Barres mois={points.map((p) => p.mois)} series={[{ nom: "Membres", couleur: "#083a4c", valeurs: points.map((p) => p.inscrits) }]} titre={`Nombre de membres à la fin de chaque mois, jusqu'en ${minuscule(nomLong(moisDe(jour)))}`} /></div>
    </section>
  );
}

function Cotisations({ lignes, jour }: { lignes: Lignes; jour: string }) {
  const { versements, annules } = useMagasin();
  const t = tableauDesCotisations(lignes, versements, annules, jour);
  const part = t.mois.attenduCents ? Math.round((t.mois.encaisseCents / t.mois.attenduCents) * 100) : null;
  return (
    <section className="col">
      <h2>Cotisations, {minuscule(nomLong(moisDe(jour)))}</h2>
      <div className="kpi">
        <Chiffre nom="Attendu" valeur={formatUsd(t.mois.attenduCents)} />
        <div>
          <span className="note">Encaissé</span><div className="big num">{formatUsd(t.mois.encaisseCents)}</div>
          {part !== null && <><div className="bar" role="img" aria-label={`${part} %`}><i style={{ width: `${Math.min(100, part)}%` }} /></div><span className="note">{part} % de l'attendu</span></>}
        </div>
        <Chiffre nom="À jour" valeur={t.aJour} couleur="#135c22" />
        <Chiffre nom="Partiels" valeur={t.partiels} couleur="#6b4700" />
        <Chiffre nom="En retard" valeur={t.enRetard} couleur="#8f1f14" />
        <Chiffre nom="Arriérés des années passées" valeur={formatUsd(t.arrieresCents)} />
      </div>
    </section>
  );
}

function Argent({ f, lignes, jour }: { f: Finances; lignes: Lignes; jour: string }) {
  const d = useMagasin();
  const u = d.utilisateur;
  const [chiffres, setChiffres] = useState(false);
  const annee = jour.slice(0, 4);
  const nomDuMois = nomLong(moisDe(jour)).split(" ")[0]!;
  const t = tableauDeLArgent(f.livre.lignes, f.comptes, jour);
  const comptes = [...comptesActifs(f), ...f.comptes.filter((c) => estSpecial(c.id) && (c.actif || t.soldes[c.id])).map((c) => c.id)];
  const total = (devise: "USD" | "CDF") => formatMontant(comptes.filter((c) => deviseDuCompte(c) === devise).reduce((s, c) => s + t.soldes[c], 0), devise);
  const points = evolution({ lignes, livre: f.livre.lignes }, moisDe(jour));
  const controle = aControler({ souches: lireSouches(d), cartes: d.cartes_membres, cartesValidees: d.validations_cartes, depenses: depensesEtats(f).map((x) => x.etat) });
  const budget = comparerBudget(budgetApprouve(Number(annee), f.decisions_budgets), f.livre.lignes, f.rubriques, Number(annee));
  const souches = peutVoirSouches(u) && "/souches";
  const aFaire: [string, number, string | false][] = [
    ["Souches à vérifier", controle.souchesAVerifier, souches], ["Souches manquantes", controle.souchesManquantes, souches], ["Écarts de souche", controle.ecarts, souches],
    ["Cartes à valider", controle.cartesAValider, peutVoirCartes(u) && "/cartes"], ["Dépenses à approuver", controle.depensesAApprouver, "/finances/approbations"],
    ["Comptes spéciaux et virements à approuver", f.comptes_speciaux.filter((c) => etatDuCompte(c, f.decisions_comptes) === "attente").length + virementsEnAttente(f.virements, f.decisions_virements).length, "/finances/comptes"], ["Dépenses rejetées à régulariser", controle.depensesARegulariser, "/finances/approbations"],
  ];

  return (
    <>
      <section className="col">
        <h2>Argent</h2>
        <div className="card" style={{ gap: 0 }}>
          <div className="tableau-argent num">
            <span /><b>Recettes</b><b>Dépenses</b>
            {([["Aujourd'hui", t.jour], [nomDuMois, t.mois], [`Année ${annee}`, t.annee]] as const).map(([nom, x]) => [<span key={nom}>{nom}</span>, <span key={`${nom}r`}>{formatUsd(x.recettes.cents)}</span>, <span key={`${nom}d`}>{formatUsd(x.depenses.cents)}</span>])}
          </div>
          <p className="note">Équivalents en dollars au taux saisi sur chaque opération.</p>
        </div>
        <div className="card" style={{ gap: 2 }}>
          <h3>Solde de chaque caisse</h3>
          {comptes.map((c) => <Ligne key={c} nom={nomDuCompte(c)} valeur={formatMontant(t.soldes[c], deviseDuCompte(c))} />)}
          <p className="note">Total : {total("USD")} et {total("CDF")}. Les deux devises ne sont pas additionnées.</p>
        </div>
        <div className="card">
          <h3>Recettes et dépenses par mois ($)</h3>
          <div className="leg"><span><i style={{ background: "#083a4c" }} />Recettes</span><span><i style={{ background: "#c06a00" }} />Dépenses</span></div>
          <Barres mois={points.map((p) => p.mois)} unite=" $" titre="Recettes et dépenses de chacun des douze derniers mois, en dollars" series={[{ nom: "Recettes", couleur: "#083a4c", valeurs: points.map((p) => p.recettesCents / 100) }, { nom: "Dépenses", couleur: "#c06a00", valeurs: points.map((p) => p.depensesCents / 100) }]} />
          <button type="button" className="chip" style={{ alignSelf: "flex-start" }} aria-expanded={chiffres} onClick={() => setChiffres(!chiffres)}>{chiffres ? "Masquer les chiffres" : "Afficher les chiffres"}</button>
          {chiffres && <div>{points.map((p) => <Ligne key={p.mois} nom={nomLong(p.mois)} valeur={`${formatUsd(p.recettesCents)} reçus · ${formatUsd(p.depensesCents)} dépensés`} />)}</div>}
        </div>
      </section>
      {u.role === "ca_lecture" && (
        <div className="card" style={{ gap: 2 }}>
          <h3>Rémunérations</h3>
          <Ligne nom={`Total payé en ${minuscule(nomDuMois)}`} valeur={formatUsd(t.remunerationsDuMoisCents)} />
          <Ligne nom={`Total ${annee}`} valeur={formatUsd(t.remunerationsCents)} />
          <p className="note">Le détail par agent n'est pas affiché au conseil d'administration.</p>
        </div>
      )}
      <section className="col">
        <h2>Budget {annee}</h2>
        <div className="card">
          {(["recette", "depense"] as const).map((sens) => {
            const l = budget.filter((x) => x.sens === sens);
            const [fait, prevu] = [l.reduce((s, x) => s + x.realise, 0), l.reduce((s, x) => s + x.prevu, 0)];
            const trop = sens === "depense" && fait > prevu;
            return (
              <div className="col" style={{ gap: 3 }} key={sens}>
                <div className="mt"><span>{sens === "recette" ? "Recettes" : "Dépenses"}</span><span className="num">{prevu ? `${formatUsd(fait)} sur ${formatUsd(prevu)}` : `${formatUsd(fait)}, non prévu`}</span></div>
                {prevu > 0 && <div className={`bar ${trop ? "bad" : ""}`}><i style={{ width: `${Math.max(0, Math.min(100, (fait / prevu) * 100))}%` }} /></div>}
              </div>
            );
          })}
          <Lien a="/finances/budget">Voir par rubrique</Lien>
        </div>
      </section>
      <section className="col">
        <h2>Contrôle</h2>
        <div className="card" style={{ gap: 2 }}>
          {aFaire.map(([nom, n, a]) => <div className="dl" key={nom}><span>{nom}</span><span className="num">{a ? <Lien a={a} titre={`${nom} : ${n}`}>{n}</Lien> : n}</span></div>)}
        </div>
      </section>
    </>
  );
}
