import { collection, deleteField, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, type Query } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { lireSeuils, SEUILS_DE_DEPART } from "../domaine/circuit";
import type { Conversation, Sujet } from "../domaine/messagerie";
import { nonLu } from "../domaine/messagerie";
import { aujourdhui } from "../domaine/mois";
import type { Role } from "../domaine/roles";
import { avisPerime, completer, lesAvis, lesTaches, type AvisRecu, type SourcesDesTaches, type Tache } from "../domaine/taches";
import { db } from "./firebase";
import { lireDoc, useMagasin } from "./magasin";
import { useParametre } from "./reglages";
import { mesConversations } from "./suivi";

type Source = keyof SourcesDesTaches;
const DEPENSES: Source[] = ["depenses", "avis_depenses", "decisions_depenses", "demandes_finances", "decisions_finances"];
const BUDGETS: Source[] = ["budgets", "transmissions_budgets", "avis_budgets", "decisions_budgets"];
const COMPTES: Source[] = ["comptes_speciaux", "decisions_comptes", "virements", "decisions_virements"];
const PAIES: Source[] = ["paies", "avis_paies", "approbations_paies", "refus_paies"];
const FINANCEMENTS: Source[] = ["projets", "demandes_financement", "avis_financements", "decisions_financements"];
const ACTIVITES: Source[] = ["projets", "activites", "validations_activites"];
const SOCIAL: Source[] = ["accompagnements", "formations", "validations_sociales"];
const SORTIES: Source[] = ["biens", "sorties", "avis_sorties", "decisions_sorties"];
const DIRECTION: Source[] = [...DEPENSES, ...BUDGETS, ...COMPTES, ...PAIES, "agents_comptes", "avances", "annuaire", ...FINANCEMENTS, ...ACTIVITES, ...SORTIES, "cartes_service", "validations_service"];

/** Chaque profil n'écoute que ce qui peut lui donner une tâche ou un avis. */
export const SOURCES: Record<Role, Source[]> = {
  directeur: [...DIRECTION, ...SOCIAL],
  secretaire_general: [...DIRECTION, "delegations", "actes", "validations_actes"],
  president: [...DEPENSES, ...BUDGETS, ...PAIES, "agents_comptes", "avances", "annuaire", ...FINANCEMENTS, ...SORTIES, "actes", "validations_actes", "controles"],
  tresorier: [...BUDGETS, "depenses", "decisions_finances", "ecritures", "mouvements", "comptages", "exercices", "paies", "demandes_financement", "rapports", "controles"],
  comptable: [...DEPENSES, ...BUDGETS, ...COMPTES, ...PAIES, "ecritures", "aides"],
  secretaire: [...SORTIES, "decisions_finances"],
  charge_projets: [...FINANCEMENTS, ...ACTIVITES],
  chargee_genre: [...SOCIAL, "aides", "decisions_depenses"],
  superadmin: ["demandes_finances", "decisions_finances"],
  admin_technique: [],
  ca_lecture: [],
};

/** Le Président lit les observations récentes du Trésorier général, pas toutes ses vérifications. */
const OBSERVATIONS = 100;
export const ecouteDe = (role: Role, nom: Source): Query =>
  role === "president" && nom === "controles" ? query(collection(db, nom), orderBy("le", "desc"), limit(OBSERVATIONS)) : collection(db, nom);

export interface Suivi {
  /** Faux tant que les listes n'ont pas toutes répondu. */
  pret: boolean;
  /** Une liste n'a pas pu être lue : le compte peut être incomplet. */
  incomplet: boolean;
  taches: Tache[];
  avis: AvisRecu[];
  nonLus: number;
  lire: (ids: string[]) => void;
}
const VIDE: Suivi = { pret: false, incomplet: false, taches: [], avis: [], nonLus: 0, lire: () => {} };
const ContexteDesTaches = createContext<Suivi>(VIDE);
export const useTaches = (): Suivi => useContext(ContexteDesTaches);

function useSources(role: Role): { recues: Partial<SourcesDesTaches>; pret: boolean; incomplet: boolean } {
  const noms = useMemo(() => [...new Set(SOURCES[role])], [role]);
  const [recues, setRecues] = useState<Partial<SourcesDesTaches>>({});
  const [erreurs, setErreurs] = useState<Source[]>([]);
  useEffect(() => {
    const arrets = noms.map((nom) => onSnapshot(ecouteDe(role, nom),
      (s) => {
        const liste = s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), [nom === "annuaire" ? "uid" : "id"]: d.id }));
        setRecues((x) => ({ ...x, [nom]: liste }));
        setErreurs((x) => (x.includes(nom) ? x.filter((y) => y !== nom) : x));
      },
      () => setErreurs((x) => [...x, nom])));
    return () => {
      arrets.forEach((f) => f());
      setRecues({});
      setErreurs([]);
    };
  }, [role, noms]);
  return { recues, pret: noms.every((n) => n in recues || erreurs.includes(n)), incomplet: erreurs.length > 0 };
}

/** Messages non lus et avis déjà lus, gardés avec le compte : ils suivent la personne d'un appareil à l'autre. */
function useLectures(uid: string) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [sujets, setSujets] = useState<Sujet[]>([]);
  const [lectures, setLectures] = useState<{ vus: Record<string, number>; avis: Record<string, number> } | null>(null);
  useEffect(() => {
    const avec = (s: { docs: { id: string; data: (o: { serverTimestamps: "estimate" }) => object }[] }) => s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), id: d.id }));
    const rien = () => {};
    const arrets = [
      onSnapshot(mesConversations(uid), (s) => setConversations(avec(s) as unknown as Conversation[]), rien),
      onSnapshot(collection(db, "sujets"), (s) => setSujets(avec(s) as unknown as Sujet[]), rien),
      onSnapshot(doc(db, "lectures", uid), (s) => { const d = s.data({ serverTimestamps: "estimate" }); setLectures({ vus: lireDoc(d?.vus ?? {}), avis: lireDoc(d?.avis ?? {}) }); }, rien),
    ];
    return () => arrets.forEach((f) => f());
  }, [uid]);
  return { lectures, nonLus: lectures ? [...conversations, ...sujets].filter((x) => nonLu(x, lectures.vus, uid)).length : 0 };
}

/** « Lu » : l'avis ne revient plus. Les marques de plus de 30 jours ne servent plus et s'effacent en même temps. */
export const marquerAvisLus = (uid: string, ids: string[], deja: Record<string, number>, maintenant = Date.now()): Promise<void> =>
  setDoc(doc(db, "lectures", uid), {
    avis: { ...Object.fromEntries(Object.entries(deja).filter(([, le]) => avisPerime(le, maintenant)).map(([id]) => [id, deleteField()])), ...Object.fromEntries(ids.map((id) => [id, serverTimestamp()])) },
  }, { merge: true }).catch(() => {});

/** Tâches, avis et messages non lus de la personne connectée, pour l'accueil et les badges du menu. */
export function FournisseurDeTaches({ children }: { children: ReactNode }) {
  const m = useMagasin();
  const { utilisateur: u, charge } = m;
  const { recues, pret, incomplet } = useSources(u.role);
  const { lectures, nonLus } = useLectures(u.uid);
  const seuils = useParametre("seuils", lireSeuils) ?? SEUILS_DE_DEPART;
  const jour = aujourdhui();
  const suivi = useMemo((): Suivi => {
    const lire = (ids: string[]) => void marquerAvisLus(u.uid, ids, lectures?.avis ?? {});
    if (!pret || !charge) return { ...VIDE, nonLus, incomplet, lire };
    const situation = { utilisateur: u, jour, seuils: { usd: seuils.usd }, sources: completer(recues), fiches: { ...m, adhesionSoldee: (x: Parameters<typeof m.etat>[0]) => m.etat(x).adhesion.soldee } };
    return { pret, incomplet, nonLus, lire, taches: lesTaches(situation), avis: lectures ? lesAvis(situation, lectures.avis, Date.now()) : [] };
  }, [m, u, jour, charge, recues, pret, incomplet, lectures, nonLus, seuils.usd]);
  return <ContexteDesTaches value={suivi}>{children}</ContexteDesTaches>;
}
