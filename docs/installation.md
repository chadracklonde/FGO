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

Tant que l'écran Utilisateurs n'est pas construit, les autres comptes se créent de la même façon. Valeurs de `role` : `superadmin`, `ca_ecriture`, `ca_lecture`, `secretaire`, `comptable`, `directeur`, `secretaire_general`. Pour un remplaçant du comptable, `remplacantJusquau` reçoit une date `AAAA-MM-JJ`.

Tant que l'écran Paramètres n'est pas construit, l'adresse, le téléphone et l'e-mail de la fondation se saisissent dans la console : collection `parametres`, document `association`, champs `adresse`, `telephone` et `email`. Ils apparaissent sur la carte de membre.

Avant d'imprimer la première carte ou le premier reçu, renseigner `VITE_URL_PUBLIQUE` : les codes QR imprimés gardent cette adresse.
