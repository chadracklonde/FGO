import { collection, doc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import type { ActionPermise, Delegation, Qualite, SaisieDelegation } from "../domaine/circuit";
import type { CibleDeControle } from "../domaine/controle";
import { formatDate } from "../domaine/mois";
import type { Utilisateur } from "../domaine/roles";
import { parPaquets } from "../domaine/suppression";
import { assistanceDe, auNom } from "./assistance";
import { ecrireEnLigne, envoyerLot } from "./envoi";
import { db } from "./firebase";
import { signaler, type TypeDeSignal } from "./signaux";

/** Les demandes qui suivent le circuit d'approbation, et leurs documents. */
const CIRCUITS = {
  depenses: { avis: "avis_depenses", oui: "decisions_depenses", non: "decisions_depenses", signal: "avis_depense", aPayer: "depense_a_payer", nom: "dépense" },
  paies: { avis: "avis_paies", oui: "approbations_paies", non: "refus_paies", signal: "avis_paie", aPayer: "paie_a_payer", nom: "paie" },
  demandes_financement: { avis: "avis_financements", oui: "decisions_financements", non: "decisions_financements", signal: "avis_financement", aPayer: null, nom: "demande de financement" },
  sorties: { avis: "avis_sorties", oui: "decisions_sorties", non: "decisions_sorties", signal: "avis_sortie", aPayer: null, nom: "sortie de bien" },
  // Le Directeur exécutif décide seul : pas d'avis transmis au Président.
  comptes_speciaux: { avis: null, oui: "decisions_comptes", non: "decisions_comptes", signal: null, aPayer: null, nom: "ouverture de compte" },
  virements: { avis: null, oui: "decisions_virements", non: "decisions_virements", signal: null, aPayer: null, nom: "demande de virement" },
} as const satisfies Record<string, { avis: string | null; oui: string; non: string; signal: TypeDeSignal | null; aPayer: TypeDeSignal | null; nom: string }>;

/** `nom` : « dépense E-000001 », affiché dans la liste des envois. `auteur` : qui a saisi la demande. */
export interface ObjetDuCircuit {
  genre: keyof typeof CIRCUITS;
  id: string;
  nom: string;
  auteur: string;
  /** Ce que l'approbation exécute, dans le même envoi. */
  executer?: (lot: WriteBatch) => void;
}

const signature = (u: Utilisateur, qualite: Qualite) => ({ qualite, par: u.uid, parNom: auNom(u).nom, le: serverTimestamp() });

/** Le Directeur exécutif donne son avis : la demande passe au Président. */
export function donnerAvis(u: Utilisateur, o: ObjetDuCircuit, favorable: boolean, motif: string, qualite: Qualite): void {
  const c = CIRCUITS[o.genre];
  if (!c.avis) return;
  void envoyerLot({ uid: u.uid, action: `${c.nom} transmise au Président`, objet: `${o.genre}/${o.id}`, resume: `Avis sur la ${o.nom}`, saisiePar: o.auteur }, (lot, lien) =>
    lot.set(doc(db, c.avis, o.id), { favorable, motif: motif.trim(), ...signature(u, qualite), ...lien }));
  signaler(u.uid, c.signal, o.id);
}

/** Décision de l'autorité compétente. Un rejet demande un motif. */
export function decider(u: Utilisateur, o: ObjetDuCircuit, approuve: boolean, motif: string, a: Pick<ActionPermise, "qualite" | "delegation">): void {
  const c = CIRCUITS[o.genre];
  void envoyerLot({ uid: u.uid, action: `${c.nom} ${approuve ? "approuvée" : "rejetée"}`, objet: `${o.genre}/${o.id}`, resume: `${approuve ? "Approbation" : "Rejet"} de la ${o.nom}`, saisiePar: o.auteur }, (lot, lien) => {
    lot.set(doc(db, approuve ? c.oui : c.non, o.id), { approuve, motif: motif.trim(), ...signature(u, a.qualite), ...(a.delegation ? { delegation: a.delegation } : {}), ...lien });
    if (approuve) o.executer?.(lot);
  });
  if (approuve && c.aPayer) signaler(u.uid, c.aPayer, o.id);
}

/** Délégation expresse du Président au secrétaire général. La saisie a été contrôlée par `controlerDelegation`. */
export function accorderDelegation(u: Utilisateur, s: SaisieDelegation, pourNom: string): Promise<void> {
  const d = doc(collection(db, "delegations"));
  return ecrireEnLigne({ uid: u.uid, action: "délégation accordée", objet: `delegations/${d.id}`, detail: `Du ${formatDate(s.de)} au ${formatDate(s.a)}` }, (lot, lien) =>
    lot.set(d, {
      pour: s.pour, pourNom, prerogatives: s.prerogatives, plafondCents: s.plafondCents, de: s.de, a: s.a, motif: s.motif.trim(), par: u.uid, parNom: auNom(u).nom,
      // « pour » nomme ici le délégataire : la personne assistée va dans « president ».
      president: assistanceDe(u.uid)?.pour.uid ?? u.uid, ...(lien.assistance ? { assistance: lien.assistance } : {}), le: serverTimestamp(), retireeLe: null,
    }));
}

export const retirerDelegation = (uid: string, d: Pick<Delegation, "id">): Promise<void> =>
  ecrireEnLigne({ uid, action: "délégation retirée", objet: `delegations/${d.id}` }, (lot) => lot.update(doc(db, "delegations", d.id), { retireeLe: serverTimestamp() }));

/** Les règles limitent le nombre de documents lus par lot. */
const CIBLES_PAR_LOT = 10;

/** Marque du Trésorier général sur une ou plusieurs opérations. Elle ne bloque rien. */
export function marquerControle(u: Utilisateur, cibles: { cible: CibleDeControle; objet: string }[], verifie: boolean, observation: string): void {
  for (const paquet of parPaquets(cibles, CIBLES_PAR_LOT)) {
    const [premiere] = paquet;
    void envoyerLot({ uid: u.uid, action: verifie ? "opération vérifiée" : "observation du trésorier", objet: `${premiere!.cible}/${premiere!.objet}`, resume: verifie ? "Vérification" : "Observation" }, (lot, lien) =>
      paquet.forEach((c) => lot.set(doc(collection(db, "controles")), { ...c, verifie, observation: observation.trim(), par: u.uid, parNom: auNom(u).nom, le: serverTimestamp(), ...lien })));
  }
}
