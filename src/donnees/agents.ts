import { doc, getDoc, serverTimestamp, type WriteBatch } from "firebase/firestore";
import { ajouterConditions, type Agent, type Conditions, type Conge, type FicheAgent } from "../domaine/agents";
import type { Utilisateur } from "../domaine/roles";
import { prochainNumero } from "./appareil";
import { ecrireEnLigne, envoyerLot, nouvelId } from "./envoi";
import { db } from "./firebase";

const poserImage = (lot: WriteBatch, collection: "photos_agents" | "contrats", agentId: string, image: string) => lot.set(doc(db, collection, agentId), { image });

/** La fiche et ses images partent ensemble. Les conditions de paie sont dans un document à part. */
export function creerAgent(u: Utilisateur, f: FicheAgent, o: { photo: string | null; contrat: string | null; conditions: Conditions | null }): Agent {
  const id = nouvelId();
  let a!: Agent;
  const trace = { uid: u.uid, action: "agent créé", objet: `agents/${id}`, resume: "", donnees: f, image: o.photo };
  void envoyerLot(trace, (lot) => {
    const matricule = prochainNumero(lot, u.uid, "agent", id);
    trace.resume = `Agent ${matricule}`;
    a = { id, matricule, ...f, creePar: u.uid };
    const { id: _, ...champs } = a;
    lot.set(doc(db, "agents", id), champs);
    if (o.photo) poserImage(lot, "photos_agents", id, o.photo);
    if (o.contrat) poserImage(lot, "contrats", id, o.contrat);
    if (o.conditions) lot.set(doc(db, "remunerations", id), { conditions: [o.conditions] });
  });
  return a;
}

/** Écrit seulement les champs changés ; le journal garde les anciennes valeurs. */
export function modifierAgent(u: Utilisateur, avant: Agent, champs: Partial<FicheAgent>, images: { photo?: string; contrat?: string } = {}): void {
  const change = (Object.keys(champs) as (keyof FicheAgent)[]).filter((k) => champs[k] !== avant[k]);
  if (!change.length && !images.photo && !images.contrat) return;
  void envoyerLot(
    { uid: u.uid, action: "agent modifié", objet: `agents/${avant.id}`, resume: `Modification de l'agent ${avant.matricule}`, ...(change.length && { avant: Object.fromEntries(change.map((k) => [k, avant[k]])) }) },
    (lot) => {
      if (change.length) lot.update(doc(db, "agents", avant.id), Object.fromEntries(change.map((k) => [k, champs[k]])));
      if (images.photo) poserImage(lot, "photos_agents", avant.id, images.photo);
      if (images.contrat) poserImage(lot, "contrats", avant.id, images.contrat);
    },
  );
}

export function fixerConditions(u: Utilisateur, a: Pick<Agent, "id" | "matricule">, liste: Conditions[], nouvelles: Conditions): void {
  void envoyerLot({ uid: u.uid, action: "conditions de paie modifiées", objet: `remunerations/${a.id}`, resume: `Conditions de l'agent ${a.matricule}` }, (lot) =>
    lot.set(doc(db, "remunerations", a.id), { conditions: ajouterConditions(liste, nouvelles) }));
}

/**
 * Dit quel agent se sert d'un compte : la personne ne pourra pas approuver seule sa propre paie.
 * Super admin, en ligne. `agentId` vide : le compte n'est à aucun agent.
 */
export const lierCompte = (uid: string, compte: string, agentId: string | null): Promise<void> =>
  ecrireEnLigne({ uid, action: agentId ? "compte lié à un agent" : "compte délié", objet: `agents_comptes/${compte}` }, (lot) =>
    agentId ? lot.set(doc(db, "agents_comptes", compte), { agentId }) : lot.delete(doc(db, "agents_comptes", compte)));

export function noterConge(u: Utilisateur, a: Pick<Agent, "id" | "matricule">, c: Pick<Conge, "de" | "a" | "motif">): void {
  const id = nouvelId();
  void envoyerLot({ uid: u.uid, action: "congé noté", objet: `conges/${id}`, resume: `Congé de l'agent ${a.matricule}`, donnees: c }, (lot) =>
    lot.set(doc(db, "conges", id), { agentId: a.id, de: c.de, a: c.a, motif: c.motif.trim(), par: u.uid, le: serverTimestamp() }));
}

export async function lireImageAgent(collection: "photos_agents" | "contrats", agentId: string): Promise<string | null> {
  const s = await getDoc(doc(db, collection, agentId)).catch(() => null);
  return s?.exists() ? (s.data().image as string) : null;
}
