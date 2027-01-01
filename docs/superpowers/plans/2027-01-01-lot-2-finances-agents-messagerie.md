# Lot 2 : finances, tableau de bord, agents, messagerie. Plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Suivre l'argent, les agents et les échanges de l'équipe dirigeante dans l'application déjà en service, même hors ligne.

**Architecture:** Même découpage que le lot 1 : calculs purs dans `src/domaine/`, accès à Firestore dans `src/donnees/`, écrans dans `src/ecrans/`, droits dans `firestore.rules`. Chaque opération est un document qui s'ajoute. Les décisions et les annulations sont des documents à part, et les soldes se recalculent. Le relais d'e-mails est un script Google Apps Script sans secret.

**Tech Stack:** celle du lot 1, plus Google Apps Script (`relais-email/`).

**Spec:** `docs/cahier-des-charges.md` (version 1.22, sections 6, 6 bis, 6 ter, 8, 9) et `docs/ecrans.md` (écrans 30 à 44, 57, 58)

## Global Constraints

- Les contraintes du plan du lot 1 restent valables : Spark, français, `writeBatch` sans attendre le serveur, montants entiers (USD en cents, CDF en francs), mois `"AAAA-MM"`, dates `"AAAA-MM-JJ"`, images de 50 Ko au plus, dépôt public sans donnée réelle, commits au nom de Chadrack Londe.
- Le lot 1 est en service avec des personnes réelles. Aucune tâche ne modifie un document existant ni ne change la forme d'une écriture du lot 1. Une règle d'accès existante peut accepter davantage, jamais moins.
- Aucun écran, aucune entrée de menu ni aucun document imprimé avant la validation de sa maquette.
- La clôture, le budget, les comptes de trésorerie, les rubriques et l'annuaire demandent une connexion. Le reste fonctionne hors ligne.
- Taux : `1 USD = taux CDF`, saisi et confirmé à chaque opération, conservé avec elle.
- Aucun montant ni nom d'agent hors des collections réservées. Aucun contenu de message ni montant dans un e-mail.
- Aucun essai sur le projet réel : émulateur seulement.

## Ordre d'exécution

Les tâches 1 à 11 ne dépendent d'aucune maquette et s'enchaînent sans attendre d'accord. Les tâches 12 à 17 attendent la validation des écrans qu'elles nomment.

## Review Focus

1. Une opération de l'année passée arrive d'un appareil hors ligne après la clôture : elle compte dans l'année ouverte, et l'année close ne bouge pas (tâche 2).
2. Une annulation est approuvée après la clôture : une ligne inverse paraît dans l'année ouverte (tâche 2).
3. Une cotisation d'avant le solde d'ouverture est saisie après coup : elle n'est pas comptée deux fois dans la caisse (tâche 2).
4. Deux appareils paient la même dépense : le second paiement est refusé (tâche 3).
5. Toutes les personnes qui approuvent la paie figurent sur la liste : deux approbations croisées la débloquent, et personne n'approuve seul son propre paiement (tâche 7).

## Hypothèses à confirmer

Le code suit la colonne « Retenu ». Une réponse différente se règle dans la tâche citée.

| N° | Question | Retenu | Tâche | Qui tranche |
|---|---|---|---|---|
| H1 | Quelles rubriques ? | Recettes : adhésions, cotisations, dons, remboursements d'avance, autres. Dépenses : rémunérations, avances, impôts et cotisations sociales, aides, activités, loyer, fournitures, transport, communication, frais bancaires, autres | 1 | comptable |
| H2 | Qui saisit les recettes et les dépenses ? | Comptable, super admin, conseil en modification | 1 | utilisateur |
| H3 | Qui règle le solde d'ouverture et clôture l'année ? | Super admin | 1, 2 | utilisateur |
| H4 | Une recette datée d'avant le solde d'ouverture ? | Réputée déjà comprise dans ce solde, montrée à part | 2 | comptable |
| H5 | Une dépense peut-elle être payée en plusieurs fois ou dans une autre devise que celle approuvée ? | Non | 3 | utilisateur |
| H6 | Une dépense sans photo de justificatif ? | Acceptée et signalée | 3 | utilisateur |
| H7 | Un montant au-delà duquel deux approbations sont exigées ? | Aucun | 3 | utilisateur |
| H8 | Comment régulariser une dépense payée puis rejetée ? | Par une annulation approuvée, quand l'argent revient en caisse | 3, 4 | comptable |
| H9 | Change et virement entre caisses : faut-il une approbation ? | Non ; l'annulation en demande une | 4 | utilisateur |
| H10 | Système minimal de trésorerie ou système normal ? | Système minimal. Il demande un bilan, un compte de résultat, des notes annexes et un tableau des dettes et des créances. Le seuil cité est de 30 000 000 FCFA de ressources par an, à vérifier dans le texte officiel | 5 | comptable |
| H11 | Monnaie des états officiels ? | Non décidée : les montants sont donnés en USD, en CDF et en équivalent USD | 5 | comptable |
| H12 | Qui gère les fiches d'agents ? | Super admin et comptable ; le Directeur exécutif et le secrétaire général les lisent | 6 | utilisateur |
| H13 | IPR, CNSS, INPP | Saisis en montants ; la retenue réduit le net, et son versement à l'État est une dépense à part | 7 | comptable |
| H14 | Une avance se retient-elle dans une autre devise ? | Non, dans sa devise seulement | 7 | utilisateur |
| H15 | Les congés changent-ils la paie ? | Non, ils sont seulement notés | 6 | utilisateur |
| H16 | Une carte de service non validée ? | Sa page publique dit « carte non validée » | 8 | utilisateur |
| H17 | Une carte suspendue, expirée, perdue ou annulée ? | Décidé, voir ci-dessous | 8 | tranché |
| H18 | Qui entre dans la messagerie ? | Toute personne active ayant un rôle. Une personne ajoutée à un groupe lit tout l'historique | 9 | utilisateur |
| H19 | Les messages dans la sauvegarde ? | Le forum oui, les conversations non : le super admin n'y a pas accès par l'application | 11 | utilisateur |
| H20 | Compte Google du relais ? | Un compte de la fondation, à désigner ; 100 destinataires par jour avec un compte ordinaire | 10 | utilisateur |

Décisions de l'utilisateur du 1er janvier 2027 :

- La clôture reste bloquée tant qu'un point n'est pas réglé : souche, dépense, appareil non synchronisé, comptage de caisse (tâche 2, écran 34).
- Le secrétaire général valide les cartes de service en l'absence du Directeur exécutif, comme les cartes de membre (tâche 8).
- Page publique : une carte suspendue ou expirée montre la photo, le nom et l'état ; une carte perdue ou annulée ne montre ni photo ni nom (tâche 8, écran 41).
- La personne qui imprime une carte de service coche le support : carte PVC ou feuille A4 à découper (tâche 8, écran 40).

Les autres hypothèses, dont celles sur les droits, restent à confirmer.

Trois points des règles d'accès sont à connaître. Elles ne savent pas additionner les lignes d'une liste de paie : l'application recalcule les totaux et signale un écart à la personne qui approuve. Elles reconnaissent une personne sur la liste par le lien entre son compte et sa fiche d'agent, que le super admin doit donc tenir à jour. Elles ne savent pas non plus parcourir les souches ni les appareils : le blocage de la clôture est vérifié par l'application, et les règles contrôlent seulement la personne, l'année terminée et l'absence de clôture précédente.

---

État au 1er janvier 2027 : tâches 1 à 11 construites, sauf le déploiement du relais. Pour les tâches 4 à 11, les tests et le code ont été écrits ensemble, sans passage préalable en échec ; les contrôles d'accès principaux ont ensuite été retirés un à un des règles pour vérifier que les tests le signalent.

### Task 1: Comptes de trésorerie, rubriques, droits et numéros

**Files:**
- Create: `src/domaine/comptes.ts`, `src/domaine/rubriques.ts`, `src/donnees/finances.ts`
- Modify: `src/domaine/roles.ts`, `src/donnees/appareil.ts`, `firestore.rules`
- Test: `tests/domaine/comptes.test.ts`, `tests/domaine/roles-lot2.test.ts`, `tests/regles/finances.test.ts`

**Interfaces:**
- Consumes: `Caisse`, `Devise`, `Utilisateur`.
- Produces:
  - `type CompteId` (`caisse_usd` … `mobile_cdf`, les six valeurs déjà écrites par le lot 1), `COMPTES: CompteId[]`, `deviseDuCompte(id)`, `nomDuCompte(id)`
  - `interface CompteDeTresorerie { id; actif: boolean; ouverture: number; ouvertLe: string | null; taux: number | null }`, `lireComptes(docs): CompteDeTresorerie[]` (toujours six)
  - `interface Rubrique { id; nom; sens: "recette" | "depense"; active: boolean }`, `RUBRIQUES_DE_DEPART`, `RUBRIQUES_RESERVEES`, `rubriquesASaisir(rubriques, sens)`
  - `peutVoirFinances(u)`, `peutSaisirFinances(u)`, `peutApprouverDepense(u, saisiPar)`, `peutCloturer(u)`, `peutVoirAgents(u)`, `peutGererAgents(u)`, `peutApprouverPaie(u, prepareePar)`, `partieDuTableau(u): "tout" | "membres" | null`
  - `type TypeDeNumero = "recu" | "membre" | "depense" | "agent" | "service"`

- [x] **Step 1: Tests** : un compte absent de la base vaut 0 et reste actif ; `deviseDuCompte("mobile_cdf")` vaut `"CDF"` ; `adhesion`, `cotisation`, `remuneration` et `avance` ne se saisissent pas à la main ; le comptable n'approuve pas sa propre dépense ; le conseil ne voit pas les agents ; un appareil du lot 1 (`{serie, recu, membre}`) donne `A-000001` comme premier numéro de dépense sans perdre ses compteurs.
- [x] **Step 2: Tests de règles** : seul le super admin écrit `comptes` et `rubriques` ; un identifiant de compte inconnu est refusé ; une rubrique ne change pas de sens ; `numeros` accepte les trois nouveaux types et refuse les autres.
- [x] **Step 3:** Les tests échouent.
- [x] **Step 4:** Implémenter.
- [x] **Step 5:** `npm test` et `npm run test:regles` réussissent.
- [x] **Step 6:** Commit « Ajoute les comptes de trésorerie, les rubriques et les droits du deuxième lot ».

### Task 2: Livre des opérations, soldes et clôture

**Files:**
- Create: `src/domaine/livre.ts`
- Modify: `src/donnees/finances.ts`, `firestore.rules`
- Test: `tests/domaine/livre.test.ts`, `tests/regles/finances.test.ts`

**Interfaces:**
- Consumes: tâche 1.
- Produces:
  - `interface Ecriture`, `interface Mouvement`, `interface Exercice { annee; soldes: Record<CompteId, number>; taux: number; par; parNom; le: number }`
  - `interface LigneDuLivre { id; source: "recette" | "depense" | "virement" | "change"; rubrique: string | null; compte: CompteId; date; annee: number; tardive: boolean; annulation: boolean; montant: number; cents: number; libelle: string }` (montants signés)
  - `exerciceDe(annee, creeLe, exercices): number`
  - `tenirLivre(d): { lignes: LigneDuLivre[]; avantOuverture: LigneDuLivre[] }`
  - `soldes(lignes, comptes, jusqua?: { annee?: number; date?: string }): Record<CompteId, number>`
  - `totaux(lignes)`, `parRubrique(lignes)`
  - Dans `src/domaine/cloture.ts` : `interface Comptage`, `controlerComptage`, `caissesACompter`, `souchesARegler`, `appareilsNonSynchronises`, `obstaclesALaCloture(d): string[]`
  - `enregistrerComptage(u, s)` (collection `comptages`), `cloturer(u, annee, soldes, taux, obstacles): Promise<void>` qui refuse tant qu'il reste un obstacle

- [x] **Step 1: Tests**
  - Recette de 2027 reçue après la clôture de 2027 : `annee` 2028, `tardive`, solde de 2027 inchangé.
  - Recette de 2027 annulée avant la clôture : absente. Annulée après : présente en 2027, ligne inverse en 2028, datée du jour de l'annulation.
  - Solde d'ouverture de 10 000 cents au 2027-01-10 : une recette du 2027-01-09 va dans `avantOuverture`, celle du 2027-01-10 compte.
  - Change de 10 000 cents contre 280 000 francs : ni recette ni dépense, deux lignes.
  - Obstacles : année non terminée, année précédente ouverte avec des écritures, dépense payée sans décision, dépense à régulariser, saisies en attente sur l'appareil, souche non vérifiée, appareil non synchronisé, caisse non comptée ou en écart.
- [x] **Step 2: Tests de règles** : `exercices/{annee}` se crée une fois, par le super admin, pour une année terminée ; il ne se modifie ni ne se supprime.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Calcule les soldes des caisses et la clôture annuelle ».

Une opération n'est jamais refusée parce que son année est close. Son année de rattachement se déduit de l'heure de réception par le serveur (`creeLe`, et celle du versement pour les recettes du lot 1). Les recettes du lot 1 ne changent donc pas.

### Task 3: Dépenses, approbation et paiement

**Files:**
- Create: `src/domaine/depenses.ts`, `src/donnees/depenses.ts`
- Modify: `firestore.rules`
- Test: `tests/domaine/depenses.test.ts`, `tests/regles/depenses.test.ts`

**Interfaces:**
- Produces:
  - `interface Depense { id; numero; rubrique; libelle; beneficiaire; date; montant; devise; taux; cents; bon: boolean; saisiPar; saisiParNom; creeLe? }`
  - `type EtatDepense = "a_approuver" | "approuvee" | "rejetee" | "payee" | "a_confirmer" | "a_regulariser" | "annulee"`, `etatDepense(d, decision, payee, annulee)`
  - `controlerDepense(s, aujourdhui): string[]`, `controlerPaiement(s, d, aujourdhui): string[]`, `decouvert(solde, montant): boolean`
  - `saisirDepense(u, s): Depense`, `deciderDepense(u, d, approuve, motif)`, `payerDepense(u, d, s)`, `ajouterPiece(u, depenseId, nature, image)`, `lirePiece(depenseId, nature)`

Collections : `depenses/{id}`, `decisions_depenses/{id}`, `pieces/{id}_facture` et `pieces/{id}_bon`. Le paiement est `ecritures/{id}`, de type `depense`, au même identifiant.

- [x] **Step 1: Tests** : les sept états ; une dépense sur bon sans photo du bon est refusée ; un rejet sans motif est refusé ; un compte en francs ne paie pas une dépense en dollars.
- [x] **Step 2: Tests de règles** : l'auteur n'approuve pas ; le super admin et le conseil n'approuvent pas ; payer avant l'approbation est refusé, sauf sur bon dans le même envoi ; un montant différent du montant approuvé est refusé ; un second paiement est refusé ; une décision ne change pas ; le secrétaire ne lit rien.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute les dépenses, leur approbation et leur paiement ».

### Task 4: Autres recettes, change, virements et annulations

**Files:**
- Create: `src/domaine/operations.ts`, `src/donnees/operations.ts`
- Modify: `firestore.rules`
- Test: `tests/domaine/operations.test.ts`, `tests/regles/operations.test.ts`

**Interfaces:**
- Produces:
  - `controlerRecette(s, aujourdhui)`, `controlerMouvement(s, aujourdhui)`, `tauxDuChange(cents, francs): number`
  - `type Cible = "ecritures" | "mouvements" | "depenses"`, `interface DemandeFinance { id; cible; motif; demandeePar; demandeeParNom; le; rang }`, `interface DecisionFinance { id; approuve; rang; par; le; absenceDirecteur }`
  - `etatDemande(demande, decision): "demande" | "refus" | "annule" | null`, `datesDAnnulation(ecritures, approbations, decisions): Map<string, number>`
  - `enregistrerRecette(u, s)`, `enregistrerMouvement(u, s)`, `demanderAnnulationFinance(u, cible, id, motif, rang)`, `deciderAnnulationFinance(u, demande, approuve)`

- [x] **Step 1: Tests** : un virement garde la devise et le montant ; un change en demande deux ; une recette réservée (`cotisation`) est refusée ; un refus laisse l'opération valable et la demande peut être refaite au rang suivant.
- [x] **Step 2: Tests de règles** : le lot complet d'un versement du lot 1 passe toujours ; une recette liée à un versement ne s'annule que par son reçu ; l'auteur ne décide pas de sa demande ; une dépense annulée ne se paie plus.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute les autres recettes, le change et les annulations des finances ».

### Task 5: Budget, états annuels et export

**Files:**
- Create: `src/domaine/budget.ts`, `src/domaine/etats.ts`, `src/domaine/tableur.ts`
- Modify: `src/donnees/finances.ts`, `firestore.rules`
- Test: `tests/domaine/budget.test.ts`, `tests/domaine/etats.test.ts`, `tests/regles/finances.test.ts`

**Interfaces:**
- Produces:
  - `interface Budget { annee: number; lignes: Record<string, number> }` (cents USD), `comparerBudget(budget, lignes, rubriques, annee)`
  - `etatAnnuel(d): EtatAnnuel` : trésorerie par compte (ouverture, entrées, sorties, mouvements internes, clôture), recettes et dépenses par poste, résultat, écart de change, rubriques sans poste
  - `type Correspondance = Record<string, string>` (rubrique vers poste officiel), lue dans `parametres/etats`
  - `enTableurCsv(entetes: string[], lignes: (string | number)[][]): string`

- [x] **Step 1: Tests** : ouverture + entrées − sorties + mouvements = clôture, pour chaque compte ; ouverture + résultat + écart de change = clôture en équivalent ; une rubrique sans poste est listée ; une cellule `=1+1` est neutralisée ; une dépense sans budget apparaît avec un prévu de 0.
- [x] **Step 2: Tests de règles** : le budget s'écrit par qui saisit les finances, montants entiers positifs, année non close.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute le budget, les états annuels et l'export ».

Les libellés et modèles officiels ne sont pas inventés : ils arrivent avec la correspondance fournie par le comptable.

### Task 6: Fiches des agents

**Files:**
- Create: `src/domaine/agents.ts`, `src/donnees/agents.ts`
- Modify: `firestore.rules`
- Test: `tests/domaine/agents.test.ts`, `tests/regles/agents.test.ts`

**Interfaces:**
- Produces:
  - `interface Agent` (identité, contacts, `matricule`, `fonction`, `service`, `statut: "salarie" | "benevole_indemnise" | "stagiaire" | "benevole"`, `debut`, `fin: string | null`, `membreId: string | null`)
  - `interface Conditions { depuis: Mois; salaire: Somme | null; primes: ({ libelle: string } & Somme)[] }`, `interface Somme { montant: number; devise: Devise }`, `conditionsDuMois(liste, mois)`, `enService(a, mois)`
  - `controlerAgent(a)`, `controlerConge(c)`, `ajouterConditions(liste, nouvelle)`
  - `creerAgent`, `modifierAgent`, `fixerConditions`, `lierCompte(uid, agentId)`, `noterConge`

Collections : `agents`, `remunerations/{agentId}`, `photos_agents`, `contrats`, `conges`, `agents_comptes/{uid}`.

- [x] **Step 1: Tests** : des conditions à effet en mars ne changent pas février ; un agent parti le 15 mars est payé en mars et absent en avril.
- [x] **Step 2: Tests de règles** : le conseil et le secrétaire ne lisent aucune de ces collections ; le Directeur exécutif lit et n'écrit pas ; le matricule ne change pas ; seul le super admin lie un compte.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute les fiches des agents et leurs conditions ».

### Task 7: Avances et liste de paie

**Files:**
- Create: `src/domaine/paie.ts`, `src/donnees/paie.ts`
- Modify: `firestore.rules`
- Test: `tests/domaine/paie.test.ts`, `tests/regles/paie.test.ts`

**Interfaces:**
- Consumes: tâches 3, 4, 6.
- Produces:
  - `interface ElementDePaie { nature: "salaire" | "prime" | "avance" | "retenue"; libelle: string; montant: number; devise: Devise; avanceId?: string }`
  - `interface LigneDePaie { matricule; nom; fonction; elements: ElementDePaie[]; net: Record<Devise, number> }`
  - `interface Paie { id: string; mois: Mois; rang: number; lignes: Record<string, LigneDePaie>; totaux: Record<Devise, number>; prepareePar; prepareeParNom; creeLe? }`, `id` = `"2027-01_1"`
  - `preparerLignes(d): Record<string, LigneDePaie>`, `controlerPaie(p): string[]`, `approbateursRetenus(p, approbations, liens): string[] | null`, `soldeDAvance(a, d): number`, `bulletin(p, agentId)`
  - `demanderAvance`, `envoyerPaie`, `approuverPaie`, `refuserPaie`, `payerPaie`

Le paiement écrit `ecritures/paie_{id}_usd` et `_cdf`, au total du mois, sans nom. Une avance est une dépense de rubrique `avance`, libellée « Avance au personnel », avec son détail dans `avances/{id}`.

- [x] **Step 1: Tests** : net = salaire + primes − avances − retenues, devise par devise ; un net négatif est refusé ; une avance de 100 $ retenue à 40 $ par mois donne 40, 40 puis 20 ; un agent déjà payé ce mois est écarté d'une liste complémentaire ; un approbateur absent de la liste suffit ; un approbateur présent en demande un second.
- [x] **Step 2: Tests de règles** : la personne qui prépare n'approuve pas ; le Directeur exécutif présent sur la liste ne débloque pas seul le paiement, et le débloque avec le secrétaire général ; une liste refusée ne se paie pas ; le total payé est celui de la liste ; personne n'approuve sa propre avance ; le conseil lit la dépense et pas la liste.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute les avances et la liste de paie ».

### Task 8: Cartes de service

**Files:**
- Create: `src/domaine/service.ts`, `src/donnees/service.ts`
- Modify: `firestore.rules`
- Test: `tests/domaine/service.test.ts`, `tests/regles/service.test.ts`

**Interfaces:**
- Produces:
  - `interface CopieService { numero; nom?; photo?; fonction?; service?; matricule?; delivreeLe?; expireLe?; etat: "a_valider" | "valable" | "suspendue" | "perdue" | "annulee" }`
  - `copieService(a, numero, photo, delivreeLe, expireLe)`, `finDeValidite(delivreeLe, mois, finEngagement)`, `verdict(copie, jour)`, `contenuPublic(copie, jour)` (ce que la page affiche), `copieRetiree`, `controlerImpression(support)`, `SUPPORTS`, `codeDeService(chemin): string | null` (lien `/s/CODE`), `manquesDeLaCarte(a, photo)`
  - `preparerCarteService`, `validerCarteService`, `changerEtatService`, `remplacerCarteService`, `noterImpressionService`, `terminerEngagement`

Collections : `cartes_service/{code}` (réservée, avec la copie figée), `services_publics/{code}`, `validations_service/{code}`, `impressions_service`.

- [x] **Step 1: Tests** : la copie n'a ni adresse, ni date de naissance, ni rémunération ; délivrée le 2027-02-28 pour 12 mois, elle expire le 2028-02-28 ; la fin d'engagement borne la validité ; une carte expirée le dit.
- [x] **Step 2: Tests de règles** : sans validation, la copie ne devient pas « valable » ; son contenu ne change pas après sa création ; une carte perdue ou annulée ne revient pas ; une carte suspendue peut revenir ; lecture publique par code, jamais en liste.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute les cartes de service et leur copie publique ».

### Task 9: Messagerie et forum

**Files:**
- Create: `src/domaine/messagerie.ts`, `src/donnees/messagerie.ts`
- Modify: `firestore.rules`
- Test: `tests/domaine/messagerie.test.ts`, `tests/regles/messagerie.test.ts`

**Interfaces:**
- Produces:
  - `interface Personne { uid; nom; role; email; actif }`, `ecartsDAnnuaire(comptes, annuaire): Personne[]`
  - `interface Conversation { id; type: "duo" | "groupe"; titre; membres: string[]; creePar; dernierLe: number; dernierPar: string }`, `idDuo(a, b)`, `nonLu(x, lectures, uid)`, `controlerMessage(texte)`, `controlerGroupe(titre, membres)`, `AVERTISSEMENT`
  - `ouvrirDuo` (n'écrit rien : la conversation naît avec son premier message), `creerGroupe`, `modifierGroupe` (par la personne qui l'a créé), `envoyerMessage`, `creerSujet`, `repondre`, `marquerLu`, `actualiserAnnuaire`

Collections : `annuaire/{uid}`, `conversations/{id}/messages`, `sujets/{id}/reponses`, `lectures/{uid}`.

- [x] **Step 1: Tests** : `idDuo` ne dépend pas de l'ordre ; mon propre message n'est pas « non lu » ; un texte vide ou de plus de 4 000 caractères est refusé.
- [x] **Step 2: Tests de règles** : une personne hors de la conversation ne lit ni n'écrit, même super admin ; un message ne se modifie ni ne se supprime ; deux appareils ouvrent le même duo hors ligne sans refus ; l'auteur d'un message est bien la personne connectée.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Ajoute la messagerie et le forum ».

### Task 10: Relais d'e-mails

**Files:**
- Create: `relais-email/Code.gs`, `relais-email/appsscript.json`, `relais-email/LISEZMOI.md`, `src/donnees/signaux.ts`
- Test: `tests/relais/relais.test.ts`, `tests/donnees/signaux.test.ts`

**Interfaces:**
- Produces: `type TypeDeSignal = "depense" | "annulation" | "annulation_finance" | "carte" | "carte_service" | "paie" | "message" | "sujet" | "lu"`, `signaler(uid, type, id): void`, `envoyerSignaux(uid): Promise<void>` (file gardée sur l'appareil ; rien ne part tant que `parametres/relais` n'a pas d'adresse).

Le relais reçoit le jeton de connexion de l'auteur et lit Firestore avec ce jeton : les règles d'accès décident donc de ce qu'il peut voir, et il n'a besoin d'aucune clé. Il vérifie que l'objet existe, prend les adresses dans `annuaire`, écarte l'auteur et n'envoie qu'une fois par objet et par demande. Les messages non lus sont notés par destinataire et résumés une fois par jour. L'identifiant du projet se règle dans les propriétés du script.

- [x] **Step 1: Tests** : jeton refusé par Firestore, aucun envoi ; second signal identique, aucun envoi ; le texte ne contient ni montant ni contenu ; le résumé du jour part une fois et se vide ; « lu » retire la conversation du résumé ; hors ligne, le signal attend.
- [x] **Step 2:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 3:** Commit « Prépare le relais d'e-mails, non déployé ».
- [ ] **Step 4:** Avec l'accord de l'utilisateur et le compte désigné (H20) : déployer le script et essayer un envoi.

### Task 11: Tableau de bord et lecture des données

**Files:**
- Create: `src/domaine/tableau.ts`, `src/donnees/suivi.ts`
- Modify: `src/domaine/administration.ts`
- Test: `tests/domaine/tableau.test.ts`, `tests/regles/lecture-lot2.test.ts`

**Interfaces:**
- Consumes: `LigneDeCotisation`, `EtatDuMembre`, tâches 2 à 5.
- Produces:
  - `tableauDesMembres(lignes, jour)`, `tableauDesCotisations(lignes, versements, annules, jour)`, `tableauDeLArgent(livre, comptes, jour)`, `aControler(d)`, `evolution(d, mois)`
  - `useFinances(actif)`, `useAgents(actif)`, `useMessagerie(uid, actif)` : écoutes ouvertes par les écrans qui en ont besoin, pas au démarrage
  - `COLLECTIONS_DU_LOT_2` : à ajouter à la sauvegarde avec le premier écran qui écrit dans ces collections

- [x] **Step 1: Tests** : un membre suspendu n'est pas dans le total actif ; un arriéré de 2026 est distinct du dû de 2027 ; la courbe donne 12 mois, zéros compris ; le total des rémunérations vient de la seule rubrique `remuneration`.
- [x] **Step 2: Test de règles** : le super admin lit chaque collection de `COLLECTIONS_DU_LOT_2` ; chaque écoute de `suivi.ts` est permise aux rôles qui voient l'écran.
- [x] **Step 3:** Les tests échouent, puis implémenter, puis ils réussissent.
- [x] **Step 4:** Commit « Calcule le tableau de bord ».

Quota : 50 000 lectures gratuites par jour. Ouvrir les finances relit toutes les écritures après 30 minutes d'absence. À 3 000 écritures, quinze ouvertures prennent près du quotidien : quand une année est close, l'écoute des lignes anciennes est à remplacer par les soldes de clôture.

---

## Écrans, après validation des maquettes

Chaque tâche suit les mêmes étapes : test d'écran avec des données fictives, écran conforme à la maquette, essai hors ligne sur les émulateurs, mise à jour de `docs/ecrans.md`, commit. Les modules se déclarent dans `ECRANS_DES_MODULES`.

### Task 12: Finances (écrans 31 à 35)

**Files:** Create: `src/ecrans/finances/Operations.tsx`, `SaisieDepense.tsx`, `AApprouver.tsx`, `Caisses.tsx`, `Budget.tsx`. Modify: `src/App.tsx`, `src/domaine/administration.ts` (sauvegarde et types d'action du journal), `src/domaine/refus.ts` (renvoi d'une saisie refusée).

- [ ] Saisir une dépense hors ligne, l'approuver avec un autre compte, la payer : le solde baisse une fois.
- [ ] La sauvegarde contient `COLLECTIONS_DU_LOT_2`.

### Task 13: États annuels (écrans 36 et 44)

**Files:** Create: `src/ecrans/finances/Etats.tsx`, `src/impressions/Etats.tsx`. Attend aussi H10, H11 et les modèles du comptable.

- [ ] Les totaux imprimés sont ceux d'`etatAnnuel`, et les rubriques sans poste bloquent l'impression officielle.

### Task 14: Tableau de bord (écran 30)

**Files:** Create: `src/ecrans/Tableau.tsx`.

- [ ] Le secrétaire ne voit que les membres ; la date de la dernière synchronisation est affichée.

### Task 15: Agents (écrans 37 à 41, documents 42 et 43)

**Files:** Create: `src/ecrans/agents/Liste.tsx`, `Fiche.tsx`, `Paie.tsx`, `CarteService.tsx`, `src/ecrans/VerificationService.tsx`, `src/impressions/CarteService.tsx`, `src/impressions/Bulletin.tsx`. Modify: `src/App.tsx` (lien `/s/CODE`).

- [ ] Format 54 × 85,6 mm ; un nom long se réduit ; la page publique dit « expirée » le lendemain de la fin.

### Task 16: Messagerie et forum (écrans 57 et 58, maquettés)

**Files:** Create: `src/ecrans/Messages.tsx`, `src/ecrans/Forum.tsx`. Modify: `src/ecrans/parametres/Utilisateurs.tsx` (annuaire tenu à jour).

- [ ] L'avertissement sur la confidentialité est visible avant le premier message.

### Task 17: Signaux du lot 1 et mise en ligne

**Files:** Modify: `src/donnees/versements.ts` et `src/donnees/cartes.ts` (signaux « annulation » et « carte »), `docs/mise-en-ligne.md`.

- [ ] Sauvegarde téléchargée, tous les tests réussis, accord de l'utilisateur, puis règles et application déployées ensemble.
