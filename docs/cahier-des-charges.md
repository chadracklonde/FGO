# Cahier des charges : hub de gestion d'association

Version 1.25, 1er janvier 2027. Nom de la plateforme à choisir.

La version 1.2 est validée, avec les points qu'elle marquait « proposition ». Les ajouts suivants viennent des demandes et réponses données depuis.

## 1. Objet

Une plateforme tout-en-un pour la Fondation Georges Okanda (FGO), asbl établie à Kindu (RDC). Elle assiste la fondation dans sa gestion courante. La première version couvre les modules de la section 2. D'autres modules pourront s'ajouter.

L'application est en français.

L'adresse de l'application est `https://app.fgeorgesokanda.org`. Les codes QR imprimés sur les cartes et les reçus pointent vers elle.

Un nouveau membre paie l'adhésion au tarif de sa catégorie. Un autre montant n'est accepté que pour un membre déjà enregistré avant la mise en service. Le secrétaire peut enregistrer ces anciens membres. Après la création de la fiche, seuls le super admin et le conseil en modification peuvent changer la date et le montant de l'adhésion. Le super admin règle la date de mise en service dans les paramètres : un ancien membre a une date d'adhésion antérieure à cette date, et aucun ancien membre ne peut être enregistré tant qu'elle n'est pas réglée.

Le pied de page de chaque écran porte la mention « Made with love in DRC by Chadrack Londe », le nom renvoyant vers [chadracklonde.vercel.app](https://chadracklonde.vercel.app).

## 2. Modules

1. Paramètres
2. Membres et adhésions
3. Cotisations et reçus
4. Finances
5. Cartes de membre et QR code
6. Utilisateurs et droits d'accès
7. Tableau de bord
8. Agents et rémunérations
9. Bénéficiaires et aides
10. Activités et projets
11. Dons et donateurs
12. Inventaire
13. Communication
14. États annuels
15. Messagerie et forum internes

## 3. Paramètres

Les réglages sont saisis dans l'application, sans intervention d'un développeur.

- Catégories de membres : nom, montant d'adhésion, montant de la cotisation mensuelle. Les noms et les montants restent modifiables. Catégories saisies au départ, la cotisation mensuelle étant égale à l'adhésion : Membre simple 1 USD ; Membre physique 5 USD ; Membre des bureaux 10 USD ; Membre du conseil d'administration 100 USD ; Président du conseil d'administration 200 USD.
- Proposition : deux champs de montant, le second prérempli avec le premier, car aujourd'hui la cotisation mensuelle est égale au montant d'adhésion.
- Proposition : un nouveau montant s'applique à partir de sa date d'effet et laisse intacts les reçus déjà émis. Une catégorie déjà utilisée peut être désactivée, pas supprimée.
- Identité de l'association : nom, logo, adresse, signataires (nom, fonction, mention « a.i. » pour un intérim).
- Devises : dollar (USD) et franc congolais (CDF). Les montants des catégories sont en dollars (proposition).
- Rubriques de recettes et de dépenses.
- Informations visibles sur la page publique du QR code.

## 4. Membres et adhésions

Chaque membre a une fiche dans la base de données.

Contenu de la fiche, d'après le modèle vierge de la fondation :

- numéro de fiche suivi de l'année, et photo ;
- nom, post-nom et prénom ;
- lieu et date de naissance, sexe, état civil ;
- profession, niveau d'études ;
- adresse, téléphone, e-mail ;
- province d'origine, nationalité ;
- qualité ou fonction ;
- déclaration d'avoir lu le statut et le règlement, date, signature du membre et de la Direction Exécutive.

Champs ajoutés (proposition) : catégorie, situation (orphelin, veuf, commerçant, autre), statut (actif, suspendu, sorti), type de membre (personne ou groupe, car la liste actuelle compte un groupe d'amis).

La fiche imprimée reprend le modèle : logo, en-tête, filigrane « F.G.O » et adresse en pied de page. La déclaration est préremplie.

Proposition : la catégorie fixe les montants, la situation sert à identifier la personne.

Fonctions : saisir, modifier, rechercher, filtrer par catégorie ou situation, imprimer la fiche selon le modèle, avec le logo.

Reprise de l'existant (proposition) : importer la liste actuelle des adhérents (noms, montant, date d'adhésion) et compléter les fiches ensuite.

## 5. Cotisations et reçus

- Le paiement de l'adhésion et chaque cotisation sont enregistrés sur la fiche du membre.
- À l'encaissement, on choisit « Adhésion » ou « Cotisation ». Une somme supérieure au reste de l'adhésion est acceptée : le surplus va aux cotisations, et le reçu montre les deux parts.
- Un nouveau membre ne peut pas cotiser tant que son adhésion n'est pas entièrement payée.
- Les mois se règlent à la suite, jusqu'en décembre. Un versement peut couvrir plusieurs mois. Une nouvelle année commence après la clôture.
- Un membre peut payer une partie d'un mois. Chaque mois est alors payé, partiel ou dû.
- Un versement solde d'abord le mois impayé le plus ancien, et le surplus passe au mois suivant, y compris sur l'année suivante.
- Les mois impayés en décembre restent dus l'année suivante. La clôture des comptes ne les efface pas, et la fiche les affiche avec leur année.
- Pour les membres déjà inscrits, les cotisations passées sont saisies à la main, avec leur date réelle. Chaque fiche porte le premier mois dû, prérempli avec le mois qui suit le solde de l'adhésion et modifiable.
- La fiche montre les mois payés, les mois partiels avec leur reste et les mois dus.
- Le reçu indique le montant versé, les mois concernés et le reste à payer.
- Exemple avec une cotisation de 5 $ : un versement de 8 $ solde janvier et laisse 2 $ à payer sur février.
- Le comptable encaisse et saisit les cotisations. Le super admin peut autoriser temporairement un remplaçant, par exemple le secrétaire. Un remplaçant ne vérifie pas ses propres encaissements.
- Chaque versement produit un reçu numéroté, à imprimer (dont sur une petite imprimante à tickets) ou à envoyer.
- Le reçu reprend le carnet actuel : numéro, nom du membre (M., Mme, Mlle), somme, motif, lieu, date et signature. Une version étroite est prévue pour l'imprimante à tickets.
- Chaque versement crée automatiquement une recette dans le module Finances.
- Un reçu ne s'efface pas. Une erreur se corrige par une annulation : le comptable la demande avec un motif, le Directeur exécutif l'approuve (le secrétaire général en son absence). Tant qu'elle n'est pas approuvée, le versement compte toujours. L'annulation annule aussi la recette et reste visible.

### 5.1 Reçu électronique ou manuel

À l'enregistrement d'un versement, l'application demande : « Voulez-vous un reçu électronique ? »

- Oui : le reçu est imprimé ou envoyé.
- Non, ou impression impossible : l'agent remplit le reçu du carnet, signe la souche, saisit son numéro et la photographie avec l'application.

Règles (proposition) :

- Un versement avec reçu manuel reste marqué « souche manquante » tant que la photo n'est pas ajoutée.
- Le numéro du carnet est enregistré à côté du numéro du système. Un numéro de carnet saisi deux fois est signalé, au plus tard à la synchronisation.
- Toute souche est vérifiée. Le vérificateur compare son montant au montant saisi et marque le reçu « vérifié ». Le vérificateur est le Directeur exécutif, qui contrôle les souches et la caisse.
- La photo est prise et conservée même hors ligne. L'application la recadre sur la souche, la passe en niveaux de gris et la compresse (WebP, 1 000 pixels de large, 30 à 50 Ko). L'agent contrôle qu'elle reste lisible avant de valider.
- Les justificatifs de dépense sont compressés de la même façon.

## 6. Finances

### 6.1 Options étudiées

| Option | Contenu | Avantage | Limite |
|---|---|---|---|
| A | Livre de recettes et de dépenses | Rapide à apprendre | Aucune prévision |
| B | A, plus un budget annuel par rubrique | Montre l'écart entre prévu et réalisé | Demande de préparer un budget chaque année |
| C | Comptabilité complète en partie double | États financiers complets | Demande un comptable formé |

Recommandation : option B, avec un budget facultatif. L'association peut commencer par les recettes et les dépenses, puis saisir un budget quand elle est prête.

La RDC est membre de l'OHADA. Le référentiel applicable est donc le SYCEBNL (système comptable des entités à but non lucratif), en vigueur depuis le 1er janvier 2024. Il prévoit un système minimal de trésorerie pour les petites entités ([annonce de l'OHADA](https://ohada.org/disponibilite-de-lacte-uniforme-relatif-au-systeme-comptable-des-entites-a-but-non-lucratif)). Les rubriques et les états seront à faire valider par un comptable avant la construction.

### 6.2 Fonctions

- Comptes de trésorerie : caisse, banque, monnaie mobile.
- Saisie des recettes (cotisations automatiques, dons, autres) et des dépenses, avec la photo du justificatif.
- Budget annuel facultatif par rubrique.
- Rapports : journal, solde par compte, recettes et dépenses par rubrique sur une période, budget comparé au réalisé, membres en retard.
- Export en PDF et en tableur.
- Clôture annuelle : l'année close n'est plus modifiable et les soldes sont reportés.
- La clôture reste bloquée tant qu'un point n'est pas réglé : souche manquante, à vérifier ou en écart, dépense payée sans décision ou à régulariser, appareil qui n'a pas joint le serveur depuis la fin de l'année, caisse non comptée ou dont le comptage diffère du solde. L'application donne la liste des points. Un appareil perdu se retire dans les paramètres.

#### Approbation des dépenses

- Une dépense est approuvée avant d'être payée, par le comptable, le Directeur exécutif ou le secrétaire général.
- La personne qui a saisi la dépense ne l'approuve pas. Le comptable n'approuve donc pas ses propres dépenses. Seul le super admin fait exception, au nom d'une autre personne (voir la section 8).
- Sans connexion, l'approbation est donnée sur un bon signé, photographié avec la dépense, puis confirmée dans l'application après synchronisation.
- Une dépense déjà payée puis rejetée reste dans la caisse, marquée « rejetée, à régulariser ».

#### États annuels

- À la clôture, l'application prépare les états prévus par le SYCEBNL, selon le système applicable à la fondation (système minimal de trésorerie pour une petite entité).
- Elle reprend les écritures, les soldes des caisses, l'inventaire et le registre des donateurs.
- Un comptable fournit les modèles officiels et la correspondance avec les rubriques, puis vérifie les états avant leur signature.
- Export en PDF et en tableur.

### 6.3 Deux devises et taux de change

- Chaque opération est saisie en dollars ou en francs.
- À chaque enregistrement, l'application demande le taux (1 USD = x CDF). Le comptable, ou son remplaçant, le saisit.
- Le taux est conservé avec l'opération. Un nouveau taux ne modifie aucune opération passée.

Précautions (proposition) :

- Le dernier taux saisi est proposé et doit être confirmé. Un écart de plus de 10 % avec lui déclenche une alerte.
- Chaque devise a sa caisse et son solde. Les rapports montrent les deux soldes, puis les équivalents au taux de chaque opération.
- Changer des francs en dollars est une opération de change entre deux caisses, et non une recette ou une dépense.
- L'équivalent est arrondi au cent. En francs, un petit reste dû à la monnaie disponible compte comme payé ; le seuil est réglable (500 CDF au départ).
- Une erreur de taux se corrige par une annulation et une nouvelle saisie.
- Le reçu indique la somme reçue, sa devise, le taux et l'équivalent en dollars.
- La monnaie des états comptables officiels est à confirmer par un comptable.

### 6.4 Tableau de bord

Il résume la situation de la fondation et son évolution.

| Partie | Indicateurs |
|---|---|
| Membres | total, répartition par catégorie et par situation, nouvelles adhésions du mois et de l'année |
| Cotisations | attendu et encaissé, membres à jour, partiels et en retard, arriérés des années passées |
| Argent | recettes et dépenses du jour, du mois et de l'année, solde de chaque caisse en USD et en CDF |
| Budget | prévu et réalisé, si un budget est saisi |
| Contrôle | souches à vérifier ou manquantes, cartes à valider, dépenses à approuver |
| Évolution | courbes mensuelles des membres, des recettes et des dépenses |

- Les membres du conseil d'administration le consultent, qu'ils aient un accès en lecture ou en modification. Le Directeur exécutif, le secrétaire général, le comptable et le super admin aussi.
- Proposition : le secrétaire voit la partie Membres.
- Il affiche la date de la dernière synchronisation, car les saisies faites hors ligne sur un autre appareil n'y figurent pas encore.

## 6 bis. Agents et rémunérations (proposition)

Module qu'on active dans les paramètres.

### Fiche de l'agent

- identité, photo, contacts ;
- la fondation emploie à la fois des salariés et des bénévoles recevant des primes ;
- fonction, service, statut (salarié, bénévole indemnisé, stagiaire, bénévole) ;
- dates de début et de fin, contrat ou lettre d'engagement photographié ;
- salaire de base et primes, avec leur devise et leur date d'effet ;
- lien avec la fiche de membre, si l'agent est aussi membre ;
- historique des paiements, des avances et des congés.

### Paiements

- Chaque mois, l'application prépare la liste à payer : salaire, primes, moins avances et retenues.
- La liste est approuvée, puis payée. Nul n'approuve son propre paiement, le super admin non plus.
- Chaque paiement crée une dépense dans les Finances et un bulletin ou un reçu, signé par l'agent.
- Une avance est suivie jusqu'à son remboursement complet.
- Les impôts et cotisations sociales dus en RDC (IPR, CNSS, INPP) sont saisis en montants. Leur calcul est à définir avec un comptable.

### Accès

Les fiches et les montants sont réservés au super admin, au comptable, au Directeur exécutif et au secrétaire général. Le conseil d'administration voit le total des rémunérations dans le tableau de bord. Le détail des paiements est conservé à part des écritures : la dépense ne porte que le total du mois.

La liste à payer approuvée vaut approbation de la dépense.

### Carte d'agent (carte de service)

- Créée depuis la fiche de l'agent. Un formulaire complète ce que la carte demande : photo, fonction, service, matricule, date de délivrance et date de fin de validité.
- Format vertical retenu (54 × 85,6 mm), pour salariés et bénévoles.
- Recto : symbole et nom de la fondation, numéro de carte, photo, noms, fonction, lieu et date de naissance, service, matricule, adresse, code QR, date de délivrance, date de fin de validité, et signature, nom et titre de la personne qui a validé la carte.
- Verso : logo complet, demande d'assistance au porteur, numéro à appeler si la carte est retrouvée, adresse et contacts de la fondation.
- Un nom ou une adresse trop longs sont réduits automatiquement pour ne pas déborder.
- Validité d'un an, réglable (proposition).
- Le Directeur exécutif valide la carte. En son absence, le secrétaire général la valide et le déclare, comme pour une carte de membre.
- États : validée, imprimée, suspendue, perdue, annulée, expirée. Le remplacement d'une carte perdue désactive l'ancien code QR. Les impressions sont enregistrées.
- À l'impression, la personne coche le support : carte PVC (imprimante à cartes, par exemple Evolis) ou feuille A4 à découper. Le choix est enregistré avec l'impression.
- Le code QR ouvre une page publique qui dit si la carte est valable et montre la photo, les noms, la fonction, le service, le matricule, le numéro de carte et les dates. L'adresse, la date de naissance et la rémunération n'y figurent jamais.
- Pour une carte suspendue ou expirée, cette page montre la photo, le nom et l'état. Pour une carte perdue ou annulée, elle ne montre ni photo ni nom.
- La carte est retirée à la fin de l'engagement : elle passe à « annulée ».

## 6 ter. Mission de la fondation (proposition)

### Bénéficiaires et aides

- Fiche par bénéficiaire : identité, photo, situation (orphelin, veuf ou veuve, autre), tuteur pour un mineur, besoins, lien avec la fiche de membre.
- Aides remises : date, nature (argent, vivres, frais scolaires, soins, autre), valeur, projet, signature ou photo de la décharge.
- Une aide en argent ou achetée devient une dépense, soumise à la même approbation.
- Ces fiches sont réservées au super admin, au secrétaire, au Directeur exécutif et au secrétaire général. Le conseil d'administration voit des totaux. Elles n'apparaissent sur aucune page publique.

### Activités et projets

- Nom, objectif, dates, responsable, état (prévu, en cours, terminé).
- Budget du projet. Les dépenses, les dons et les aides peuvent y être rattachés.
- Fiche de clôture : ce qui a été fait, nombre de bénéficiaires, photos réduites, dépenses face au budget.

### Dons et donateurs

- Registre des donateurs : nom ou anonyme, contacts, date, montant et devise, ou description et valeur d'un don en nature.
- Un don peut être réservé à un projet. L'application montre ce qui en reste.
- Chaque don reçoit un reçu. Un don en argent devient une recette, un bien durable entre à l'inventaire.

### Inventaire

- Bien, numéro, date et mode d'acquisition (achat ou don), valeur, emplacement, détenteur, état.
- Sortie avec motif et approbation. Inventaire annuel à cocher.

### Communication

- Annonces et rappels de cotisation préparés par l'application, à partir de modèles, pour un membre ou un groupe.
- Envoi par WhatsApp ou SMS depuis le téléphone, confirmé par l'utilisateur. L'envoi automatique est payant et reste pour plus tard.

### Messagerie et forum internes (à construire après le premier lot)

- Chat en texte pour l'équipe dirigeante : conversations à deux et en groupe, messages non lus.
- Forum : sujets et réponses.
- Écriture possible hors ligne, envoi au retour du réseau.
- L'application ne sonne pas quand elle est fermée. Les urgences passent par WhatsApp.
- Les messages ne sont pas chiffrés de bout en bout : la personne qui administre Firebase peut les lire. Les utilisateurs en sont informés.
- Un message envoyé ne se modifie pas.
- Proposition : l'équipe dirigeante réunit le conseil d'administration, le Directeur exécutif, le secrétaire général, le secrétaire, le comptable et le super admin.
- Images et sonnerie : à réexaminer plus tard.

### Notifications par e-mail (avec la messagerie et le forum)

- Envoi immédiat à qui doit agir : dépense à approuver, annulation de reçu à approuver, carte à valider.
- Une fois par jour : un résumé des messages et des sujets non lus.
- L'e-mail part quand l'appareil de l'auteur est connecté. Il ne reprend pas le contenu du message ni de montant.
- Envoi par un relais Google Apps Script depuis un compte de la fondation, sans frais. Un compte Google ordinaire écrit à 100 destinataires par jour, un compte Google Workspace à 1 500 ([quotas](https://developers.google.com/apps-script/guides/services/quotas)). À essayer avant de s'y engager.

## 7. Cartes de membre et QR code

La fiche d'un membre montre un aperçu de sa carte, même si l'adhésion n'est pas soldée. L'aperçu porte en travers la mention « APERÇU, non valable », n'a ni code QR, ni signature, ni sceau, ne s'imprime pas, et le montant restant à payer figure à côté.

La fiche est créée dès le premier versement. La carte est délivrée quand l'adhésion est entièrement payée. Le système génère alors la carte de membre à partir du modèle actuel, avec un design amélioré, au format horizontal (85,6 × 54 mm). La maquette de cette carte est validée (recto : photo, numéro, code QR ; verso : laissez-passer).

- Recto : logo, nom de la fondation, Direction Exécutive, adresse et contacts, photo, noms, lieu et date de naissance, fonction, adresse du membre, lieu et date de délivrance, signataire.
- Verso : « Laissez-passer », avec la demande d'assistance aux autorités civiles et militaires.
- Ajouts validés avec la maquette : numéro de membre et QR code.

La carte porte un QR code qui ouvre une page publique : nom, photo, date d'adhésion, historique des cotisations, numéro de carte, catégorie, mention « Carte valable » et reste à payer.

Propositions :

- chacune de ces informations peut être masquée dans les paramètres ;
- la situation (orphelin, veuf) n'apparaît jamais sur la page publique ;
- pour un membre mineur, la photo et l'historique sont masqués ;
- l'adresse de la page contient un code aléatoire, impossible à deviner à partir du numéro de membre ;
- une carte perdue peut être désactivée et remplacée.

## 7 bis. Signatures et sceau

| Document | Signature et sceau | Preuve d'authenticité |
|---|---|---|
| Fiche d'adhésion | à la main, sur la fiche imprimée | signatures manuscrites, fiche signée conservée |
| Reçu | aucun sceau, nom de la personne qui encaisse | numéro unique et QR code |
| Carte de membre, carte de service | signature, nom et titre de la personne qui valide la carte, avec le sceau | QR code |

- Sans validation, la carte s'imprime sans signature ni sceau, pour être signée à la main.
- Le Directeur exécutif valide, ou le secrétaire général en son absence. La carte porte la signature, le nom et le titre de la personne qui a validé, sans mention « pour le Directeur exécutif ». Valider ne demande aucune étape en plus, et plusieurs cartes se valident d'un coup.
- Le Directeur exécutif et le secrétaire général enregistrent chacun leur signature une fois, depuis leur compte. Personne n'enregistre celle d'une autre personne, le super admin non plus.
- Sans signature enregistrée, la carte s'imprime avec une ligne à signer à la main.
- Le sceau est unique. Le super admin et le Directeur exécutif le règlent ; le secrétaire général le lit pour imprimer.
- Le super admin ne signe jamais et n'enregistre pas de signature. Quand il valide une carte, c'est au nom du Directeur exécutif ou du secrétaire général : la carte porte le nom, le titre et la signature que cette personne a enregistrée elle-même.
- La carte s'imprime avec la signature depuis le compte de la personne dont elle porte le nom, ou depuis celui du super admin. Les autres personnes autorisées l'impriment sans signature.
- La signature du Directeur exécutif enregistrée avant cette règle reste utilisée pour ses cartes, si elle est à son nom.
- Les images ne sont jamais placées dans le dépôt GitHub.
- Une image imprimée peut être recopiée. Le QR code permet de vérifier le document dans la base, une fois la saisie synchronisée.
- La page de vérification d'un reçu montre seulement son numéro, sa date, son montant et s'il est annulé.

## 8. Utilisateurs et droits d'accès

| Rôle | Membres et cotisations | Finances | Paramètres et comptes |
|---|---|---|---|
| Super admin (assistance) | tous les droits, au nom d'une personne pour les actes qui portent un nom | tous les droits, au nom d'une personne pour les actes qui portent un nom | écriture |
| Conseil d'administration, modification | écriture | écriture | lecture |
| Conseil d'administration, lecture | lecture | lecture | aucun |
| Secrétaire | fiches en écriture, cotisations en lecture | aucun | aucun |
| Comptable, chargé des finances | fiches en lecture, cotisations en écriture | écriture | aucun |
| Directeur exécutif | lecture, validation des cartes et des reçus | lecture, approbation des dépenses | sa signature et le sceau |
| Secrétaire général | lecture, validation des cartes en l'absence du directeur | lecture, approbation des dépenses | sa signature |
| Remplaçant du comptable (temporaire) | cotisations en écriture | recettes liées à ses encaissements | aucun |

La répartition du détail (lecture ou aucun accès) est une proposition. Seul le super admin crée les comptes et attribue les rôles.

Proposition : un journal garde la trace de qui a créé, modifié ou annulé quoi, et quand.

### 8.1 Le super admin, assistance technique

- Le super admin aide les personnes qui n'arrivent pas à faire une action. Il a tous les droits.
- Il indique au nom de qui il agit, parmi les comptes actifs, et le motif.
- Ce choix est obligatoire pour encaisser, demander ou décider une annulation, vérifier un reçu ou signaler un écart, valider une carte, exempter de cotisation, saisir ou décider une dépense, préparer ou décider une paie. La personne choisie doit avoir elle-même le droit de faire l'action. Pour les autres actions, il est facultatif.
- Les documents portent le nom de cette personne : reçus, cartes, fiches, bulletins et états. Le nom du super admin n'y figure jamais, ni sur les pages publiques.
- La base et le journal gardent l'auteur réel. L'historique indique « fait par le super administrateur au nom de », la personne et le motif. Les personnes qui voient la fiche ou le reçu lisent cette mention.
- Le super admin peut décider sur une saisie qu'il a faite lui-même, au nom d'une autre personne que celle de la saisie. Le journal le marque « sur sa propre saisie ». Pour tous les autres rôles, la règle ne change pas : nul ne décide de sa propre saisie, ni d'une saisie faite en son nom.
- Il peut ajouter la photo d'une souche à la place de la personne qui a encaissé.
- Les conversations privées de la messagerie lui restent fermées, sauf les siennes.

## 9. Technique

Contrainte : aucun budget au départ. La plateforme doit fonctionner avec la formule gratuite de Firebase (Spark), sans moyen de paiement enregistré.

Choix : une application web, une application Android et une application Windows, avec Firebase Authentication, Cloud Firestore et Firebase Hosting.

### Application Android

| Option | Principe | Avantage | Limite |
|---|---|---|---|
| Application web installable | Le site s'ajoute à l'écran d'accueil | Aucun travail en plus | Impression sur petite imprimante limitée |
| Application web emballée (Capacitor) | Le même code produit un fichier APK | Un seul code, accès à l'imprimante Bluetooth | APK à produire à chaque version |
| Application Android native | Code séparé | Intégration la plus poussée | Deux applications à entretenir |

Recommandation : l'application web emballée avec Capacitor. L'APK peut être installé directement sur les téléphones. La formule gratuite n'héberge pas les fichiers .apk ni .exe : il sera partagé autrement (lien Drive ou envoi direct). Google [étend une vérification des développeurs](https://developer.android.com/blog/posts/android-developer-verification-2027) aux installations directes, annoncée pour le monde entier en 2027 : ses conditions et son coût sont à vérifier avant la diffusion. Une publication sur Google Play demande un compte développeur payant (25 $ une fois).

### Application Windows

Proposition : l'application web installée depuis Edge ou Chrome. Elle s'ouvre dans sa propre fenêtre, sans frais ni second code. Un installateur Windows séparé reste possible plus tard.

### Saisie hors ligne et synchronisation (validée pour la première version)

La saisie des cotisations, des dépenses et des fiches fonctionne sans connexion. Les données partent dès que la connexion revient.

La connexion internet est peu fiable sur place. L'application fonctionne donc d'abord sur l'appareil et se synchronise quand elle le peut. La première connexion d'un compte sur un appareil demande internet. La page du QR code aussi, pour la personne qui scanne.

Pour éviter les conflits :

- Un versement ou une écriture s'ajoute et ne se modifie pas. Une erreur se corrige par une annulation. Les vérifications et approbations sont des enregistrements séparés.
- Les règles de sécurité s'appliquent à la synchronisation. Une saisie refusée reste visible sur l'appareil avec le motif, pour être corrigée.
- Une nouvelle installation reçoit en ligne une nouvelle lettre de série et télécharge toutes les données avant la première saisie.
- Le reçu montre la situation au moment de son émission ; la fiche fait foi ensuite.
- Chaque appareil a sa propre série de numéros de reçu et de membre (par exemple A-000123 et B-000045). Deux appareils hors ligne ne peuvent pas produire le même numéro.
- La répartition des versements par mois n'est pas enregistrée : elle se recalcule à partir de tous les versements, dans l'ordre de leur date.
- Deux modifications de champs différents d'une fiche sont conservées toutes les deux. Sur le même champ, la dernière arrivée l'emporte et le journal garde l'ancienne valeur.
- Les paramètres, les comptes utilisateurs et la clôture annuelle demandent une connexion.
- Un versement synchronisé après la clôture de son année est enregistré dans l'année ouverte, avec sa date réelle, et signalé au comptable.
- L'écran indique le nombre de saisies en attente. Tant qu'elles ne sont pas envoyées, elles n'existent que sur l'appareil.

### 9.1 Quotas gratuits ([tarifs Firebase](https://firebase.google.com/pricing))

| Service | Quota gratuit |
|---|---|
| Base de données, stockage | 1 Gio au total |
| Base de données, lectures | 50 000 par jour |
| Base de données, écritures et suppressions | 20 000 par jour pour chacune |
| Base de données, trafic sortant | 10 Gio par mois |
| Hébergement, stockage | 10 Go |
| Hébergement, transfert | 360 Mo par jour |
| Comptes utilisateurs | 50 000 actifs par mois |

Une petite association reste loin de ces limites. En cas de dépassement, le service concerné s'arrête jusqu'au renouvellement du quota, sans facture.

### 9.2 Ce qui change sans Cloud Storage ni Cloud Functions

Ces deux services exigent la formule payante.

- Photos et justificatifs : réduits sur l'appareil avant envoi (environ 50 Ko par photo, 50 Ko par justificatif) et conservés dans la base de données. Avec 300 membres et 1 000 justificatifs par an, l'estimation est d'environ 65 Mo la première année, puis 50 Mo par an. Les souches s'ajoutent : au plus 180 Mo par an si chacun des 300 membres paie douze fois avec un reçu manuel.
- Numéros de reçu : attribués par l'appareil dans sa propre série, et contrôlés par les règles de sécurité.
- Cartes, reçus et rapports en PDF : produits par le navigateur.
- Page du QR code : lit une copie publique limitée aux informations autorisées, accessible seulement avec le code aléatoire de la carte.
- Comptes : créés par le super admin dans l'application, avec une adresse au domaine de la fondation (nom@fgeorgesokanda.org), dont la boîte doit exister pour réinitialiser le mot de passe. Les rôles sont enregistrés dans la base et vérifiés par les règles de sécurité. Un compte sans rôle n'a accès à rien.
- Sauvegarde : le super admin télécharge une copie des données, au moins une fois par mois.

Si l'association dispose plus tard d'un budget, les photos pourront passer dans Cloud Storage et la numérotation sur un serveur.

### 9.3 Base de données (proposition)

| Collection | Contenu | Champs principaux |
|---|---|---|
| parametres | Réglages de l'association | nom, logo, adresse, devise, informations publiques |
| categories | Catégories de membres | nom, montant d'adhésion, montants de cotisation avec leur date d'effet, active |
| membres | Fiches | numéro, nom, sexe, date de naissance, adresse, téléphone, catégorie, situations, date d'adhésion, statut |
| photos | Photos des membres | membre, image réduite |
| versements | Adhésions et cotisations, avec leur reçu | numéro de reçu, membre, type, montant, devise, taux, date, mode de paiement, type de reçu, numéro de carnet, vérifié par, saisi par, annulé, motif |
| ecritures | Recettes et dépenses | type, date, montant, devise, taux, compte, rubrique, libellé, versement lié, année, saisi par, annulée |
| justificatifs | Pièces des dépenses et souches des reçus manuels | écriture ou versement, image réduite |
| comptes | Caisse, banque, monnaie mobile | nom, devise, solde d'ouverture |
| rubriques | Classement des recettes et dépenses | nom, type |
| budgets | Prévisions facultatives | année, rubrique, montant |
| exercices | Années | année, ouverte ou close, soldes à la clôture |
| comptages | Argent compté dans les caisses | compte, date, somme, compté par |
| cartes | Copie publique des cartes, lue par le QR code | code aléatoire, membre, informations autorisées, active |
| recus_publics | Copie publique des reçus, lue par le QR code | code aléatoire, numéro, date, montant, annulé |
| utilisateurs | Comptes et droits | nom, rôle, actif |
| appareils | Séries de numéros | lettre de la série, utilisateur, dernier numéro de membre, dernier numéro de reçu |
| beneficiaires, aides | Personnes aidées et aides remises | identité, situation, tuteur, nature, valeur, projet, décharge |
| projets | Activités et projets | nom, dates, responsable, budget, état |
| dons | Dons et donateurs | donateur, date, montant ou bien, devise, projet |
| inventaire | Biens | numéro, bien, acquisition, valeur, détenteur, état |
| journal | Trace des actions | auteur, action, objet, date |

Règles :

- L'enregistrement d'un versement écrit en une seule opération le versement, la recette, le numéro de reçu et l'historique de la carte. Tout est enregistré, ou rien.
- Le montant payé est copié dans le versement. Un changement de tarif ne modifie pas le passé.
- Un remplaçant peut créer la recette liée à une cotisation qu'il saisit, sans accéder au reste des finances.
- Les mois dus, les retards et les soldes sont calculés à partir des versements et des écritures.
- Les photos et justificatifs sont séparés pour que les listes se chargent vite.

## 10. Hors de la première version (proposition)

Après la mise en service, même un an plus tard :

- réunions : convocations, présences, procès-verbaux, suivi des décisions ;
- courrier et documents : statuts, lettres reçues et envoyées, attestations.

Aussi hors de la première version (proposition) : espace personnel du membre, paiement en ligne, envoi automatique de messages.

## 11. Éléments reçus et attendus

Reçus (photos) : fiche d'adhésion, carte recto et verso, carnet de reçus, liste des adhérents.

Logo officiel reçu en image ; un fichier SVG ou PDF reste souhaitable pour les grandes impressions.

Attendus : modèle et largeur de papier de la petite imprimante.

## 12. Décisions validées après relecture

Elles précisent les sections précédentes et l'emportent en cas d'écart.

1. L'argent reçu avant la mise en service est noté sur les fiches, sans créer de recette. Le solde d'ouverture des caisses le couvre.
2. Un mois en retard est dû au tarif et à la catégorie de ce mois.
3. Les membres suspendus, sortis ou exemptés par le Directeur exécutif ne doivent pas de cotisation. Un groupe a une seule cotisation et une carte.
4. L'adhésion couvre le mois où elle est entièrement payée. Les cotisations commencent le mois suivant : un membre qui paie une partie en mai et le solde en juillet cotise à partir d'août.
5. On peut payer d'avance des mois de l'année suivante.
6. En l'absence du Directeur exécutif, le secrétaire général vérifie les reçus et valide les cartes.
7. Les appareils sont personnels.
8. Chaque utilisateur a une adresse au domaine fgeorgesokanda.org.
