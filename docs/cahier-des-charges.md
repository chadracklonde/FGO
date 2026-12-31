# Cahier des charges : hub de gestion d'association

Version 0.1 (ébauche), 31 décembre 2026. Nom de la plateforme à choisir.

Les points marqués « proposition » viennent de la rédaction et attendent une validation.

## 1. Objet

Une plateforme tout-en-un qui assiste l'association dans sa gestion courante. La première version couvre les membres, les adhésions, les cotisations et les finances. D'autres modules pourront s'ajouter.

L'application est en français.

## 2. Modules

1. Paramètres
2. Membres et adhésions
3. Cotisations et reçus
4. Finances
5. Cartes de membre et QR code
6. Utilisateurs et droits d'accès

## 3. Paramètres

Les réglages sont saisis dans l'application, sans intervention d'un développeur.

- Catégories de membres : nom, montant d'adhésion, montant de la cotisation mensuelle. Aucune catégorie ni aucun montant n'est imposé au départ.
- Proposition : deux champs de montant, le second prérempli avec le premier, car aujourd'hui la cotisation mensuelle est égale au montant d'adhésion.
- Proposition : un nouveau montant s'applique à partir de sa date d'effet et laisse intacts les reçus déjà émis. Une catégorie déjà utilisée peut être désactivée, pas supprimée.
- Identité de l'association : nom, logo, adresse, signataires.
- Devise.
- Rubriques de recettes et de dépenses.
- Informations visibles sur la page publique du QR code.

## 4. Membres et adhésions

Chaque membre a une fiche dans la base de données.

Contenu de la fiche (à remplacer par le modèle que fournira l'association) :

- numéro de membre, unique et attribué par le système ;
- nom, photo, sexe, date de naissance, adresse, téléphone ;
- catégorie ;
- situation (orphelin, veuf ou veuve, commerçant, autre) ;
- date d'adhésion, statut (actif, suspendu, sorti) ;
- historique des cotisations et des reçus.

Proposition : la catégorie fixe les montants, la situation sert à identifier la personne.

Fonctions : saisir, modifier, rechercher, filtrer par catégorie ou situation, imprimer la fiche selon le modèle, avec le logo.

## 5. Cotisations et reçus

- Le paiement de l'adhésion et chaque cotisation sont enregistrés sur la fiche du membre.
- Les mois se règlent à la suite, jusqu'en décembre. Un versement peut couvrir plusieurs mois. Une nouvelle année commence après la clôture.
- La fiche montre les mois payés et les mois dus.
- Chaque versement produit un reçu numéroté, à imprimer ou à envoyer.
- Chaque versement crée automatiquement une recette dans le module Finances.
- Proposition : un reçu ne s'efface pas. Une erreur se corrige par une annulation motivée, qui annule aussi la recette et reste visible.

## 6. Finances

### 6.1 Options étudiées

| Option | Contenu | Avantage | Limite |
|---|---|---|---|
| A | Livre de recettes et de dépenses | Rapide à apprendre | Aucune prévision |
| B | A, plus un budget annuel par rubrique | Montre l'écart entre prévu et réalisé | Demande de préparer un budget chaque année |
| C | Comptabilité complète en partie double | États financiers complets | Demande un comptable formé |

Recommandation : option B, avec un budget facultatif. L'association peut commencer par les recettes et les dépenses, puis saisir un budget quand elle est prête.

Si l'association relève de l'espace OHADA, le référentiel applicable est le SYCEBNL (système comptable des entités à but non lucratif), en vigueur depuis le 1er janvier 2024. Il prévoit un système minimal de trésorerie pour les petites entités ([annonce de l'OHADA](https://ohada.org/disponibilite-de-lacte-uniforme-relatif-au-systeme-comptable-des-entites-a-but-non-lucratif)). Les rubriques et les états seront à faire valider par un comptable avant la construction.

### 6.2 Fonctions

- Comptes de trésorerie : caisse, banque, monnaie mobile.
- Saisie des recettes (cotisations automatiques, dons, autres) et des dépenses, avec la photo du justificatif.
- Budget annuel facultatif par rubrique.
- Rapports : journal, solde par compte, recettes et dépenses par rubrique sur une période, budget comparé au réalisé, membres en retard.
- Export en PDF et en tableur.
- Clôture annuelle : l'année close n'est plus modifiable et les soldes sont reportés.

## 7. Cartes de membre et QR code

À chaque adhésion, le système génère une carte de membre selon le modèle que fournira l'association.

La carte porte un QR code qui ouvre une page publique : nom, photo, date d'adhésion, historique des cotisations.

Propositions :

- chacune de ces informations peut être masquée dans les paramètres ;
- la situation (orphelin, veuf) n'apparaît jamais sur la page publique ;
- pour un membre mineur, la photo et l'historique sont masqués ;
- l'adresse de la page contient un code aléatoire, impossible à deviner à partir du numéro de membre ;
- une carte perdue peut être désactivée et remplacée.

## 8. Utilisateurs et droits d'accès

| Rôle | Membres et cotisations | Finances | Paramètres et comptes |
|---|---|---|---|
| Super admin | écriture | écriture | écriture |
| Conseil d'administration, modification | écriture | écriture | lecture |
| Conseil d'administration, lecture | lecture | lecture | aucun |
| Secrétaire | écriture | aucun | aucun |
| Comptable, chargé des finances | lecture | écriture | aucun |

La répartition du détail (lecture ou aucun accès) est une proposition. Seul le super admin crée les comptes et attribue les rôles.

Proposition : un journal garde la trace de qui a créé, modifié ou annulé quoi, et quand.

## 9. Technique

Choix proposé par l'association : Firebase.

- Application web utilisable sur ordinateur et téléphone (proposition).
- Authentification Firebase pour les comptes, Firestore pour la base de données, Cloud Storage pour les photos et justificatifs, Firebase Hosting pour la mise en ligne.
- Les droits d'accès sont contrôlés par les règles de sécurité côté serveur, et pas seulement dans l'écran.
- La numérotation des reçus et la page du QR code passent par Cloud Functions.
- Cloud Storage et Cloud Functions exigent la formule Blaze, à l'usage avec un quota gratuit, donc un moyen de paiement ([tarifs Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)). Prévoir une alerte de budget.
- Sauvegarde régulière des données.

### Autres voies

Supabase (base relationnelle, plus commode pour les rapports comptables) ou un serveur propre avec base de données (contrôle complet, mais à administrer). Firebase reste le choix retenu : peu d'administration et comptes utilisateurs intégrés.

## 10. Hors de la première version (proposition)

Espace personnel où le membre se connecte, paiement en ligne, envoi automatique de rappels.

## 11. À fournir par l'association

- Modèle de la carte de membre.
- Modèle de la fiche de membre.
- Logo et identité.
- Modèle de reçu, s'il en existe un.

## 12. Questions ouvertes

1. Dans quel pays l'association est-elle enregistrée ? Est-ce une association ou une fondation ?
2. Qui encaisse et saisit les cotisations : le secrétaire, le comptable ou les deux ?
3. Un membre qui adhère en mai doit-il les mois à partir de mai ?
4. Les mois impayés en décembre restent-ils dus l'année suivante ?
5. Une seule devise, ou deux avec un taux de change ?
6. La connexion internet est-elle fiable là où la saisie se fera ?
7. Une dépense doit-elle être approuvée avant d'être payée ? Par qui ?
