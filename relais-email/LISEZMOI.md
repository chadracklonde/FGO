# HUB FGO : relais d'e-mails

Script Google Apps Script qui prévient par e-mail les personnes qui doivent agir, et résume une fois par jour les messages non lus. Il n'est pas déployé, et il n'a été essayé qu'avec de faux services Google (`tests/relais`).

## Mise en service

À faire avec un compte Google de la fondation, désigné par elle.

1. Créer un projet sur script.google.com et y copier `Code.gs` et `appsscript.json`.
2. Dans les propriétés du script, ajouter `PROJET` (identifiant du projet Firebase) et `ADRESSE_APPLICATION`.
3. Ajouter un déclencheur quotidien sur la fonction `resumer`.
4. Déployer comme application web : exécution par le compte de la fondation, accès à tous.
5. Écrire l'adresse du déploiement dans `parametres/relais`, champ `adresse`. L'application n'envoie rien avant.

Un signal sans jeton valable est refusé : l'adresse seule ne permet pas d'envoyer un e-mail.

## À savoir

- Le relais reçoit le jeton de connexion de la personne, valable une heure. Le compte Google qui le porte doit donc être protégé comme un compte d'administration.
- Un compte Google ordinaire écrit à 100 destinataires par jour. Au-delà, l'application garde les signaux et les renvoie plus tard.
- Les e-mails ne portent ni nom, ni montant, ni contenu.
- L'adresse d'une personne désactivée depuis peu peut recevoir un dernier résumé.
