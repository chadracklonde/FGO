import { collection, doc, limit, onSnapshot, orderBy, query, where, type Query } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import type { Agent, Conditions, Conge } from "../domaine/agents";
import type { Assistance, Portee } from "../domaine/assistance";
import type { AvisBudget, Budget, DecisionBudget, Transmission } from "../domaine/budget";
import type { Avis, DecisionDuCircuit, Delegation } from "../domaine/circuit";
import type { Comptage } from "../domaine/cloture";
import type { Validation } from "../domaine/carte";
import { lireComptes, nommerComptes, type CompteDeTresorerie } from "../domaine/comptes";
import type { CompteSpecial, Virement } from "../domaine/comptes-speciaux";
import type { Controle } from "../domaine/controle";
import type { AvisDepense, DecisionDepense, Depense } from "../domaine/depenses";
import type { Don, Donateur } from "../domaine/dons";
import { situationDuBien, type Achat, type Bien, type Inventaire, type Pointage, type Sortie } from "../domaine/inventaire";
import { tenirLivre, type Ecriture, type Exercice, type Mouvement } from "../domaine/livre";
import type { MarqueDesEtats } from "../domaine/etats";
import type { Conversation, Lectures, Message, Personne, Sujet } from "../domaine/messagerie";
import { avecInstants, datesDAnnulation, type DecisionFinance, type DemandeFinance } from "../domaine/operations";
import type { Avance, Paie } from "../domaine/paie";
import { peutVoirPaie } from "../domaine/roles";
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
  transmissions_budgets: Transmission[];
  avis_budgets: AvisBudget[];
  decisions_budgets: DecisionBudget[];
  depenses: Depense[];
  avis_depenses: AvisDepense[];
  decisions_depenses: DecisionDepense[];
  mouvements: Mouvement[];
  comptes_speciaux: CompteSpecial[];
  decisions_comptes: DecisionDuCircuit[];
  virements: Virement[];
  decisions_virements: DecisionDuCircuit[];
  demandes_finances: DemandeFinance[];
  decisions_finances: DecisionFinance[];
  etats_annuels: MarqueDesEtats[];
  /** Marques du Trésorier général. */
  controles: Controle[];
  delegations: Delegation[];
  /** Actes du super administrateur au nom d'une autre personne. */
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
  /** Avis, approbation et refus portent l'identifiant de la liste. */
  avis_paies: Avis[];
  approbations_paies: DecisionDuCircuit[];
  refus_paies: DecisionDuCircuit[];
  cartes_service: (CarteDeService & { id: string })[];
  validations_service: ({ id: string } & Validation)[];
  impressions_service: { id: string; code: string; signee: boolean; support: Support; le: number }[];
  assistances: Assistance[];
}

interface Dons {
  dons: Don[];
  donateurs: Donateur[];
}
interface Inventaires {
  biens: Bien[];
  achats: Achat[];
  sorties: Sortie[];
  avis_sorties: Avis[];
  decisions_sorties: DecisionDuCircuit[];
  inventaires: Inventaire[];
  pointages: Pointage[];
  /** Un bien dont la dépense ou le don est annulé ne compte plus. */
  decisions_finances: DecisionFinance[];
  delegations: Delegation[];
  assistances: Assistance[];
}

/** Champ qui reçoit l'identifiant du document. */
export const SUIVI_FINANCES: Record<keyof Finances, string> = {
  ecritures: "id", comptes: "id", rubriques: "id", exercices: "id", comptages: "id", budgets: "id", transmissions_budgets: "id", avis_budgets: "id", decisions_budgets: "id", depenses: "id", avis_depenses: "id", decisions_depenses: "id", mouvements: "id", comptes_speciaux: "id", decisions_comptes: "id", virements: "id", decisions_virements: "id", demandes_finances: "id", decisions_finances: "id", etats_annuels: "id", controles: "id", delegations: "id", assistances: "id",
};
export const SUIVI_AGENTS: Record<keyof Agents, string> = {
  agents: "id", remunerations: "id", conges: "id", agents_comptes: "id", avances: "id", paies: "id", avis_paies: "id", approbations_paies: "id", refus_paies: "id",
  cartes_service: "code", validations_service: "id", impressions_service: "id", assistances: "id",
};

export const SUIVI_DONS: Record<keyof Dons, string> = { dons: "id", donateurs: "id" };
export const SUIVI_INVENTAIRE: Record<keyof Inventaires, string> = {
  biens: "id", achats: "id", sorties: "id", avis_sorties: "id", decisions_sorties: "id", inventaires: "id", pointages: "id", decisions_finances: "id", delegations: "id", assistances: "id",
};

/** Le secrétaire administratif tient les fiches sans voir les sommes : ces collections lui sont fermées. */
const SANS_LES_SOMMES = { remunerations: [], agents_comptes: [], avances: [], paies: [], avis_paies: [], approbations_paies: [], refus_paies: [] } satisfies Partial<Agents>;
export const SUIVI_FICHES = Object.fromEntries(Object.entries(SUIVI_AGENTS).filter(([nom]) => !(nom in SANS_LES_SOMMES))) as Record<Exclude<keyof Agents, keyof typeof SANS_LES_SOMMES>, string>;

const ecouter = (q: Query, cle: string, recevoir: (liste: unknown[]) => void) =>
  onSnapshot(q, (s) => recevoir(s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), [cle]: d.id }))));

/** Chacun ne lit que les assistances de sa partie : la requête doit le dire. */
export const sourceSuivie = (nom: string, portee: Portee): Query => (nom === "assistances" ? query(collection(db, nom), where("portee", "==", portee)) : collection(db, nom));

/** Écoute ces collections tant que l'écran en a besoin. Rend null jusqu'à leur arrivée à toutes. */
export function useCollections<T>(champs: Record<keyof T & string, string>, actif: boolean, portee: Portee): T | null {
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
    nommerComptes(d.comptes_speciaux);
    const comptes = lireComptes(d.comptes, d.comptes_speciaux.filter((c) => d.decisions_comptes.some((x) => x.id === c.id && x.approuve)).map((c) => ({ id: c.id, ferme: c.fermeLe !== null })));
    const annulees = datesDAnnulation(ecritures, approbations, d.decisions_finances);
    return { ...d, ecritures, comptes, annulees, livre: tenirLivre({ ecritures, mouvements: d.mouvements, exercices: d.exercices, annulees, comptes }) };
  }, [d, versements, approbations]);
}

export const useDons = (actif: boolean): Dons | null => useCollections<Dons>(SUIVI_DONS, actif, "finances");

/** Biens avec leur situation : en service, sortie demandée, sortis ou annulés. */
export function useInventaire(actif: boolean) {
  const d = useCollections<Inventaires>(SUIVI_INVENTAIRE, actif, "inventaire");
  return useMemo(() => {
    if (!d) return null;
    const annules = new Set(d.decisions_finances.filter((x) => x.approuve).map((x) => x.id));
    return { ...d, annules, situations: new Map(d.biens.map((b) => [b.id, situationDuBien(b, { sorties: d.sorties, avis: d.avis_sorties, decisions: d.decisions_sorties, annules })])) };
  }, [d]);
}

export function useAgents(actif: boolean): Agents | null {
  const { utilisateur: u } = useMagasin();
  const tout = peutVoirPaie(u);
  const d = useCollections<Agents>(tout ? SUIVI_AGENTS : (SUIVI_FICHES as typeof SUIVI_AGENTS), actif, "agents");
  return useMemo(() => d && (tout ? d : { ...SANS_LES_SOMMES, ...d }), [d, tout]);
}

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
