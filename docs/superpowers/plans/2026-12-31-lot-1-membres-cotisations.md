# Lot 1 : membres, cotisations, reçus et cartes. Plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer les listes, fiches, reçus et cartes sur papier par une application qui fonctionne hors ligne.

**Architecture:** Application React sans serveur propre. Les règles de calcul sont des fonctions pures dans `src/domaine/`, l'accès à Firestore est dans `src/donnees/`, les écrans dans `src/ecrans/`. Les droits sont appliqués par `firestore.rules`.

**Tech Stack:** TypeScript, React, Vite, vite-plugin-pwa, Firebase (Auth, Firestore, Hosting), Vitest, `@firebase/rules-unit-testing` avec l'émulateur, `qrcode`, Capacitor.

**Spec:** `docs/cahier-des-charges.md` (version 1.16)

## Global Constraints

- Formule gratuite de Firebase (Spark) : ni Cloud Functions ni Cloud Storage.
- Interface en français.
- Aucun écran ni document imprimé n'est construit avant la validation de sa maquette (`docs/ecrans.md`).
- La saisie des fiches et des cotisations fonctionne sans connexion. Écriture par `writeBatch`, jamais `runTransaction`, et l'écran n'attend pas la réponse du serveur.
- Montants entiers : USD en cents, CDF en francs. Taux : `1 USD = taux CDF`.
- Mois au format `"AAAA-MM"`, dates au format `"AAAA-MM-JJ"`.
- Numéros `SERIE-000001`, une série par appareil.
- Images : WebP, niveaux de gris pour les souches, 50 Ko au plus.
- Un versement ne se modifie ni ne se supprime.
- Dépôt public : aucune donnée réelle (noms, téléphones, photos, signatures, sceau) dans le code, les tests ou les exemples.
- Commits au nom de Chadrack Londe, sans ligne Co-Authored-By.

## Ordre d'exécution

Les tâches s'enchaînent sans attendre d'accord entre deux. Tâches 1 à 4, puis le calcul, les données et les règles des tâches 5 à 9, puis les écrans dont la maquette est validée (1, 3, 15, 17, 19 et la carte 28). Les autres écrans attendent leur validation.

## Review Focus

1. Deux appareils hors ligne encaissent le même membre : les deux sommes sont réparties sans perte (tâche 3).
2. Taux nul, négatif ou tapé avec un zéro de trop : refus ou alerte (tâche 2).
3. Annulation d'un versement suivi d'autres : la répartition se recalcule (tâche 3).
4. Versement daté du futur : refusé. Versement ancien saisi après coup : accepté (tâche 7).
5. Saisie refusée à la synchronisation : elle reste visible avec son motif (tâche 7).

## Lot suivant

La carte d'agent (lot 2) réutilisera la mise en page, le code QR et la page publique de la tâche 9. Garder `src/impressions/Carte.tsx` séparé des données propres aux membres.

## Mention en bas des écrans

Tous les écrans affichent « Made with love in DRC by Chadrack Londe », avec un lien sur le nom vers https://chadracklonde.vercel.app. Les documents imprimés ne la portent pas.

## Hypothèses à confirmer

- La date d'adhésion est celle du premier versement d'adhésion. Les cotisations commencent le mois qui suit le solde de l'adhésion (partie payée en mai, solde en juillet : première cotisation en août).
- L'impression Bluetooth attend le modèle de l'imprimante. Jusque-là, le reçu s'imprime par la boîte d'impression du système, en 58 ou 80 mm.
- Logo officiel reçu (image de 1 024 px sur fond blanc). Couleurs : bleu `#083a4c`, vert `#1b7a2f`. L'utiliser dans l'application, les impressions, les icônes Android et Windows.

---

### Task 1: Socle de l'application

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `firebase.json`, `firestore.rules`, `.gitignore`, `.env.example`, `src/main.tsx`, `src/App.tsx`, `src/donnees/firebase.ts`
- Test: `tests/socle.test.tsx`

**Interfaces:**
- Produces: `db: Firestore`, `auth: Auth` (cache persistant multi-onglets, émulateurs si `VITE_EMULATEURS=1`) ; scripts `npm test`, `npm run test:regles`, `npm run build`.

- [ ] **Step 1: Test** `affiche l'écran de connexion` : le rendu de `<App/>` sans utilisateur contient les champs « Adresse e-mail » et « Mot de passe ».
- [ ] **Step 2:** `npm test` échoue.
- [ ] **Step 3:** Créer le projet. `firestore.rules` refuse tout. La configuration Firebase vient des variables `VITE_FIREBASE_*`.
- [ ] **Step 4:** `npm test` et `npm run build` réussissent.
- [ ] **Step 5:** Commit « Met en place le socle de l'application ».

### Task 2: Montants, taux et tarifs

**Files:**
- Create: `src/domaine/types.ts`, `src/domaine/montants.ts`, `src/domaine/tarifs.ts`
- Test: `tests/domaine/montants.test.ts`, `tests/domaine/tarifs.test.ts`

**Interfaces:**
- Produces:
  - `type Devise = "USD" | "CDF"`, `type Mois = string`
  - `equivalentCents(montant: number, devise: Devise, taux: number): number`
  - `ecartDeTaux(nouveau: number, dernier: number | null): boolean` (vrai au-delà de 10 %)
  - `interface Tarif { depuis: Mois; adhesionCents: number; cotisationCents: number }`
  - `tarifDuMois(tarifs: Tarif[], mois: Mois): Tarif`

- [ ] **Step 1: Tests**

```ts
expect(equivalentCents(500, "USD", 2800)).toBe(500);
expect(equivalentCents(14000, "CDF", 2800)).toBe(500);
expect(() => equivalentCents(14000, "CDF", 0)).toThrow("Taux invalide");
expect(() => equivalentCents(-1, "USD", 2800)).toThrow("Montant invalide");
expect(ecartDeTaux(28000, 2800)).toBe(true);
expect(ecartDeTaux(2850, 2800)).toBe(false);
const t = [{depuis:"2026-07",adhesionCents:500,cotisationCents:500},{depuis:"2027-03",adhesionCents:700,cotisationCents:700}];
expect(tarifDuMois(t, "2027-02").cotisationCents).toBe(500);
expect(tarifDuMois(t, "2027-03").cotisationCents).toBe(700);
```

- [ ] **Step 2:** `npm test` échoue.
- [ ] **Step 3:** Implémenter, avec arrondi au cent le plus proche.
- [ ] **Step 4:** `npm test` réussit.
- [ ] **Step 5:** Commit « Ajoute les montants et les tarifs ».

### Task 3: Mois dus et répartition

**Files:**
- Create: `src/domaine/mois.ts`, `src/domaine/repartition.ts`
- Test: `tests/domaine/mois.test.ts`, `tests/domaine/repartition.test.ts`

**Interfaces:**
- Consumes: `tarifDuMois`, `Mois`.
- Produces:
  - `interface Periode { de: Mois; a: Mois | null }`
  - `interface SituationCotisant { premierMoisDu: Mois; categories: {categorieId: string; depuis: Mois}[]; sansCotisation: Periode[] }`
  - `interface MoisDu { mois: Mois; duCents: number }`
  - `moisDus(s: SituationCotisant, tarifs: Record<string, Tarif[]>, jusqua: Mois): MoisDu[]`
  - `interface Apport { id: string; date: string; numero: string; cents: number; annule: boolean }`
  - `repartir(s, tarifs, apports: Apport[], moisCourant: Mois, toleranceCents: number): { mois: Mois; duCents: number; payeCents: number; etat: "paye" | "partiel" | "du" }[]`

- [ ] **Step 1: Tests** (membre à 5 $, `premierMoisDu` = 2027-01, mois courant 2027-02)
  - 800 cents : janvier `paye`, février `partiel` avec `payeCents` 300.
  - Deux apports de 500 venant de deux séries, donnés dans un ordre quelconque : janvier et février `paye`.
  - Trois mois payés par trois apports, le premier annulé : janvier et février `paye`, mars `du`.
  - 1 500 cents : mars apparaît, `paye` (avance).
  - Arriéré : `premierMoisDu` = 2026-11 et 500 cents soldent 2026-11 en premier.
  - `sansCotisation` [2027-01 à 2027-01] : janvier absent.
  - Changement de catégorie en 2027-02 (5 $ puis 10 $) : janvier reste dû à 500.
  - Reste de 10 cents avec tolérance 18 : `paye`.
- [ ] **Step 2:** `npm test` échoue.
- [ ] **Step 3:** Implémenter. Trier les apports par `date` puis `numero`. Les mois futurs ne sont ajoutés que tant qu'il reste de l'argent.
- [ ] **Step 4:** `npm test` réussit.
- [ ] **Step 5:** Commit « Calcule les mois dus et la répartition des versements ».

### Task 4: Comptes, rôles et règles de sécurité

**Files:**
- Create: `src/domaine/roles.ts`, `src/donnees/utilisateurs.ts`, `src/ecrans/Connexion.tsx`, `src/ecrans/Utilisateurs.tsx`, `docs/installation.md`
- Modify: `firestore.rules`
- Test: `tests/domaine/roles.test.ts`, `tests/regles/droits.test.ts`

**Interfaces:**
- Produces:
  - `type Role = "superadmin" | "ca_ecriture" | "ca_lecture" | "secretaire" | "comptable" | "directeur" | "secretaire_general"`
  - `interface Utilisateur { uid: string; nom: string; email: string; role: Role; actif: boolean; remplacantJusquau: string | null }`
  - `peutEncaisser(u, date: string)`, `peutEditerFiches(u)`, `peutVerifier(u, encaissePar: string)`, `peutValiderCarte(u)`, toutes `: boolean`
  - `creerCompte(email: string, nom: string, role: Role): Promise<void>` (seconde instance Firebase, puis courriel de réinitialisation)

- [ ] **Step 1: Tests de rôles** selon le tableau de la section 8. Un remplaçant encaisse jusqu'à `remplacantJusquau` inclus, jugé sur la date du versement. `peutVerifier` est faux pour son propre encaissement, vrai pour `directeur` et `secretaire_general`.
- [ ] **Step 2: Tests de règles** : sans compte ou compte inactif, tout est refusé ; le secrétaire crée une fiche et ne crée pas un versement ; le comptable l'inverse ; seul `superadmin` écrit `utilisateurs` ; `cartes/{code}` se lit par `get` sans compte et ne se liste pas ; `versements` refuse `update` et `delete`.
- [ ] **Step 3:** `npm run test:regles` échoue.
- [ ] **Step 4:** Implémenter les fonctions, les règles et les écrans. `docs/installation.md` décrit la création du premier super admin dans la console.
- [ ] **Step 5:** `npm test` et `npm run test:regles` réussissent.
- [ ] **Step 6:** Commit « Ajoute les comptes et les droits d'accès ».

### Task 5: Paramètres et numérotation par appareil

**Files:**
- Create: `src/domaine/numeros.ts`, `src/donnees/appareil.ts`, `src/donnees/parametres.ts`, `src/ecrans/Parametres.tsx`
- Modify: `firestore.rules`
- Test: `tests/domaine/numeros.test.ts`, `tests/regles/numeros.test.ts`

**Interfaces:**
- Produces:
  - `serieSuivante(dernier: string | null): string` (`A`, …, `Z`, `AA`)
  - `formatNumero(serie: string, n: number): string`
  - `enregistrerAppareil(uid: string): Promise<{serie: string}>` (en ligne seulement)
  - `prochainNumero(batch: WriteBatch, type: "recu" | "membre"): string`
  - `interface Categorie { id: string; nom: string; tarifs: Tarif[]; active: boolean }`
  - `interface Association { nom: string; adresse: string; contacts: string; logo: string; signataires: {nom: string; fonction: string; interim: boolean}[]; seuilResteCdf: number; publique: {nom: boolean; photo: boolean; date: boolean; historique: boolean} }`

- [ ] **Step 1: Tests** : `serieSuivante(null)` vaut `"A"`, `serieSuivante("Z")` vaut `"AA"`, `formatNumero("B", 45)` vaut `"B-000045"`. Règles : créer deux fois `numeros/A-000001` échoue la seconde fois.
- [ ] **Step 2:** Les tests échouent.
- [ ] **Step 3:** Implémenter. Chaque numéro crée `numeros/{numero}` dans le même lot, ce qui interdit les doublons. Paramètres écrits par `superadmin`, en ligne.
- [ ] **Step 4:** `npm test` et `npm run test:regles` réussissent.
- [ ] **Step 5:** Commit « Ajoute les paramètres et la numérotation ».

### Task 6: Fiches des membres

**Files:**
- Create: `src/domaine/membre.ts`, `src/domaine/import.ts`, `src/donnees/membres.ts`, `src/donnees/images.ts`, `src/ecrans/Membres.tsx`, `src/ecrans/FicheMembre.tsx`, `src/impressions/FicheAdhesion.tsx`
- Test: `tests/domaine/membre.test.ts`, `tests/domaine/import.test.ts`

**Interfaces:**
- Consumes: `prochainNumero`, `SituationCotisant`.
- Produces:
  - `interface Membre extends SituationCotisant` avec les champs de la section 4, `numero`, `type: "personne" | "groupe"`, `statut: "actif" | "suspendu" | "sorti"`, `situations: string[]`, `dateAdhesion: string | null`
  - `premierMoisApresAdhesion(dateSolde: string): Mois` (date du versement qui solde l'adhésion)
  - `estMineur(dateNaissance: string, aLaDate: string): boolean`
  - `lireListe(csv: string): { lignes: {nom: string; montantCents: number; dateAdhesion: string}[]; erreurs: {ligne: number; motif: string}[] }`
  - `reduireImage(fichier: Blob, o: {largeur: number; gris: boolean; maxOctets: number}): Promise<string>`

- [ ] **Step 1: Tests** : `premierMoisApresAdhesion("2026-12-30")` vaut `"2027-01"` ; une personne née le `2009-01-02` est mineure le `2027-01-01` ; `lireListe("Membre Test;10 USD;03/07/2026\nX;abc;03/07/2026")` rend une ligne (1000 cents, `2026-07-03`) et une erreur à la ligne 2.
- [ ] **Step 2:** Les tests échouent.
- [ ] **Step 3:** Implémenter. La fiche imprimée reprend le modèle : en-tête, champs dans l'ordre, filigrane « F.G.O », déclaration, deux signatures, pied d'adresse. L'import crée des fiches sans versement ni recette.
- [ ] **Step 4:** `npm test` réussit ; une capture de la fiche imprimée est montrée à l'utilisateur.
- [ ] **Step 5:** Commit « Ajoute les fiches des membres ».

### Task 7: Encaissement et annulation

**Files:**
- Create: `src/domaine/versement.ts`, `src/donnees/versements.ts`, `src/donnees/rejets.ts`, `src/ecrans/Encaisser.tsx`, `src/ecrans/EtatCotisations.tsx`
- Modify: `firestore.rules`
- Test: `tests/domaine/versement.test.ts`, `tests/regles/versements.test.ts`

**Interfaces:**
- Consumes: `equivalentCents`, `ecartDeTaux`, `repartir`, `prochainNumero`, `peutEncaisser`.
- Produces:
  - `interface Versement { id: string; numero: string; membreId: string; type: "adhesion" | "cotisation"; montant: number; devise: Devise; taux: number; cents: number; date: string; recu: "electronique" | "manuel"; numeroCarnet: string | null; encaissePar: string; codePublic: string }`
  - `controler(saisie, aujourdhui: string): string[]` (motifs de refus)
  - `encaisser(saisie): Versement`, `demanderAnnulation(versementId: string, motif: string): void`, `approuverAnnulation(versementId: string): void`
  - `adhesionSoldee(apports: Apport[], duCents: number): boolean`

- [ ] **Step 1: Tests** : une date du lendemain est refusée, une date de juillet 2026 est acceptée ; un motif d'annulation vide est refusé ; une demande non approuvée laisse le versement compté ; seuls `directeur` (ou `sg` en son absence) approuvent, jamais l'auteur de la demande ; deux versements d'adhésion de 300 et 200 cents soldent 500. Règles : `encaisser` écrit ensemble `versements/{id}`, `ecritures/{id}`, `numeros/{numero}` et `recus_publics/{code}` ; un remplaçant expiré est refusé.
- [ ] **Step 1 bis: Tests** : adhésion à 500 cents, 300 déjà versés, un versement de 800 cents donne 200 à l'adhésion et 600 aux cotisations à partir du mois suivant ; une cotisation est refusée tant que l'adhésion du nouveau membre n'est pas soldée (les membres repris de l'ancienne liste ne sont pas bloqués). Le surplus est enregistré comme un second versement de type `cotisation` dans le même lot, avec le même numéro de reçu affiché.
- [ ] **Step 2:** Les tests échouent.
- [ ] **Step 3:** Implémenter. La recette porte l'identifiant du versement. L'annulation est un document `annulations/{versementId}` (demande avec motif), complété par `approbations` ; elle ne prend effet qu'une fois approuvée. Un lot refusé est conservé localement avec son motif et affiché dans « Saisies refusées ». L'écran montre le nombre de saisies en attente.
- [ ] **Step 4:** Tests réussis, puis essai dans le navigateur hors ligne : encaisser, recharger, reconnecter, et retrouver le versement dans l'émulateur.
- [ ] **Step 5:** Commit « Enregistre les cotisations, même hors ligne ».

### Task 8: Reçus, souches et vérification

**Files:**
- Create: `src/impressions/Recu.tsx`, `src/ecrans/Souches.tsx`, `src/ecrans/PageRecu.tsx`, `src/domaine/carnet.ts`
- Modify: `firestore.rules`, `src/ecrans/Encaisser.tsx`
- Test: `tests/domaine/carnet.test.ts`, `tests/regles/verification.test.ts`

**Interfaces:**
- Consumes: `Versement`, `reduireImage`, `peutVerifier`.
- Produces:
  - `etatRecu(v: Versement, aSouche: boolean, verifie: boolean): "electronique" | "souche_manquante" | "a_verifier" | "verifie"`
  - `doublonsCarnet(versements: Versement[]): string[]`

- [ ] **Step 1: Tests** : reçu manuel sans photo, `souche_manquante` ; avec photo, `a_verifier` ; deux versements au numéro de carnet « 12 » sont signalés. Règles : la personne qui a encaissé ne crée pas `verifications/{versementId}` ; le directeur le peut.
- [ ] **Step 2:** Les tests échouent.
- [ ] **Step 3:** Implémenter. Question « Voulez-vous un reçu électronique ? » après la saisie. Reçu en 58 ou 80 mm avec somme, devise, taux, équivalent, mois concernés, reste et QR code vers `/r/{codePublic}`. Souche : cadrage, gris, 1 000 px, 50 Ko au plus, aperçu à confirmer.
- [ ] **Step 4:** Tests réussis ; capture du reçu montrée à l'utilisateur.
- [ ] **Step 5:** Commit « Ajoute les reçus et la vérification des souches ».

### Task 9: Cartes de membre

**Files:**
- Create: `src/domaine/carte.ts`, `src/impressions/Carte.tsx`, `src/ecrans/Cartes.tsx`, `src/ecrans/PageCarte.tsx`
- Modify: `firestore.rules`, `src/donnees/versements.ts`
- Test: `tests/domaine/carte.test.ts`, `tests/regles/cartes.test.ts`

**Interfaces:**
- Consumes: `adhesionSoldee`, `estMineur`, `peutValiderCarte`, `Association.publique`.
- Produces: `copiePublique(m: Membre, a: Association, historique: {date: string; cents: number}[], photo: string | null, aujourdhui: string): CartePublique` avec `CartePublique { numero: string; nom?: string; photo?: string; dateAdhesion?: string; categorie?: string; historique?: {date: string; cents: number}[]; resteCents?: number; active: boolean }`

- [ ] **Step 1: Tests** : la copie d'un mineur n'a ni `photo`, ni `historique`, ni `resteCents` ; aucune copie ne contient « situations », « veuve » ou « orphelin » ; une information masquée est absente. Règles : `signatures/{id}` lisible par `superadmin` et `directeur` seulement.
- [ ] **Step 2:** Les tests échouent.
- [ ] **Step 3:** Montrer à l'utilisateur une maquette recto et verso (85,6 × 54 mm) et attendre son accord.
- [ ] **Step 4:** Implémenter : carte proposée quand l'adhésion est soldée, validation avant signature et sceau, sinon impression sans eux ; code aléatoire de 128 bits ; désactivation et remplacement.
- [ ] **Step 5:** Tests réussis.
- [ ] **Step 6:** Commit « Ajoute les cartes de membre et leur page publique ».

### Task 10: Android, Windows et mise en ligne

**Files:**
- Create: `capacitor.config.ts`, `android/`, `tests/e2e/parcours.spec.ts`
- Modify: `vite.config.ts`, `firebase.json`, `docs/installation.md`

**Interfaces:**
- Consumes: l'application complète.

- [ ] **Step 1: Test de bout en bout** sur l'émulateur : créer une catégorie et un membre, encaisser hors ligne 300 puis 200 cents d'adhésion, reconnecter, valider la carte, ouvrir sa page publique sans compte.
- [ ] **Step 2:** `npx playwright test --trace off` réussit.
- [ ] **Step 3:** Activer l'installation PWA (Windows), produire l'APK de test avec Capacitor, documenter son partage par Drive.
- [ ] **Step 4:** Avec l'accord de l'utilisateur et son accès au projet Firebase, déployer les règles puis l'hébergement.
- [ ] **Step 5:** Commit « Prépare les applications Android et Windows ».
