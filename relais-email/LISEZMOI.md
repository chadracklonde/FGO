# Hub FGO : relais d'e-mails

Script Google Apps Script qui prévient par e-mail les personnes qui doivent agir, et résume une fois par jour les messages non lus. Les essais automatiques se font avec de faux services Google (`tests/relais`).

## Mise en service

À faire avec un compte Google de la fondation, désigné par elle.

1. Créer un projet sur script.google.com et y copier `Code.gs` et `appsscript.json`.
2. Dans les propriétés du script, ajouter `PROJET` (identifiant du projet Firebase) et `ADRESSE_APPLICATION` (adresse de la plateforme, en `https://`, sans chemin). Si cette adresse manque ou a une autre forme, les e-mails partent sans lien.
3. Ajouter un déclencheur quotidien sur la fonction `resumer`.
4. Déployer comme application web : exécution par le compte de la fondation, accès à tous.
5. Écrire l'adresse du déploiement dans `VITE_RELAIS_EMAIL`, dans le fichier `.env.local` de l'ordinateur qui construit l'application, puis construire et publier. Ce fichier n'est pas suivi par git : l'adresse ne doit figurer dans aucun fichier du dépôt. Sans elle, aucun e-mail ne part. Le document `parametres/relais` de la base ne sert plus.

## Mettre à jour le script

Quand `Code.gs` change dans le dépôt : ouvrir le projet sur script.google.com, remplacer le contenu de `Code.gs`, enregistrer, puis « Déployer », « Gérer les déploiements », modifier le déploiement existant et choisir « Nouvelle version ». L'adresse reste la même. Un nouveau déploiement donnerait une autre adresse, à reporter dans `.env.local`.

Un signal sans jeton valable est refusé : l'adresse seule ne permet pas d'envoyer un e-mail.

## À savoir

- Le relais reçoit le jeton de connexion de la personne, valable une heure. Le compte Google qui le porte doit donc être protégé comme un compte d'administration.
- Un compte Google ordinaire écrit à 100 destinataires par jour. Au-delà, l'application garde les signaux et les renvoie plus tard.
- Les e-mails ne portent ni nom, ni montant, ni contenu.
- Chaque e-mail contient un lien vers l'écran où agir. Le relais le compose seul : `ADRESSE_APPLICATION`, puis un chemin écrit dans `Code.gs`, et au plus l'identifiant technique de l'objet. L'application ne lui envoie jamais de lien. Le lien demande la connexion et n'approuve rien à lui seul.
- Le relais relit la base avant chaque envoi : une dépense n'est annoncée au comptable que si elle est approuvée, un renvoi que si la demande n'est pas encore corrigée.
- Pendant une délégation du Président, le relais lit les délégations et écrit aussi au secrétaire général, dans les mêmes limites que les règles de la base (dates, prérogative, plafond, retrait).
- L'adresse d'une personne désactivée depuis peu peut recevoir un dernier résumé.
