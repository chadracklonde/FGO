import { collection, doc, limit, onSnapshot, orderBy, query, where, type Query } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import type { Agent, Conditions, Conge } from "../domaine/agents";
import type { Assistance, AuNomDe, Portee } from "../domaine/assistance";
import type { Budget } from "../domaine/budget";
import type { Comptage } from "../domaine/cloture";
import type { Validation } from "../domaine/carte";
import { lireComptes, type CompteDeTresorerie } from "../domaine/comptes";
import type { DecisionDepense, Depense } from "../domaine/depenses";
import { tenirLivre, type Ecriture, type Exercice, type Mouvement } from "../domaine/livre";
import type { MarqueDesEtats } from "../domaine/etats";
import type { Conversation, Lectures, Message, Personne, Sujet } from "../domaine/messagerie";
import { avecInstants, datesDAnnulation, type DecisionFinance, type DemandeFinance } from "../domaine/operations";
import type { Avance, Paie } from "../domaine/paie";
import type { Rubrique } from "../domaine/rubriques";
import type { CarteDeService, Support } from "../domaine/service";
import { db } from "./firebase";
import { lireDoc, useMagasin } from "./magasin";

interface Finances {
  ecritures: Ecriture[];
  comptes: CompteDeTresorerie[];
  rubriques: Rubrique[];
  exercices: Exercice[];
  comptages: Comptage[];
  budgets: Budget[];
  depenses: Depense[];
  decisions_depenses: DecisionDepense[];
  mouvements: Mouvement[];
  demandes_finances: DemandeFinance[];
  decisions_finances: DecisionFinance[];
  etats_annuels: MarqueDesEtats[];
  /** Actes du super admin au nom d'une autre personne. */
  assistances: Assistance[];
}

interface Agents {
  agents: Agent[];
  remunerations: { id: string; conditions: Conditions[] }[];
  conges: Conge[];
  /** L'identifiant est celui du compte. */
  agents_comptes: { id: string; agentId: string }[];
  avances: Avance[];
  paies: Paie[];
  approbations_paies: ({ id: string; paieId: string; par: string; parNom: string; le: number } & AuNomDe)[];
  refus_paies: ({ id: string; motif: string; par: string; parNom: string; le: number } & AuNomDe)[];
  cartes_service: (CarteDeService & { id: string })[];
  validations_service: ({ id: string } & Validation)[];
  impressions_service: { id: string; code: string; signee: boolean; support: Support; le: number }[];
  assistances: Assistance[];
}

/** Champ qui reçoit l'identifiant du document. */
export const SUIVI_FINANCES: Record<keyof Finances, string> = {
  ecritures: "id", comptes: "id", rubriques: "id", exercices: "id", comptages: "id", budgets: "id", depenses: "id", decisions_depenses: "id", mouvements: "id", demandes_finances: "id", decisions_finances: "id", etats_annuels: "id", assistances: "id",
};
export const SUIVI_AGENTS: Record<keyof Agents, string> = {
  agents: "id", remunerations: "id", conges: "id", agents_comptes: "id", avances: "id", paies: "id", approbations_paies: "id", refus_paies: "id",
  cartes_service: "code", validations_service: "id", impressions_service: "id", assistances: "id",
};

const ecouter = (q: Query, cle: string, recevoir: (liste: unknown[]) => void) =>
  onSnapshot(q, (s) => recevoir(s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), [cle]: d.id }))));

/** Chacun ne lit que les assistances de sa partie : la requête doit le dire. */
export const sourceSuivie = (nom: string, portee: Portee): Query => (nom === "assistances" ? query(collection(db, nom), where("portee", "==", portee)) : collection(db, nom));

/** Écoute ces collections tant que l'écran en a besoin. Rend null jusqu'à leur arrivée à toutes. */
function useCollections<T>(champs: Record<keyof T & string, string>, actif: boolean, portee: Portee): T | null {
  const [recues, setRecues] = useState<Partial<T>>({});
  useEffect(() => {
    if (!actif) return;
    const arrets = Object.entries<string>(champs).map(([nom, cle]) => ecouter(sourceSuivie(nom, portee), cle, (liste) => setRecues((x) => ({ ...x, [nom]: liste }))));
    return () => {
      arrets.forEach((f) => f());
      setRecues({});
    };
  }, [champs, actif, portee]);
  return actif && Object.keys(champs).every((nom) => nom in recues) ? (recues as T) : null;
}

/** Données des finances et livre tenu à jour. `actif` : la personne voit les finances et l'écran est ouvert. */
export function useFinances(actif: boolean) {
  const { versements, approbations } = useMagasin();
  const d = useCollections<Finances>(SUIVI_FINANCES, actif, "finances");
  return useMemo(() => {
    if (!d) return null;
    const ecritures = avecInstants(d.ecritures, versements);
    const comptes = lireComptes(d.comptes);
    const annulees = datesDAnnulation(ecritures, approbations, d.decisions_finances);
    return { ...d, ecritures, comptes, annulees, livre: tenirLivre({ ecritures, mouvements: d.mouvements, exercices: d.exercices, annulees, comptes }) };
  }, [d, versements, approbations]);
}

export const useAgents = (actif: boolean): Agents | null => useCollections<Agents>(SUIVI_AGENTS, actif, "agents");

export const mesConversations = (uid: string): Query => query(collection(db, "conversations"), where("membres", "array-contains", uid));

/** Annuaire, conversations de la personne, sujets du forum et ce qu'elle a lu. */
export function useMessagerie(uid: string, actif: boolean) {
  const [d, setD] = useState<{ annuaire?: Personne[]; conversations?: Conversation[]; sujets?: Sujet[]; lectures?: Lectures }>({});
  useEffect(() => {
    if (!actif) return;
    const poser = (nom: string) => (liste: unknown[]) => setD((x) => ({ ...x, [nom]: liste }));
    const arrets = [
      ecouter(collection(db, "annuaire"), "uid", poser("annuaire")),
      ecouter(mesConversations(uid), "id", poser("conversations")),
      ecouter(collection(db, "sujets"), "id", poser("sujets")),
      onSnapshot(doc(db, "lectures", uid), (s) => setD((x) => ({ ...x, lectures: lireDoc(s.data({ serverTimestamps: "estimate" })?.vus ?? {}) }))),
    ];
    return () => {
      arrets.forEach((f) => f());
      setD({});
    };
  }, [uid, actif]);
  const { annuaire, conversations, sujets, lectures } = d;
  return annuaire && conversations && sujets && lectures ? { annuaire, conversations, sujets, lectures } : null;
}

/** Le serveur refuse l'écoute d'une conversation née hors ligne tant qu'il ne l'a pas reçue : on recommence. */
function ecouterFil(q: Query, recevoir: (liste: Message[]) => void): () => void {
  let arret = () => {};
  let attente: ReturnType<typeof setTimeout> | undefined;
  const lancer = () => {
    arret = onSnapshot(
      q,
      (s) => recevoir(s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), id: d.id }) as Message)),
      () => { attente = setTimeout(lancer, 5000); },
    );
  };
  lancer();
  return () => { clearTimeout(attente); arret(); };
}

/** Messages d'une conversation qui existe déjà, ou réponses d'un sujet, du plus ancien au plus récent. */
export function useMessages(chemin: `conversations/${string}/messages` | `sujets/${string}/reponses` | null): Message[] | null {
  const [recus, setRecus] = useState<{ chemin: string; liste: Message[] } | null>(null);
  useEffect(() => (chemin ? ecouterFil(query(collection(db, chemin), orderBy("le")), (liste) => setRecus({ chemin, liste })) : undefined), [chemin]);
  return recus && recus.chemin === chemin ? recus.liste : null;
}

/** Messages lus par conversation pour la liste : assez pour l'aperçu et les non lus, sans épuiser les lectures gratuites. */
export const NOMBRE_DE_DERNIERS = 10;

/** Derniers messages de chaque conversation, ou dernières réponses de chaque sujet, du plus ancien au plus récent. */
export function useDerniers(genre: "conversations" | "sujets", ids: string[]): Record<string, Message[]> {
  const [recus, setRecus] = useState<Record<string, Message[]>>({});
  const cle = [...ids].sort().join();
  useEffect(() => {
    const arrets = (cle ? cle.split(",") : []).map((id) =>
      ecouterFil(query(collection(db, genre, id, genre === "sujets" ? "reponses" : "messages"), orderBy("le", "desc"), limit(NOMBRE_DE_DERNIERS)), (liste) => setRecus((x) => ({ ...x, [id]: [...liste].reverse() }))));
    return () => arrets.forEach((f) => f());
  }, [genre, cle]);
  return recus;
}
