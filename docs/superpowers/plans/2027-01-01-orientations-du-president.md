# Orientations du Président : profils, circuit d'approbation et nouveaux modules. Plan de réalisation

**But :** appliquer les orientations du Président du conseil d'administration à l'application déjà construite, puis ajouter les modules qu'il demande.

**Référence :** `docs/cahier-des-charges.md`, version 2.1, et `docs/ecrans.md`, écrans 45 à 49 et 60 à 72.

**Architecture :** celle des lots 1 et 2. Calculs purs dans `src/domaine/`, Firestore dans `src/donnees/`, écrans dans `src/ecrans/`, droits dans `firestore.rules`. Une décision, un avis ou une validation est un document à part, au même identifiant que son objet.

## Contraintes

- Les contraintes des plans des lots 1 et 2 restent valables : formule gratuite, hors ligne, montants entiers, dépôt public sans donnée réelle.
- Aucun déploiement ni essai sur le projet réel : émulateur seulement.
- Un ancien compte « conseil d'administration, modification » garde l'accès en lecture.
- Les dossiers sensibles ne vont ni au journal, ni dans la liste des envois, ni dans une sauvegarde, ni sur une page publique.

## Étapes

- [x] 1. Cahier des charges 2.0, avec la liste des points remplacés (section 13).
- [x] 2. Profils : `src/domaine/roles.ts`, fonctions de rôle des règles, menu.
- [x] 3. Circuit d'approbation : `src/domaine/circuit.ts`, `src/donnees/circuit.ts`, `src/composants/Circuit.tsx`. Seuils dans `parametres/seuils`. Dépenses, paie et demandes de financement.
- [x] 4. Délégation du Président : `delegations`, trois prérogatives, dates, motif, retrait.
- [x] 5. Budget : préparation, transmission, avis, approbation.
- [x] 6. Contrôle du Trésorier général : `controles`, signalement des dépenses fractionnées.
- [x] 7. Rapprochements des six comptes, avec pièce et écritures non pointées. La clôture les exige.
- [x] 8. Super administrateur (compte de secours, suppression tracée, remise à zéro) et administrateur technique.
- [x] 9. Conseil : `proces_verbaux`, `actes`, `validations_actes`.
- [x] 10. Projets : `projets`, `activites`, `indicateurs`, `mesures`, `rapports`, `demandes_financement`.
- [x] 11. Bénéficiaires : `beneficiaires`, `suivis`, `aides`, `associations_feminines`, `accompagnements`, `formations`, `validations_sociales`, `dossiers_sensibles`, `statistiques_sociales`.
- [x] 12. Courrier et archives : `courriers`, `archives`.
- [x] 13. Tableau de bord, relais d'e-mails.
- [ ] 14. Mise en ligne des règles et de l'application, puis essai sur le projet réel.
- [ ] 15. Mise à jour du relais d'e-mails dans Apps Script, s'il est installé.

## Points de contrôle

1. Une dépense au-dessus du seuil ne se paie ni ne s'approuve sans l'avis du Directeur, puis la décision du Président (`tests/regles/circuit.test.ts`).
2. Une délégation échue ou retirée n'ouvre plus rien.
3. Nul ne décide de sa propre saisie.
4. Le Président, les administrateurs et les autres profils ne lisent aucun dossier sensible (`tests/regles/modules.test.ts`).
5. Le comptable voit le numéro d'un bénéficiaire, jamais son nom.
6. Le journal résiste au super administrateur, même pendant une remise à zéro (`tests/regles/suppression.test.ts`).

## Limites connues

- Les règles ne savent pas si une liste de paie contient le Directeur exécutif. L'application envoie cette liste au Président.
- Deux appareils hors ligne peuvent donner le même numéro à un courrier ou à une cote : le serveur refuse le second, et la saisie se refait. Un projet de procès-verbal saisi en même temps sur deux appareils du secrétaire général remplace le premier, sous le même numéro.
- La personne qui administre le projet Firebase garde un accès technique à toute la base.
