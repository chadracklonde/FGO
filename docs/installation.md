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

## Régler la date de mise en service

Le super admin règle cette date avant toute reprise des anciens membres. Tant que l'écran Paramètres n'est pas construit, elle se saisit dans la console : collection `parametres`, document `association`, champ `miseEnService`, type string, au format `AAAA-MM-JJ` (par exemple `2027-02-01`).

- Un ancien membre doit avoir une date d'adhésion antérieure à cette date. L'application et les règles de sécurité refusent les autres, pour tous les rôles.
- Si le champ manque, est vide ou n'a pas ce format, aucun ancien membre ne peut être enregistré. Les nouveaux membres ne sont pas concernés.
- La console ne vérifie pas le format : relire la date après la saisie. Elle s'affiche sur le formulaire d'adhésion, à côté de la case « Membre déjà enregistré avant la mise en service ».
- Changer la date ne modifie pas les fiches déjà enregistrées.

## Avant les premières impressions

Avant d'imprimer la première carte ou le premier reçu, renseigner `VITE_URL_PUBLIQUE` : les codes QR imprimés gardent cette adresse.
