# HUB FGO : installation

## Travailler en local

Il faut Node 22 ou plus et Java 21 ou plus (pour l'émulateur Firestore).

```
npm install
npm test               # règles de calcul et écrans
npm run test:regles    # règles de sécurité, sur l'émulateur
npm run emulateurs     # émulateurs Auth et Firestore
VITE_EMULATEURS=1 npm run dev
```

Aucune de ces commandes ne se connecte à un projet Firebase réel.

## Préparer le projet Firebase

Formule gratuite Spark, sans moyen de paiement.

1. Dans la console Firebase, créer le projet, puis une application web.
2. Authentication : activer « Adresse e-mail/Mot de passe ».
3. Firestore Database : créer la base en mode production.
4. Copier `.env.example` en `.env.local` et y mettre la configuration de l'application web. Ce fichier n'est pas versionné.

## Créer le premier super administrateur

Les règles réservent la création des comptes au super administrateur et à l'administrateur technique. Le premier compte se crée donc dans la console.

1. Authentication > Utilisateurs > Ajouter un utilisateur : adresse et mot de passe. Copier l'UID affiché.
2. Firestore > Commencer une collection `utilisateurs`, avec l'UID comme identifiant du document et ces champs :

| Champ | Type | Valeur |
|---|---|---|
| nom | string | nom de la personne |
| email | string | son adresse |
| role | string | `superadmin` |
| actif | boolean | `true` |
| remplacantJusquau | null | |

3. Se connecter dans l'application. À la première connexion en ligne du super administrateur, les cinq catégories de départ et l'identité de la fondation (à compléter) sont créées.

Le super administrateur est un compte de secours : il peut tout faire, y compris supprimer, et chaque geste demande un motif et reste au journal. Il crée d'abord un compte « Administrateur technique » pour la gestion courante : comptes, paramètres, appareils, journal, sauvegarde. Ce profil ne saisit et n'approuve rien, et ne peut pas donner le rôle de super administrateur.

L'un ou l'autre crée ensuite les autres comptes dans Paramètres > Utilisateurs, et complète l'adresse, le téléphone et l'e-mail de la fondation dans Paramètres > Identité. Ils apparaissent sur les cartes, les tickets et la fiche d'adhésion.

## Régler la date de mise en service

Le super administrateur ou l'administrateur technique règle cette date avant toute reprise des anciens membres. Elle se règle dans Paramètres > Identité.

- Un ancien membre doit avoir une date d'adhésion antérieure à cette date. L'application et les règles de sécurité refusent les autres, pour tous les rôles.
- Tant qu'elle n'est pas réglée, aucun ancien membre ne peut être enregistré. Les nouveaux membres ne sont pas concernés.
- Changer la date ne modifie pas les fiches déjà enregistrées.

## Photos de la page de connexion

Les deux images sont dans le dépôt :

| Fichier | Format |
|---|---|
| `public/photos/connexion-ordinateur.webp` | 1150 × 1080 px |
| `public/photos/connexion-telephone.webp` | 1080 × 480 px |

Elles montrent des personnes reconnaissables. Pour les changer ou les retirer, remplacer ou supprimer ces fichiers. Sans eux, la page de connexion garde un fond bleu.
