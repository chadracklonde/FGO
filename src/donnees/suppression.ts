import { collection, doc, getDocFromServer, getDocsFromServer, limit, query, serverTimestamp, where } from "firebase/firestore";
import type { Utilisateur } from "../domaine/roles";
import { liensDe, parPaquets, VIDEES } from "../domaine/suppression";
import { ecrireEnLigne, exigerConnexion } from "./envoi";
import { db } from "./firebase";

/** Chaque paquet part avec sa ligne de journal, qui nomme tous ses documents. */
const PAR_PAQUET = 200;

async function supprimerPaquets(u: Utilisateur, action: string, objet: string, chemins: string[], detail: string): Promise<void> {
  for (const paquet of parPaquets(chemins, PAR_PAQUET))
    await ecrireEnLigne({ uid: u.uid, action, objet, detail, supprime: paquet }, (lot) => { for (const c of paquet) lot.delete(doc(db, c)); });
}

/** Le document choisi et tout ce qui en dépend, lus sur le serveur. */
export async function rassembler(genre: string, id: string): Promise<string[]> {
  exigerConnexion();
  const trouves = new Set<string>();
  const vus = new Set<string>();
  async function suivre(c: string, i: string, connu?: Record<string, unknown>): Promise<void> {
    const cle = `${c}/${i}`;
    if (vus.has(cle)) return;
    vus.add(cle);
    let d = connu;
    if (c !== "recus") {
      d ??= (await getDocFromServer(doc(db, c, i))).data();
      if (!d) return;
      trouves.add(cle);
    }
    for (const lien of liensDe(c, i, d ?? {})) {
      if ("genre" in lien) await suivre(lien.genre, lien.id);
      else if ("chemin" in lien) await suivre(...(lien.chemin.split("/") as [string, string]));
      else for (const x of (await getDocsFromServer(query(collection(db, lien.dans), where(lien.champ, "==", lien.vaut)))).docs) await suivre(lien.dans, x.id, x.data());
    }
  }
  await suivre(genre, id);
  if (genre === "sujets") for (const r of (await getDocsFromServer(collection(db, "sujets", id, "reponses"))).docs) trouves.add(`sujets/${id}/reponses/${r.id}`);
  return [...trouves];
}

export const supprimer = (u: Utilisateur, objet: string, nom: string, chemins: string[]): Promise<void> =>
  supprimerPaquets(u, "suppression définitive", objet, chemins, nom);

/**
 * Efface toutes les données de gestion. Le journal, les comptes et les paramètres restent.
 * Si la connexion coupe, on relance : ce qui reste est effacé. Les numéros partent en dernier, pour retrouver les dossiers fermés au super administrateur.
 */
export async function remettreAZero(u: Utilisateur, avancer: (texte: string) => void): Promise<void> {
  exigerConnexion();
  let total = 0;
  const effacer = async (chemins: string[]) => {
    await supprimerPaquets(u, "remise à zéro", "parametres/remise", chemins, `${chemins.length} éléments`);
    total += chemins.length;
    avancer(`Suppression : ${total} éléments effacés`);
  };
  // Les dossiers d'enfants et de familles ne se lisent pas d'ici : leurs numéros donnent leurs identifiants.
  await effacer((await getDocsFromServer(query(collection(db, "numeros"), where("type", "==", "dossier")))).docs.flatMap((n) => [`dossiers_sensibles/${n.data().pour as string}`, `registre_dossiers/${n.data().pour as string}`]));
  for (const nom of [...VIDEES, "numeros"])
    for (;;) {
      const { docs } = await getDocsFromServer(query(collection(db, nom), limit(PAR_PAQUET)));
      if (nom === "sujets")
        for (const s of docs) {
          const r = (await getDocsFromServer(collection(db, "sujets", s.id, "reponses"))).docs;
          if (r.length) await effacer(r.map((x) => `sujets/${s.id}/reponses/${x.id}`));
        }
      if (docs.length) await effacer(docs.map((d) => `${nom}/${d.id}`));
      if (docs.length < PAR_PAQUET) break;
    }
  // Les appareils voient cette date et reprennent leurs numéros à 1.
  await ecrireEnLigne({ uid: u.uid, action: "remise à zéro terminée", objet: "parametres/remise", detail: `${total} éléments effacés` }, (lot) =>
    lot.set(doc(db, "parametres", "remise"), { le: serverTimestamp(), par: u.uid }));
}
