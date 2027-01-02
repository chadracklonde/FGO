import { collection, doc, onSnapshot, type DocumentData, query, where } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ASSOCIATION_DE_DEPART, lireAssociation, type Association } from "../domaine/association";
import type { Decision } from "../domaine/annulations";
import { copiePublique, historiquePublic, type CarteMembre, type CartePublique, type Validation } from "../domaine/carte";
import { etatDuMembre, type EtatDuMembre } from "../domaine/cotisant";
import type { Membre } from "../domaine/membre";
import { aujourdhui, moisDe } from "../domaine/mois";
import { detailDeVersement, type DetailDeVersement } from "../domaine/publique";
import { motifDuRecu, reconstruireRecu, type DonneesRecu } from "../domaine/recu";
import { categorieDuMois } from "../domaine/repartition";
import { peutRegler, peutSaisirFinances, peutVoirMembres, type Utilisateur } from "../domaine/roles";
import type { Categorie } from "../domaine/types";
import { recusAnnules, type Annulation, type Versement } from "../domaine/versement";
import { enregistrerAppareil, lireAppareil, reprendreAUn, surveillerAppareil, viderAppareil } from "./appareil";
import type { Assistance } from "../domaine/assistance";
import { verifierEnvois } from "./envoi";
import { db } from "./firebase";
import { preparerRubriques } from "./finances";
import { initialiserParametres } from "./parametres";
import { lireSaisies, suivreSaisies, type Saisie } from "./rejets";
import type { Carnet } from "./souches";

/** Collections suivies en direct, et le nom du champ qui reçoit l'identifiant du document. */
const SUIVIES = {
  membres: "id",
  versements: "id",
  categories: "id",
  annulations: "recuId",
  approbations: "recuId",
  refus_annulations: "recuId",
  carnets: "recuId",
  verifications: "recuId",
  ecarts: "recuId",
  cartes_membres: "code",
  validations_cartes: "code",
  impressions_cartes: "code",
  assistances: "id",
} as const;

/** Le chargé des projets et la chargée genre n'ont pas les membres. L'administration technique les lit pour la sauvegarde et les copies de cartes. */
const suiviesPour = (u: Utilisateur): Partial<typeof SUIVIES> => (peutVoirMembres(u) || peutRegler(u) ? SUIVIES : { categories: "id" });

export interface Controle extends Decision {
  recuId: string;
}

interface Collections {
  membres: Membre[];
  versements: Versement[];
  categories: Categorie[];
  annulations: Annulation[];
  approbations: (Controle & { rang: number })[];
  refus_annulations: (Controle & { rang: number })[];
  carnets: Carnet[];
  verifications: Controle[];
  ecarts: Controle[];
  cartes_membres: CarteMembre[];
  validations_cartes: ({ code: string } & Validation)[];
  impressions_cartes: { code: string; le: number; signee: boolean; tirages?: { le: number; signee: boolean }[] }[];
  /** Actes du super administrateur au nom d'une autre personne, sur les fiches et les reçus. */
  assistances: Assistance[];
}

export interface Magasin extends Collections {
  utilisateur: Utilisateur;
  association: Association;
  /** Vrai quand cet appareil a reçu toutes les données au moins une fois. */
  complet: boolean;
  /** Vrai quand les données affichées sont arrivées (du cache ou du serveur). */
  charge: boolean;
  enLigne: boolean;
  saisies: Saisie[];
  derniereSynchro: string | null;
  serie: string | null;
  annules: Set<string>;
  /** `enMoins` : reçus à ignorer, pour prévoir une annulation. */
  etat: (m: Membre, enPlus?: Versement[], enMoins?: string[]) => EtatDuMembre;
  motifDe: (m: Membre, recuId: string) => string;
  /** Contenu complet d'un reçu déjà enregistré, pour le réimprimer. */
  recuDe: (m: Membre, recuId: string) => DonneesRecu | null;
  categorieDe: (m: Membre) => Categorie | undefined;
  copieDe: (m: Membre, photo: string | null, enPlus?: Versement[], enMoins?: string[], publique?: Association["publique"]) => CartePublique;
  /** Détail de la copie publique d'un reçu qui s'enregistre, avec ses versements prévus. */
  detailDe: (m: Membre, prevus: Versement[]) => DetailDeVersement;
  carteActive: (m: Membre) => CarteMembre | undefined;
}

const VIDE = Object.fromEntries(Object.keys(SUIVIES).map((k) => [k, []])) as unknown as Collections;
export const Contexte = createContext<Magasin | null>(null);

export function useMagasin(): Magasin {
  const m = useContext(Contexte);
  if (!m) throw new Error("Magasin absent");
  return m;
}

/** Les instants Firestore deviennent des millisecondes. */
export const lireDoc = (d: DocumentData) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v?.toMillis ? v.toMillis() : v]));

function useEnLigne(): boolean {
  return useSyncExternalStore(
    (f) => {
      addEventListener("online", f);
      addEventListener("offline", f);
      return () => {
        removeEventListener("online", f);
        removeEventListener("offline", f);
      };
    },
    () => navigator.onLine,
  );
}

export function FournisseurDeDonnees({ utilisateur: u, children }: { utilisateur: Utilisateur; children: ReactNode }) {
  const cleSynchro = `fgo:synchro:${u.uid}`;
  const [recues, setRecues] = useState<Collections>(VIDE);
  const [association, setAssociation] = useState<Association>(ASSOCIATION_DE_DEPART);
  const [recus, setRecus] = useState<Record<string, "cache" | "serveur">>({});
  const [saisies, setSaisies] = useState(() => lireSaisies(u.uid));
  const [serie, setSerie] = useState(() => lireAppareil(u.uid)?.serie ?? null);
  const [derniereSynchro, setDerniereSynchro] = useState(() => localStorage.getItem(cleSynchro));
  const enLigne = useEnLigne();

  useEffect(() => suivreSaisies(() => setSaisies(lireSaisies(u.uid))), [u.uid]);

  useEffect(() => {
    const marquer = (nom: string, fromCache: boolean) =>
      setRecus((r) => {
        const etat = fromCache ? "cache" : "serveur";
        return r[nom] === etat ? r : { ...r, [nom]: etat };
      });
    const arrets = Object.entries(suiviesPour(u)).map(([nom, cle]) => {
      let premier = true;
      const source = nom === "assistances" ? query(collection(db, nom), where("portee", "==", "membres")) : collection(db, nom);
      return onSnapshot(source, { includeMetadataChanges: true }, (s) => {
        if (premier || s.docChanges().length) {
          premier = false;
          const liste = s.docs.map((d) => ({ ...lireDoc(d.data({ serverTimestamps: "estimate" })), [cle]: d.id }));
          setRecues((x) => ({ ...x, [nom]: liste }));
        }
        marquer(nom, s.metadata.fromCache);
      });
    });
    arrets.push(
      onSnapshot(doc(db, "parametres", "association"), { includeMetadataChanges: true }, (s) => {
        if (s.exists()) setAssociation(lireAssociation(s.data()));
        marquer("association", s.metadata.fromCache);
      }),
    );
    arrets.push(onSnapshot(doc(db, "parametres", "remise"), (s) => {
      if (s.exists() && !s.metadata.fromCache && !s.metadata.hasPendingWrites) reprendreAUn(u.uid, s.data().le.toMillis());
    }, () => {}));
    return () => arrets.forEach((f) => f());
    // Le rôle décide de ce qui est lu.
  }, [u.uid, u.role]);

  useEffect(() => {
    if (!enLigne) return;
    void verifierEnvois(u.uid).catch(() => {});
    if (!serie) void enregistrerAppareil(u.uid).then((a) => setSerie(a.serie), () => {});
    if (peutRegler(u)) void initialiserParametres(u).catch(() => {});
    if (peutSaisirFinances(u)) void preparerRubriques(u.uid).catch(() => {});
  }, [enLigne, u, serie]);

  useEffect(() => (serie ? surveillerAppareil(serie, () => void viderAppareil(u.uid)) : undefined), [serie, u.uid]);

  const attendus = Object.keys(suiviesPour(u)).length + 1;
  const charge = Object.keys(recus).length === attendus;
  // Les collections arrivent séparément : rien n'est calculé tant qu'il en manque une (membres sans tarifs, par exemple).
  const donnees = charge ? recues : VIDE;
  const aJour = charge && Object.values(recus).every((x) => x === "serveur");
  const enAttente = saisies.some((s) => s.etat === "attente");
  useEffect(() => {
    if (!aJour || enAttente || !enLigne) return;
    const t = new Date().toISOString();
    localStorage.setItem(cleSynchro, t);
    setDerniereSynchro(t);
  }, [aJour, enAttente, enLigne, donnees, cleSynchro]);

  const magasin = useMemo((): Magasin => {
    const annules = recusAnnules(donnees.annulations, donnees.approbations);
    const tarifs = Object.fromEntries(donnees.categories.map((c) => [c.id, c.tarifs]));
    const parMembre = Map.groupBy(donnees.versements, (v) => v.membreId);
    const moisCourant = moisDe(aujourdhui());
    const versementsDe = (m: Membre, enPlus: Versement[]) => [...(parMembre.get(m.id) ?? []), ...enPlus];
    const sans = (enMoins: string[]) => (enMoins.length ? new Set([...annules, ...enMoins]) : annules);
    const etat = (m: Membre, enPlus: Versement[] = [], enMoins: string[] = []) => etatDuMembre(m, versementsDe(m, enPlus), sans(enMoins), tarifs, moisCourant);
    const categorieDe = (m: Membre) => donnees.categories.find((c) => c.id === categorieDuMois(m.categories, moisCourant));
    return {
      ...donnees,
      utilisateur: u,
      association,
      complet: derniereSynchro !== null,
      charge,
      enLigne,
      saisies,
      derniereSynchro,
      serie,
      annules,
      etat,
      motifDe: (m, recuId) => motifDuRecu(m, versementsDe(m, []), annules, tarifs, moisCourant, recuId, categorieDe(m)?.nom ?? ""),
      recuDe: (m, recuId) => reconstruireRecu(m, versementsDe(m, []), annules, tarifs, recuId, categorieDe(m)?.nom ?? ""),
      categorieDe,
      detailDe: (m, prevus) => {
        const categorie = categorieDe(m)?.nom ?? "";
        const nouveaux = prevus.map((v) => ({ ...v, creeLe: Date.now() }));
        return detailDeVersement(m, categorie, nouveaux, reconstruireRecu(m, versementsDe(m, nouveaux), annules, tarifs, nouveaux[0]!.recuId, categorie)!, association, aujourdhui());
      },
      carteActive: (m) => donnees.cartes_membres.find((c) => c.membreId === m.id && c.active),
      copieDe: (m, photo, enPlus = [], enMoins = [], publique = association.publique) => {
        const e = etat(m, enPlus, enMoins);
        return copiePublique({
          membre: m,
          association: { ...association, publique },
          categorie: categorieDe(m)?.nom ?? "",
          dateAdhesion: m.dateAdhesion ?? e.adhesion.dateSolde,
          historique: historiquePublic(e, moisCourant),
          resteCents: e.adhesion.resteCents + e.resteCents,
          photo,
          aujourdhui: aujourdhui(),
        });
      },
    };
  }, [donnees, association, charge, enLigne, saisies, derniereSynchro, serie, u]);

  return <Contexte value={magasin}>{children}</Contexte>;
}
