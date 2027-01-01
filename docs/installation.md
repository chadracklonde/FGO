# Installation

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

## Créer le premier super admin

Les règles réservent la création des comptes au super admin. Le premier se crée donc dans la console.

1. Authentication > Utilisateurs > Ajouter un utilisateur : adresse et mot de passe. Copier l'UID affiché.
2. Firestore > Commencer une collection `utilisateurs`, avec l'UID comme identifiant du document et ces champs :

| Champ | Type | Valeur |
|---|---|---|
| nom | string | nom de la personne |
| email | string | son adresse |
| role | string | `superadmin` |
| actif | boolean | `true` |
| remplacantJusquau | null | |

3. Se connecter dans l'application. À la première connexion en ligne du super admin, les cinq catégories de départ et l'identité de la fondation (à compléter) sont créées.

Le super admin crée ensuite les autres comptes dans Paramètres > Utilisateurs, et complète l'adresse, le téléphone et l'e-mail de la fondation dans Paramètres > Identité. Ils apparaissent sur les cartes, les tickets et la fiche d'adhésion.

## Régler la date de mise en service

Le super admin règle cette date avant toute reprise des anciens membres. Elle se règle dans Paramètres > Identité.

- Un ancien membre doit avoir une date d'adhésion antérieure à cette date. L'application et les règles de sécurité refusent les autres, pour tous les rôles.
- Tant qu'elle n'est pas réglée, aucun ancien membre ne peut être enregistré. Les nouveaux membres ne sont pas concernés.
- Changer la date ne modifie pas les fiches déjà enregistrées.

## Ajouter les photos de la page de connexion

Le dépôt est public et les photos de la fondation n'y sont pas : `public/photos/` est ignoré par git. Avant `npm run build`, y déposer sur le poste qui construit l'application :

| Fichier | Taille |
|---|---|
| `public/photos/connexion-ordinateur.webp` | environ 1200 px de large, 220 Ko au plus |
| `public/photos/connexion-telephone.webp` | 1080 × 480 px, 150 Ko au plus |

- Les deux fichiers sont copiés dans `dist/photos/` et gardés sur l'appareil pour l'usage hors ligne. Après la construction, vérifier qu'ils s'y trouvent.
- S'ils manquent, la construction réussit quand même et la page de connexion garde un fond bleu, sans photo ni légende.
- Retouches admises : recadrage, lumière, couleur et netteté. Les personnes et les objets ne sont pas modifiés. Le voile bleu est ajouté par la feuille de style.

La suite, jusqu'à l'ouverture du site, est décrite dans [mise-en-ligne.md](mise-en-ligne.md).
