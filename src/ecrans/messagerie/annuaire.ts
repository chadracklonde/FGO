import { useEffect } from "react";
import type { Compte } from "../../domaine/administration";
import { ecartsDAnnuaire, type Personne } from "../../domaine/messagerie";
import { peutRegler } from "../../domaine/roles";
import { useListe } from "../../donnees/administration";
import { useMagasin } from "../../donnees/magasin";
import { actualiserAnnuaire } from "../../donnees/messagerie";

/** Dernière mise à jour lancée : les lectures qui suivent ne la relancent pas. */
let derniere = "";

/** Recopie les comptes dans l'annuaire quand un administrateur ouvre la messagerie ou les utilisateurs. Sans effet pour les autres. */
export function useAnnuaireAJour(): void {
  const { utilisateur: u, enLigne } = useMagasin();
  const admin = peutRegler(u);
  const { liste: comptes } = useListe<Compte>(admin ? "utilisateurs" : null);
  const { liste: annuaire } = useListe<Omit<Personne, "uid"> & { id: string }>(admin ? "annuaire" : null);
  const ecarts = comptes && annuaire ? ecartsDAnnuaire(comptes, annuaire.map((p) => ({ ...p, uid: p.id }))) : [];
  const cle = JSON.stringify(ecarts);
  useEffect(() => {
    // En cas d'échec, l'ouverture suivante recommence.
    if (!enLigne || cle === "[]" || derniere) return;
    derniere = cle;
    void actualiserAnnuaire(u.uid, JSON.parse(cle) as Personne[]).catch(() => {}).finally(() => { derniere = ""; });
  }, [u.uid, enLigne, cle]);
}
