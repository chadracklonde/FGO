# Hub FGO : mise en ligne

Une mise en ligne d'essai a été faite le 1er janvier 2027 (base en `europe-west1`, connexion par e-mail, règles et application). Les essais se font avec des données simulées, qui seront supprimées avant la mise en service. Seules des données fictives doivent y entrer d'ici là. Les étapes ci-dessous servent aussi aux mises à jour.

## 1. Configuration

1. Suivre « Préparer le projet Firebase » dans [installation.md](installation.md).
2. Dans `.env.local` :
   - la configuration de l'application web ;
   - `VITE_DOMAINE_COMPTES` : domaine exigé pour les adresses de connexion ;
   - `VITE_URL_PUBLIQUE=https://app.fgeorgesokanda.org` : les codes QR imprimés gardent cette adresse. La régler avant la première carte et le premier reçu ;
   - `VITE_EMULATEURS=0`.
3. Vérifier que `.env.local` et `.firebaserc` ne sont pas suivis par git.

## 2. Vérifications

```
npm test
npm run test:regles
npm run build
```

## 3. Déploiement

Les règles et l'application vont ensemble : une application récente avec d'anciennes règles voit ses saisies refusées.

```
npx firebase login
npx firebase use --add
npx firebase deploy --only firestore:rules,hosting
```

## 4. Adresses

Le site répond à l'adresse `web.app` du projet dès le premier déploiement.

1. Hosting > Ajouter un domaine personnalisé : `app.fgeorgesokanda.org`. Copier les enregistrements DNS proposés chez le gestionnaire du domaine, puis attendre le certificat.
2. Authentication > Paramètres > Domaines autorisés : ajouter `app.fgeorgesokanda.org`. L'adresse `web.app` y figure déjà.

Chaque adresse garde ses propres données hors ligne et reçoit sa propre série de numéros. Demander à chaque personne de toujours ouvrir la même, de préférence `app.fgeorgesokanda.org`. Les codes QR mènent toujours à `VITE_URL_PUBLIQUE`.

## 5. Premiers réglages

1. Créer le premier super administrateur, puis un administrateur technique (voir [installation.md](installation.md)).
2. Paramètres > Identité : coordonnées, signataires, date de mise en service.
3. Paramètres > Signature : le Directeur exécutif et le secrétaire général enregistrent chacun leur signature depuis leur compte. Le Directeur exécutif ou le super administrateur enregistre le sceau. Les images ne vont jamais dans le dépôt.
4. Paramètres > Utilisateurs : créer les comptes et donner les rôles. Les boîtes e-mail doivent exister.
5. Membres > Importer une liste : reprendre les anciens membres, puis compléter les fiches.
6. Paramètres > Sauvegarde : télécharger une première copie.

## 6. Essais sur place

- Installer l'application sur un téléphone Android (menu du navigateur > Installer l'application), couper internet, encaisser, puis rétablir la connexion.
- Imprimer une carte, une fiche A4 et un ticket sur les imprimantes de la fondation.
- Scanner le code QR d'une carte et d'un reçu avec un téléphone sans compte.

L'application Android en fichier APK n'est pas préparée. L'installation depuis le navigateur donne la même application.
