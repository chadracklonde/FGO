import { useEffect, useMemo, useRef, useState } from "react";
import { lireRecus } from "../domaine/annulations";
import { etatDeCarte } from "../domaine/carte";
import { chercher, listesPour, tropCourt, type Groupe } from "../domaine/recherche-unique";
import { LIBELLES } from "../domaine/roles";
import { useMagasin } from "../donnees/magasin";
import { useListesCherchees } from "../donnees/recherche";
import { fermerRecherche, lancerRecherche, Lien } from "./Route";

/** La recherche part à la validation, jamais pendant la frappe. */
export function BarreDeRecherche({ depart }: { depart: string }) {
  const [q, setQ] = useState(depart);
  return (
    <form className="barre-cherche" role="search" onSubmit={(e) => { e.preventDefault(); lancerRecherche(q.trim()); }}>
      <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Rechercher un nom ou un numéro" placeholder="Nom ou numéro" value={q} onChange={(e) => setQ(e.target.value)} />
      <button type="submit" className="btn">Chercher</button>
    </form>
  );
}

const PAR_GROUPE = 10;

export function Resultats({ texte }: { texte: string }) {
  const d = useMagasin();
  const { utilisateur: u, enLigne } = d;
  const court = tropCourt(texte);
  const { listes, enCours, sansReponse, incomplet } = useListesCherchees(listesPour(u, texte), enLigne);
  const recus = useMemo(() => lireRecus(d), [d]);
  const groupes = useMemo(() => chercher(u, texte, {
    membres: d.membres, recus, categorieDe: d.categorieDe,
    carteDe: (m) => { const c = d.carteActive(m); return c && { code: c.code, etat: etatDeCarte(c.code, d) }; },
  }, listes), [u, texte, d, recus, listes]);
  const total = groupes.reduce((t, g) => t + g.resultats.length, 0);
  const attente = !court && (enCours || !d.charge);
  const local = !court && (!enLigne || sansReponse);
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus({ preventScroll: true }), [texte]);

  return (
    <main className="contenu" tabIndex={-1}>
      {local && <div className="al warn" role="status">{enLigne ? "Le serveur ne répond pas." : "Hors connexion."} La recherche porte sur ce qui est déjà enregistré sur cet appareil ; une saisie récente d'un autre appareil peut manquer.</div>}
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
        <h2 ref={titre} tabIndex={-1} aria-live="polite" className="entete-recherche">{court ? "Recherche" : attente && !total ? "Recherche en cours…" : `${total} résultat${total > 1 ? "s" : ""} pour « ${texte} »`}</h2>
        <button type="button" className="chip" onClick={fermerRecherche}>Fermer</button>
      </div>
      {court && (
        <div className="card">
          <p>Tapez au moins deux caractères, puis Chercher.</p>
          <p className="note">Nom d'une personne, d'un projet ou d'un bien, ou numéro : membre ou carte, reçu, don (DON-), bien (INV-), agent (AG-). Un membre se trouve aussi par son téléphone.</p>
        </div>
      )}
      {!court && !attente && !total && (
        <div className="card">
          <strong>Aucun résultat</strong>
          <p>Vérifiez l'orthographe ou le numéro. La recherche ne montre que ce que votre profil peut lire.</p>
          {local && <p className="note">{enLigne ? "Le serveur ne répond pas : réessayez plus tard." : "Vous êtes hors connexion : réessayez une fois en ligne."}</p>}
        </div>
      )}
      {groupes.map((g) => <CarteDuGroupe key={`${g.genre} ${texte}`} g={g} />)}
      {attente && total > 0 && <p className="note" role="status">La recherche continue dans les autres listes…</p>}
      {incomplet && <div className="al warn">Une liste n'a pas pu être lue : il peut manquer des résultats.</div>}
      <p className="note">Profil : {LIBELLES[u.role]}. Les dossiers sensibles des enfants et des familles ne sont jamais cherchés.</p>
    </main>
  );
}

function CarteDuGroupe({ g }: { g: Groupe }) {
  const [tout, setTout] = useState(false);
  const reste = g.resultats.length - PAR_GROUPE;
  return (
    <section className="card" style={{ gap: 0 }} aria-label={g.nom}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}><h3>{g.nom}</h3><span className="tag">{g.resultats.length}</span></div>
      {(tout ? g.resultats : g.resultats.slice(0, PAR_GROUPE)).map((r) => <Lien key={r.id} a={r.a} className="res"><strong>{r.titre}</strong><span className="note">{r.detail}</span></Lien>)}
      {!tout && reste > 0 && <button type="button" className="btn s" style={{ marginTop: 10 }} onClick={() => setTout(true)}>Afficher la suite ({reste})</button>}
    </section>
  );
}
