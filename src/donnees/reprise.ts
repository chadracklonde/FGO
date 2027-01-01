import type { Membre } from "../domaine/membre";
import { aujourdhui } from "../domaine/mois";
import type { VersementRefuse } from "../domaine/refus";
import { controler, preparerVersements } from "../domaine/versement";
import { numeroPris } from "./appareil";
import { auNom } from "./assistance";
import { envoyerLot } from "./envoi";
import type { Magasin } from "./magasin";
import { reprendreMembre } from "./membres";
import { retirerSaisie, type Saisie } from "./rejets";
import { encaisser, type RecuEmis } from "./versements";

/** Renvoie un versement corrigé. Le reçu garde son numéro, sauf si un autre reçu le porte déjà. */
export async function renvoyerVersement(d: Magasin, s: Saisie, v: VersementRefuse): Promise<RecuEmis> {
  const m = d.membres.find((x) => x.id === v.membreId);
  if (!m) throw new Error("La fiche de ce membre n'est pas enregistrée. Renvoyez d'abord sa fiche.");
  const { membreId, recuId, numero, codePublic, ...saisie } = v;
  const avant = d.etat(m);
  const motifs = controler(saisie, aujourdhui(), avant.adhesion.soldee);
  if (motifs.length) throw new Error(motifs[0]);
  const prevus = preparerVersements(saisie, membreId, avant.adhesion.resteCents, d.association.seuilResteCdf, { recuId, numero, codePublic, encaissePar: d.utilisateur.uid, encaisseParNom: auNom(d.utilisateur).nom });
  const carte = d.carteActive(m);
  const libre = !(await numeroPris("recu", numero));
  const recu = encaisser(
    d.utilisateur, membreId, saisie, avant.adhesion.resteCents, d.association.seuilResteCdf, s.image ?? null,
    carte ? { code: carte.code, copie: d.copieDe(m, null, prevus) } : null, d.detailDe(m, prevus), { recuId, codePublic, numero: libre ? numero : null },
  );
  retirerSaisie(s.id);
  return recu;
}

export async function renvoyerFiche(d: Magasin, s: Saisie, m: Membre): Promise<Membre> {
  const libre = !(await numeroPris("membre", m.numero));
  const fiche = reprendreMembre(d.utilisateur.uid, m, s.image ?? null, libre);
  retirerSaisie(s.id);
  return fiche;
}

/** La saisie quitte l'appareil. L'abandon reste au journal. */
export async function abandonnerSaisie(uid: string, s: Saisie): Promise<void> {
  void envoyerLot({ uid, action: "saisie abandonnée", objet: s.objet ?? "", resume: `Abandon : ${s.resume}`, detail: s.resume }, () => {});
  retirerSaisie(s.id);
}
