# Hub FGO : cahier des charges

Version 3.4, 2 janvier 2027. Nom de la plateforme : Hub FGO, avec le sous-titre « Plateforme cloud de gestion de la Fondation Georges Okanda ».

Cette version reprend tout le document sur la base des orientations du Président du conseil d'administration. En cas de contradiction avec ce qui était décidé ou construit, les orientations du Président l'emportent ; la section 13 donne la liste des points remplacés. Les décisions prises ensuite sur les comptes d'administration sont à la section 8.

## Accès à la plateforme

- Adresse principale : [https://app.fgeorgesokanda.org](https://app.fgeorgesokanda.org)
- Autres adresses : [https://hub.fgeorgesokanda.org](https://hub.fgeorgesokanda.org) et [https://hub-fgo.web.app](https://hub-fgo.web.app)

L'accès est réservé aux personnes qui ont un compte créé par la fondation.

## 1. Objet

Une plateforme tout-en-un pour la Fondation Georges Okanda (FGO), asbl établie à Kindu (RDC). Elle assiste la fondation dans sa gestion courante. Elle couvre les modules de la section 2. D'autres modules pourront s'ajouter.

Le Président du conseil d'administration est le responsable de l'application : il en assure la supervision générale.

L'application est en français.

Les codes QR imprimés sur les cartes et les reçus pointent vers l'adresse principale de l'application.

Un nouveau membre paie l'adhésion au tarif de sa catégorie. Un autre montant n'est accepté que pour un membre déjà enregistré avant la mise en service. Le secrétaire administratif peut enregistrer ces anciens membres. Après la création de la fiche, seuls le Directeur exécutif et le super administrateur peuvent changer la date et le montant de l'adhésion. L'administration technique règle la date de mise en service dans les paramètres : un ancien membre a une date d'adhésion antérieure à cette date, et aucun ancien membre ne peut être enregistré tant qu'elle n'est pas réglée.

Le pied de page de chaque écran porte la mention « Made with love in DRC by Chadrack Londe », le nom renvoyant vers [chadracklonde.vercel.app](https://chadracklonde.vercel.app).

## 2. Organisation et modules

### 2.1 Organisation de la fondation

Le conseil d'administration assure la gouvernance, l'orientation stratégique, la supervision et le contrôle.

| Fonction | Responsabilité dans l'application |
|---|---|
| Président | Supervision générale, approbation des dépenses au-dessus du seuil, validation des décisions stratégiques |
| Trésorier général | Contrôle financier : vérification des recettes, des dépenses, des pièces, des budgets et des rapports |
| Secrétaire général | Administration du conseil, procès-verbaux et actes. Exerce des prérogatives du Président sur délégation expresse |
| Membres du conseil | Consultation |

La direction exécutive assure la gestion quotidienne, la mise en œuvre des programmes et l'exécution des décisions du conseil.

| Fonction | Responsabilité dans l'application |
|---|---|
| Directeur exécutif | Coordination générale, validation des activités, approbation des dépenses dans la limite de son seuil |
| Comptable | Recettes et dépenses, caisse, rapprochements, états financiers, paiement après autorisation |
| Secrétaire administratif | Membres, adhésions, personnel, correspondances et archives |
| Chargé des projets | Élaboration, planification, exécution et suivi des projets |
| Chargée genre, famille, enfant et associations féminines | Protection, autonomisation des femmes, accompagnement des familles, protection de l'enfant |

### 2.2 Modules

1. Paramètres
2. Membres et adhésions
3. Cotisations et reçus
4. Finances, contrôle financier et budget
5. Cartes de membre et QR code
6. Utilisateurs et droits d'accès
7. Tableau de bord
8. Agents et rémunérations
9. Conseil d'administration : procès-verbaux, actes, décisions stratégiques et délégations
10. Courrier et archives
11. Projets
12. Bénéficiaires et associations féminines
13. Dons et donateurs
14. Inventaire
15. Communication
16. États annuels
17. Messagerie et forum internes

## 3. Paramètres

Les réglages sont saisis dans l'application, sans intervention d'un développeur.

- Catégories de membres : nom, montant d'adhésion, montant de la cotisation mensuelle. Les noms et les montants restent modifiables. Catégories saisies au départ, la cotisation mensuelle étant égale à l'adhésion : Membre simple 1 USD ; Membre physique 5 USD ; Membre des bureaux 10 USD ; Membre du conseil d'administration 100 USD ; Président du conseil d'administration 200 USD.
- Proposition : deux champs de montant, le second prérempli avec le premier, car aujourd'hui la cotisation mensuelle est égale au montant d'adhésion.
- Proposition : un nouveau montant s'applique à partir de sa date d'effet et laisse intacts les reçus déjà émis. Une catégorie déjà utilisée peut être désactivée, pas supprimée.
- Identité de l'association : nom, logo, adresse, signataires (nom, fonction, mention « a.i. » pour un intérim).
- Devises : dollar (USD) et franc congolais (CDF). Les montants des catégories sont en dollars (proposition).
- Rubriques de recettes et de dépenses.
- Seuil d'approbation du Directeur exécutif : 300 USD au départ, ou son équivalent en CDF au taux du jour. Un seul montant se règle, en dollars. Le Président, ou le super administrateur, le modifie. Le journal garde l'ancienne valeur.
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

Reprise de l'existant (proposition) : importer la liste actuelle des adhérents (noms, montant, date d'adhésion) et compléter les fiches ensuite. L'application montre les lignes prêtes et celles à corriger avant d'enregistrer. Deux personnes du même nom peuvent être gardées toutes les deux ; un doublon probable est signalé, pas retiré d'office. Un fichier illisible donne un message clair.

À la saisie d'une fiche, aucune situation n'est cochée d'avance. Un téléphone saisi sans indicatif est mis en forme (+243).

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
- Le comptable encaisse et saisit les cotisations. L'administration technique peut autoriser temporairement le secrétaire administratif à le remplacer. Un remplaçant ne vérifie pas ses propres encaissements.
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

- Comptes de trésorerie : caisse, banque, monnaie mobile, en dollars et en francs.
- Saisie des recettes (cotisations automatiques, dons, autres) et des dépenses, avec la photo du justificatif. Seul le comptable saisit.
- Rapprochements par le comptable, pour les six comptes et les comptes spéciaux : il compte la caisse, ou relève le solde de la banque et de la monnaie mobile, et l'application le compare au solde des écritures. Il joint la photo du relevé ou du comptage, et coche les écritures absentes du relevé. Un écart est gardé avec son explication.
- Rapports : journal, solde par compte, recettes et dépenses par rubrique sur une période, budget comparé au réalisé, membres en retard.
- Export en PDF et en tableur.
- Clôture annuelle par le comptable : l'année close n'est plus modifiable et les soldes sont reportés.
- La clôture reste bloquée tant qu'un point n'est pas réglé : souche manquante, à vérifier ou en écart, dépense payée sans décision ou à régulariser, appareil qui n'a pas joint le serveur depuis la fin de l'année, compte non rapproché ou dont le rapprochement laisse un écart. L'application donne la liste des points. Un appareil perdu se retire dans les paramètres.

#### Comptes spéciaux

- En plus des six comptes, appelés comptes généraux, le comptable peut demander l'ouverture d'un compte spécial et lui donner un nom, par exemple le compte demandé par un bailleur. Il choisit caisse, banque ou monnaie mobile, la devise, et s'il le souhaite le projet concerné. Deux comptes ne portent pas le même nom.
- Le Directeur exécutif approuve le compte avant toute écriture, ou le rejette avec un motif. Le secrétaire général le remplace en son absence, comme pour les dépenses. Le Président et le Trésorier général consultent.
- Un compte spécial reçoit de l'argent de deux façons : une recette directe, ou un virement depuis un compte général de même devise.
- La recette directe se saisit sans approbation. La provenance et la photo du justificatif sont obligatoires. Le Trésorier général peut la marquer « vérifiée » ou noter une observation, comme pour les autres recettes.
- Le virement est approuvé ou rejeté par le Directeur exécutif. Tant qu'il attend, la somme est bloquée sur le compte d'origine : elle ne sert ni à un paiement ni à un autre virement. Rejetée, elle redevient disponible. Le solde est revérifié au moment de l'approbation, qui demande une connexion internet.
- Le reste d'un compte spécial peut être reversé sur l'un des six comptes généraux de même devise. Le comptable le demande avec un motif et, s'il le souhaite, une pièce. Le Directeur exécutif approuve ou rejette avec un motif ; le Secrétaire général le remplace en son absence. En attendant, la somme est bloquée sur le compte spécial, qui ne peut pas être fermé.
- Pour un compte lié à un projet, le reversement suppose l'accord du bailleur. L'écran le rappelle et demande de joindre cet accord ou d'en donner la référence.
- Un reversement n'est ni une recette ni une dépense. Le rapport du projet le montre à part, hors du total des dépenses. Il ne s'annule plus une fois le compte spécial fermé.
- Un compte lié à un projet ne paie que les dépenses de ce projet. Un compte sans projet paie toute dépense. Les dépenses suivent le circuit habituel.
- Une dépense se paie depuis un compte de même devise. L'application refuse un paiement, un change ou un virement qui dépasse la somme disponible, sur tous les comptes.
- Un compte spécial se renomme à tout moment ; ses écritures passées lui restent rattachées. Il se ferme quand son solde est à zéro et qu'aucun virement ni aucune annulation n'attend. Il ne se supprime pas, sauf par le super administrateur.
- Il se rapproche et se clôture comme les autres, et compte dans les soldes, les rapports, les états annuels et le tableau de bord.
- Les règles de la base vérifient les droits, l'approbation, la devise, le projet et la pièce. Elles ne savent pas additionner les écritures : le solde suffisant et la somme bloquée sont contrôlés par l'application. Deux appareils hors ligne en même temps peuvent donc dépasser un solde ; le rapprochement le montre.

#### Situation générale

- Elle réunit tous les comptes, par type (caisse, banque, monnaie mobile) et par devise : total, part réservée aux comptes spéciaux, somme bloquée par les virements en attente, et disponible. Un reversement en attente est déjà compris dans la part réservée : il a sa propre ligne et n'est pas retranché deux fois.
- Un équivalent en dollars est estimé au dernier taux saisi, affiché avec sa date. Les états gardent le taux de chaque opération.
- Elle indique la dernière synchronisation de l'appareil. Elle s'exporte en tableur et en PDF.
- Les profils qui lisent les finances la voient.

#### Circuit des dépenses

Aucune dépense n'est payée avant son approbation par l'autorité compétente. Les règles de la base l'imposent, et pas seulement l'écran.

| Étape | Qui | Ce qui est fait |
|---|---|---|
| 1. Demande | Comptable | enregistre la demande et joint le justificatif, obligatoire |
| 2. Dans le seuil | Directeur exécutif | approuve ou rejette |
| 2. Au-dessus du seuil | Directeur exécutif, puis Président | le Directeur donne son avis et transmet ; le Président approuve ou rejette |
| 3. Paiement | Comptable | paie la dépense approuvée et enregistre l'opération |
| 4. Contrôle | Trésorier général | vérifie la régularité et les pièces, avant ou après le paiement |

- Le seuil est de 300 USD, ou son équivalent en CDF au taux du jour. Une dépense en francs est convertie au taux saisi pour l'opération, et l'équivalent est arrondi au cent. Une dépense égale au seuil reste au Directeur exécutif.
- Le taux et l'équivalent en dollars sont montrés au Directeur exécutif, au Président et au Trésorier général. Si le taux s'écarte de plus de 10 % du dernier taux connu, l'application le signale à la saisie, puis à la personne qui approuve et au Trésorier général.
- Le taux de la demande fixe le circuit. Un autre taux au moment du paiement ne le change pas.
- Le Directeur exécutif peut aussi transmettre au Président une dépense dans le seuil. La décision revient alors au Président.
- En l'absence du Directeur exécutif, le secrétaire général le remplace et déclare cette absence.
- Le secrétaire général ne prend la place du Président qu'avec une délégation en cours (voir la section 6 quater). Une même personne ne donne pas l'avis et l'approbation sur la même dépense.
- Nul n'approuve une dépense qu'il a saisie, ni une avance qui lui est destinée.
- Le comptable n'approuve aucune dépense.
- La dépense payée d'avance sur un bon signé, puis confirmée, n'existe plus. Sans connexion, le comptable enregistre la demande ; elle est approuvée puis payée après la synchronisation.
- La paie, les avances, les aides en argent et les demandes de financement des projets suivent le même circuit.

#### Contrôle du Trésorier général

- Il consulte les recettes, les dépenses, les pièces, les caisses, la paie, les budgets, les rapports et les états annuels. Il ne saisit, n'approuve et ne paie rien.
- Il marque une opération, un budget, un rapport ou un rapprochement « vérifié », ou note une observation. Le Président voit ces marques.
- Une observation ne bloque pas le paiement. Une marque ne s'efface pas : une nouvelle la remplace et l'historique reste.
- L'application lui signale les dépenses qui semblent fractionnées : plusieurs dépenses sous le seuil, pour le même bénéficiaire, en sept jours, dont le total dépasse le seuil. Les dépenses en francs comptent pour leur équivalent en dollars. Le même avertissement s'affiche à la saisie et à l'approbation, sans bloquer.

#### Budget annuel

- Le comptable prépare le budget par rubrique, le Directeur exécutif le transmet, le Trésorier général donne son avis, le Président l'approuve ou le renvoie avec un motif.
- Un budget modifié reprend le circuit au début. La comparaison avec le réalisé utilise la dernière version approuvée.

#### États annuels

- À la clôture, l'application prépare les états prévus par le SYCEBNL, selon le système applicable à la fondation (système minimal de trésorerie pour une petite entité).
- Elle reprend les écritures, les soldes des caisses, l'inventaire et le registre des donateurs.
- Le comptable les produit, selon les modèles officiels. Le Trésorier général les vérifie, puis ils sont signés sur papier.
- Export en PDF et en tableur.

### 6.3 Deux devises et taux de change

- Chaque opération est saisie en dollars ou en francs.
- Changer de devise vide le montant déjà saisi. Sinon 2 500 CDF pourraient passer pour 2 500 USD.
- Le taux est exigé dans les deux devises, en dollars aussi : il donne l'équivalent de l'une dans l'autre.
- À chaque enregistrement, l'application demande le taux (1 USD = x CDF). Le comptable, ou son remplaçant, le saisit.
- Le taux est conservé avec l'opération. Un nouveau taux ne modifie aucune opération passée.

Précautions (proposition) :

- Le dernier taux saisi est proposé et doit être confirmé. Un écart de plus de 10 % avec lui déclenche une alerte, reprise devant la personne qui approuve une dépense.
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
| Contrôle | souches à vérifier ou manquantes, cartes à valider, dépenses à approuver, observations du Trésorier général |
| Projets et programmes | projets en cours, activités à valider, nombre de bénéficiaires et indicateurs, sans noms |
| Évolution | courbes mensuelles des membres, des recettes et des dépenses |

- Le Président, le Trésorier général, le secrétaire général, le Directeur exécutif, le comptable et le super administrateur le consultent. Les membres du conseil n'ont pas cet écran.
- Le secrétaire administratif voit la partie Membres.
- Le chargé des projets et la chargée genre voient leurs propres chiffres dans leur module.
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
- Le comptable prépare la liste. Elle suit le circuit des dépenses : approbation du Directeur exécutif dans le seuil, avis du Directeur puis approbation du Président au-dessus. Les parts en dollars et en francs comptent ensemble, au taux saisi avec la liste.
- Nul n'approuve son propre paiement, le super administrateur non plus. Une liste où figure le Directeur exécutif va au Président.
- Chaque paiement crée une dépense dans les Finances et un bulletin ou un reçu, signé par l'agent.
- Une avance est suivie jusqu'à son remboursement complet.
- Les impôts et cotisations sociales dus en RDC (IPR, CNSS, INPP) sont saisis en montants. Leur calcul est à définir avec un comptable.

### Accès

- Le secrétaire administratif tient les fiches, les contrats, les congés et prépare les cartes de service. Il ne voit ni les rémunérations, ni les avances, ni les paies.
- Le comptable lit les fiches et tient les rémunérations, les avances et la paie.
- Le Président, le Trésorier général, le Directeur exécutif et le secrétaire général lisent l'ensemble.
- Le détail des rémunérations est conservé à part des écritures : la dépense ne porte que le total du mois. Les membres du conseil ne voient que cette dépense.

La liste à payer approuvée vaut approbation de la dépense.

### Carte d'agent (carte de service)

- Créée depuis la fiche de l'agent. Un formulaire complète ce que la carte demande : photo, fonction, service, matricule, date de délivrance et date de fin de validité.
- Numéros : « AG- » pour les agents (AG-A-000001) et « CS- » pour les cartes de service (CS-A-000001). Les fiches et les cartes déjà créées gardent leurs chiffres, et leurs codes QR restent lisibles. Les numéros des membres ne changent pas.
- Format vertical retenu (54 × 85,6 mm), pour salariés et bénévoles.
- Recto : symbole et nom de la fondation, numéro de carte, photo, noms, fonction, lieu et date de naissance, service, matricule, adresse, code QR, date de délivrance, date de fin de validité, et signature, nom et titre de la personne qui a validé la carte.
- Verso : logo complet, demande d'assistance au porteur, numéro à appeler si la carte est retrouvée, adresse et contacts de la fondation.
- Un nom ou une adresse trop longs sont réduits automatiquement pour ne pas déborder.
- Validité d'un an, réglable (proposition).
- Le Directeur exécutif valide la carte. En son absence, le secrétaire général la valide et le déclare, comme pour une carte de membre.
- États : validée, imprimée, suspendue, perdue, annulée, expirée. Le remplacement d'une carte perdue désactive l'ancien code QR. Les impressions sont enregistrées.
- À l'impression, la personne coche le support parmi les quatre de la partie « Impression des cartes ». Pour une carte de service, le registre garde le support : carte PVC, carte PVC par Epson ou feuille A4.

### Impression des cartes

La carte de membre et la carte de service ont les mêmes choix, les mêmes droits et le même registre des impressions.

| Choix | Usage |
|---|---|
| Carte PVC | imprimante à cartes, par exemple Evolis |
| Epson Photo+ (images recto et verso) | choix recommandé pour une imprimante Epson à jet d'encre avec plateau pour cartes PVC |
| Impression directe sur Epson L8050 | depuis un ordinateur, à régler avec l'imprimante |
| Feuille A4 | à découper, puis à coller ou à plastifier |

- Images pour Epson : le recto et le verso se téléchargent en PNG, à la taille exacte de la carte (85,6 × 54 mm), à 508 points par pouce, fond jusqu'au bord. Les plateaux et les logiciels changent selon le modèle : la plateforme ne fait donc pas de mise en page pour ce choix.
- Il faut des cartes PVC imprimables au jet d'encre, et un essai avant une série.
- Impression directe : page A4 debout, cartes debout côte à côte, emplacement 1, 2 ou les deux (deux exemplaires de la même carte), recto puis verso. La carte se retourne comme une page de livre, dans le même emplacement.
- Epson ne publie pas la position exacte des emplacements. Les valeurs de départ viennent d'un modèle mis au point par un utilisateur de L8050 : coin haut gauche à 8,6 mm et 86 mm du bord gauche, à 38,5 mm du haut. Elles se règlent par pas de 0,5 mm, pour chaque emplacement, et le réglage reste sur l'ordinateur.
- Un essai d'alignement imprime seulement les contours des cartes. Il n'est pas enregistré comme une impression.
- Le recto et le verso qui le suit comptent pour une seule impression.
- L'impression directe reste à essayer sur une vraie imprimante.
- Le code QR ouvre une page publique qui dit si la carte est valable et montre la photo, les noms, la fonction, le service, le matricule, le numéro de carte et les dates. L'adresse, la date de naissance et la rémunération n'y figurent jamais.
- Pour une carte suspendue ou expirée, cette page montre la photo, le nom et l'état. Pour une carte perdue ou annulée, elle ne montre ni photo ni nom.
- La carte est retirée à la fin de l'engagement : elle passe à « annulée ».

## 6 ter. Projets, bénéficiaires et vie de la fondation

### Projets

Le chargé des projets tient ce module.

- Il crée les projets : nom, objectif, dates, responsable, état (prévu, en cours, terminé).
- Il élabore le budget prévisionnel, par ligne.
- Il enregistre les activités réalisées. Le Directeur exécutif les valide ou les renvoie avec un motif.
- Il suit les indicateurs et les résultats : valeur visée, valeurs mesurées avec leur date.
- En l'absence du Directeur exécutif, le secrétaire général valide les activités des projets. Une activité renvoyée se corrige et repart ; une activité validée ne change plus.
- Il rédige les rapports techniques, les télécharge et les transmet au Directeur exécutif. Le Trésorier général et le Président les lisent et les téléchargent aussi.
- Il consulte les dépenses imputées à ses projets, sans accès au reste des finances. Le comptable choisit le projet quand il saisit la dépense.
- L'historique des dépenses d'un projet s'exporte, sur toute la durée ou entre deux dates : tableur, ou document à imprimer en PDF. Il donne la date, le libellé, le bénéficiaire, le montant, le taux, l'équivalent en dollars, le compte, le justificatif et le total. Seuls ceux qui voient ces dépenses l'exportent.
- Le rapport technique joint la liste des dépenses de sa période, avec son total. Une fois le rapport transmis, cette liste ne change plus. La chargée genre lit le rapport sans cette liste. Une aide y figure sans le nom du bénéficiaire.
- Il soumet les demandes de financement, avec le taux du jour si la somme est en francs. Elles suivent le circuit des dépenses. Une demande approuvée autorise le budget ; chaque dépense est ensuite demandée, approuvée et payée selon ce circuit.

### Bénéficiaires et associations féminines

La chargée genre, famille, enfant et associations féminines tient ce module. Le Directeur exécutif y a accès.

- Bénéficiaires : identité, situation, besoins, association, notes de suivi.
- Aides remises : date, nature (argent, vivres, frais scolaires, soins, autre), valeur, projet, photo de la décharge signée. Une aide en argent ou achetée devient une demande de dépense, approuvée avant la remise. La chargée genre peut joindre le justificatif de l'aide dès sa saisie : le comptable le reprend avec la demande de dépense.
- Associations féminines : nom, nombre de membres, activité, référente, activités d'accompagnement.
- Numéros distincts : « BEN- » pour les bénéficiaires, « DOS- » pour les dossiers sensibles. Les fiches déjà créées gardent leurs chiffres et s'affichent avec ce début.
- Protection de l'enfant et familles : dossiers sensibles (voir ci-dessous).
- Formations et actions de sensibilisation : thème, date, lieu, nombre de femmes et d'hommes.
- Validation : le Directeur exécutif valide les accompagnements, les formations et les actions de sensibilisation, ou les renvoie avec un motif. Il ne lit à cette occasion que ce que son profil lit déjà. Le secrétaire général n'a pas accès à ce module et ne le remplace pas ici. Une activité renvoyée ne compte pas dans les chiffres tant qu'elle n'est pas corrigée.
- Rapports périodiques, et indicateurs de genre et de protection : femmes accompagnées, associations appuyées, dossiers de protection suivis, participants aux formations, dont les femmes. Le rapport ne contient que des totaux.

### Dossiers sensibles des enfants et des familles

- Seuls la chargée genre et le Directeur exécutif les lisent. Ils sont fermés à tous les autres profils, y compris le Président et les deux profils d'administration.
- Le Président voit des chiffres, sans noms.
- Avant « Ouvrir le dossier », l'écran montre seulement le numéro, enfant ou famille, et les dates. Le nom et le motif n'apparaissent pas, et la recherche ne les trouve pas.
- Ils ne contiennent pas de photo. Chaque ouverture est inscrite au journal, avec le numéro du dossier seulement.
- Créer, ouvrir, compléter ou clore un dossier demande une connexion : le contenu va directement au serveur et n'est jamais gardé sur l'appareil, ni en copie ni en attente d'envoi.
- Quand la Chargée genre ou le Directeur exécutif se déconnecte, toute la copie gardée sur l'appareil s'efface. L'application envoie d'abord les saisies en attente ; si elle n'y arrive pas, elle annonce qu'elles seront perdues et demande confirmation. Un autre onglet ouvert se recharge, et un effacement manqué reprend au démarrage suivant. Les saisies en attente d'un autre compte du même appareil sont envoyées avant l'effacement.
- Ils ne figurent sur aucune page publique, dans aucun rapport, ni dans la sauvegarde d'un profil qui ne peut pas les lire. Il n'en existe donc pas de copie téléchargée.
- La personne qui administre le projet Firebase garde un accès technique à toute la base. La fondation limite cet accès et le connaît.

## 6 quater. Conseil d'administration, courrier et archives

### Procès-verbaux et actes

- Le secrétaire général tient les procès-verbaux : réunion, date, présents, décisions. Le projet se corrige jusqu'à l'ajout de la photo de la copie signée ; ensuite, il ne change plus.
- Il tient le registre des actes et des décisions. Un acte enregistré ne change plus.
- Décisions stratégiques : le secrétaire général les soumet, le Président les valide ou les renvoie avec un motif. Par délégation expresse, le secrétaire général peut valider, sauf une décision qu'il a soumise. Une décision renvoyée se soumet de nouveau sous un autre numéro.
- Le conseil, le Président et le Trésorier général lisent ces documents. Le Directeur exécutif lit les actes, pour les exécuter.

### Délégation

- Le Président délègue des prérogatives au secrétaire général par un acte enregistré : prérogatives (approbation des dépenses, des budgets, des décisions), dates de début et de fin, motif.
- Le Président peut fixer un plafond par dépense ; rien ne l'y oblige. La délégation s'arrête à sa date de fin, ou quand le Président la retire.
- Sans délégation en cours, le secrétaire général n'exerce aucune prérogative du Président. Une décision prise par délégation le dit.
- Le remplacement du Directeur exécutif absent est une règle distincte et ne demande pas de délégation. Avant chaque décision prise à sa place, le secrétaire général coche « Le Directeur exécutif est absent » ; sans cette déclaration, l'écran ne laisse pas continuer.

### Courrier

- Le secrétaire administratif enregistre le courrier reçu et envoyé : numéro, date, correspondant, objet, personne à qui il est orienté, photo du document. Un courrier reçu est à traiter, puis traité, puis archivé avec une cote.

### Archives

- Le secrétaire administratif classe les documents : titre, catégorie, date, lieu de rangement de l'original, image.
- Le Président, le Directeur exécutif et le secrétaire général consultent le courrier et les archives.

## 6 quinquies. Dons, inventaire et échanges

### Dons et donateurs

- Registre des donateurs : nom ou anonyme, contacts, date, montant et devise, ou description et valeur d'un don en nature.
- Le comptable enregistre les dons et les donateurs. Le Président, le Trésorier général et le Directeur exécutif consultent.
- Un don peut être réservé à un projet. L'application montre ce qui en reste : les dépenses payées du projet s'imputent aux dons réservés, du plus ancien au plus récent.
- Un don en argent devient une recette, rubrique Dons. Cette rubrique ne se choisit plus à la main.
- Un bien durable reçu en don entre à l'inventaire, sans recette. Un don en nature non durable reste au registre, sans recette ni inventaire.
- Chaque don reçoit un reçu, numéroté DON-A-000001/année (la lettre est la série de l'appareil, comme pour les autres reçus). Il porte le nom de la personne qui enregistre et un code QR, sans signature ni sceau.
- Un don ne se modifie pas et ne s'efface pas. Il s'annule à la demande du comptable, avec l'accord du Directeur exécutif, ou du secrétaire général en son absence. L'annulation retire la recette, retire le bien de l'inventaire et marque le reçu public annulé.

### Inventaire

- Bien, numéro, date et mode d'acquisition (achat ou don), valeur, emplacement, détenteur, état.
- Le secrétaire administratif tient l'inventaire. Le Président, le Trésorier général et le Directeur exécutif consultent. Le comptable voit la liste, le secrétaire général aussi, pour remplacer le Directeur exécutif absent.
- Un bien acheté s'inscrit à partir d'une dépense approuvée et payée, qui donne sa valeur et sa date. Une dépense donne un seul bien. Un bien reçu en don s'inscrit avec le don.
- Sortie (mise au rebut, vente, perte ou vol, don à un tiers) : même circuit que les dépenses, selon la valeur d'acquisition. Jusqu'au seuil, le Directeur exécutif approuve ; au-dessus, il donne son avis et le Président approuve. Le secrétaire général remplace le Directeur exécutif absent, et le Président sur délégation. Une sortie refusée peut être demandée à nouveau.
- Inventaire annuel à cocher. À la clôture, un bien non coché est « non retrouvé ». Il reste inscrit jusqu'à une sortie approuvée.
- Étiquettes à coller sur les biens : logo ou nom de la fondation, numéro d'inventaire, désignation et code QR. Le code ouvre la fiche du bien pour une personne connectée.
- Deux modes d'impression au choix : feuille A4 de 40 étiquettes à découper (52,5 × 29,7 mm), pour plusieurs biens à la fois, ou une étiquette par bien sur une imprimante d'étiquettes (50 × 30 mm au départ, taille réglable dans les paramètres pour suivre le rouleau).
- La feuille A4 sert d'abord, la fondation n'ayant pas encore d'imprimante d'étiquettes. Celle qu'elle achètera doit apparaître dans la fenêtre d'impression de l'appareil utilisé.
- Sur la feuille A4, on choisit la première case à imprimer pour réutiliser une feuille entamée.

### Communication

- Annonces et rappels de cotisation préparés par l'application, à partir de modèles, pour un membre ou un groupe.
- Modèles : réunion, information générale, rappel de cotisation, second rappel. Le texte se modifie avant l'envoi ; le nom et le montant dû se remplissent pour chaque personne.
- Envoi une personne à la fois : deux boutons, WhatsApp et SMS, ouvrent le message prêt. L'expéditeur l'envoie, puis le confirme. L'envoi automatique est payant et reste pour plus tard.
- Le numéro vient de la fiche du membre. S'il manque ou s'il a changé, l'expéditeur en saisit un autre pour cet envoi, sans modifier la fiche.
- L'écran le rappelle : le message part du téléphone et du numéro de la personne qui envoie, avec son propre forfait, pas de la plateforme.
- Sur un ordinateur, les deux boutons sont grisés avec la mention « Envoyez depuis votre téléphone ».
- Le comptable et le secrétaire administratif envoient. Le Président, le Trésorier général et le Directeur exécutif consultent les envois.

### Messagerie et forum internes

- Chat en texte pour l'équipe dirigeante : conversations à deux et en groupe, messages non lus.
- Forum : sujets et réponses.
- Écriture possible hors ligne, envoi au retour du réseau.
- L'application ne sonne pas quand elle est fermée. Les urgences passent par WhatsApp.
- Les messages ne sont pas chiffrés de bout en bout : la personne qui administre Firebase peut les lire. Les utilisateurs en sont informés.
- Un message envoyé ne se modifie pas.
- Tous les profils y ont accès. Chacun ne lit que ses propres conversations, le super administrateur et l'administrateur technique aussi.
- Images et sonnerie : à réexaminer plus tard.

### Notifications dans l'application

- À la connexion, la zone « À faire » de l'accueil liste les actions qui attendent la personne, selon son rôle. Toucher une ligne ouvre l'élément. Au-delà de cinq lignes du même genre, une seule ligne les réunit et ouvre la liste.
- Le menu porte un badge avec le nombre en attente. Il baisse quand l'action est faite, par la personne ou par une autre, et disparaît à zéro. Sur téléphone, la barre du bas a au plus quatre entrées et un bouton « Menu » qui ouvre la liste complète ; l'entrée Accueil porte le total et l'entrée Cotisations réunit les versements, les souches et les cartes.
- Ce qui attend une action y figure une seule fois : approbations, avis, paiements après accord, annulations, sorties de biens, comptes spéciaux, virements, reversements, budget, activités, aides à demander ou à remettre, cartes, souches et reçus manuels, fiches incomplètes, opérations à vérifier.
- Quand le secrétaire général traite une demande à la place du Directeur exécutif, le badge disparaît aussi chez lui et un avis le lui dit. Un acte fait par délégation donne de même un avis au Président.
- Les avis « Pour information » (demande approuvée ou rejetée avec son motif, activité renvoyée, observation du Trésorier général) ne demandent rien et ne comptent dans aucun badge. Un avis disparaît avec « Lu », ou après 30 jours, sans historique : la décision reste dans son écran et au journal. Une dépense approuvée figure seulement dans « À faire » du comptable.
- Les messages et sujets non lus ont leur badge sur la messagerie, hors de la zone « À faire ».
- L'administrateur technique et les membres du conseil n'ont ni tâche ni avis (écrans 75 à 78).

### Notifications par e-mail (avec la messagerie et le forum)

- Envoi immédiat à qui doit agir : dépense à approuver (Directeur exécutif, puis Président après l'avis), sortie d'un bien à approuver (même ordre), annulation de reçu ou de don à approuver, compte spécial ou virement à approuver, carte à valider, budget à transmettre, à examiner ou à approuver, décision stratégique à valider, activité à valider.
- Paiement : quand une dépense ou une liste de paie est approuvée, le comptable reçoit un e-mail. Un rejet n'en envoie pas.
- Renvoi : quand un budget, une activité de projet, un accompagnement, une formation ou une décision stratégique est renvoyé, la personne qui l'a saisi reçoit un e-mail. Le motif se lit dans l'application. Aucun e-mail ne part si la demande est déjà corrigée.
- Délégation : tant qu'une délégation du Président est en cours, le secrétaire général reçoit aussi les e-mails d'approbation du Président qu'elle couvre (dépenses, paies, financements et sorties dans le plafond fixé ; budget ; décisions stratégiques). Le Président les reçoit toujours. Le secrétaire général n'en reçoit pas pour une demande qu'il a saisie, transmise ou sur laquelle il a donné l'avis. Une demande transmise avant le début de la délégation ne donne pas de nouvel e-mail : elle figure dans « À faire ».
- Une fois par jour : un résumé des messages et des sujets non lus.
- Chaque e-mail contient un lien vers l'écran où agir : dépenses à approuver, paie, budget, activité du projet, fiche du bien, carte, comptes spéciaux, décisions du conseil, messages ou forum. Si la personne n'est pas connectée, l'application demande son mot de passe, puis ouvre cet écran.
- Le lien n'approuve rien à lui seul : la personne lit la demande et décide dans l'application, avec ses droits. L'adresse ne contient ni nom, ni montant, ni numéro de reçu, au plus l'identifiant technique de l'objet.
- Le relais compose le lien lui-même, avec l'adresse de la plateforme réglée chez lui. Personne ne peut lui faire envoyer un autre lien.
- L'adresse du relais est fixée à la construction de l'application. Aucun profil, même le super administrateur, ne peut la changer depuis l'application ou la base.
- Sans e-mail aujourd'hui, à voir seulement dans « À faire » et « Pour information » : aide à demander ou à remettre, reçu manuel à vérifier, souche à photographier, opération à vérifier par le Trésorier général, fiche ou carte à préparer, demande approuvée ou rejetée (pour son auteur), observation du Trésorier général, délégation accordée.
- L'e-mail part quand l'appareil de l'auteur est connecté. Il ne reprend pas le contenu du message ni de montant.
- Envoi par un relais Google Apps Script depuis un compte de la fondation, sans frais. Un compte Google ordinaire écrit à 100 destinataires par jour, un compte Google Workspace à 1 500 ([quotas](https://developers.google.com/apps-script/guides/services/quotas)). À essayer avant de s'y engager.

### Recherche unique

- Une barre en haut de chaque écran, sur ordinateur comme sur téléphone, cherche un nom ou un numéro. La recherche part à la validation (touche Entrée ou « Chercher »), jamais pendant la frappe, et demande au moins deux caractères. Les accents et l'ordre des mots ne comptent pas.
- Les résultats sont groupés : membres, cartes, reçus de cotisation et d'adhésion, reçus de don, donateurs, agents, biens, projets, bénéficiaires. Chaque ligne ouvre son écran. Un groupe montre dix lignes, puis la suite à la demande.
- Un membre se trouve aussi par son téléphone, avec ou sans indicatif.
- La recherche n'ouvre aucun droit : chaque groupe suit le droit de l'écran correspondant. Le groupe « Cartes » est réservé aux profils qui ont l'écran des cartes. Le Chargé des projets garde la barre et n'y trouve que les projets. L'administrateur technique, qui n'a aucune de ces listes, n'a pas la barre.
- Les bénéficiaires ne sont montrés qu'au Directeur exécutif et à la Chargée genre, pas au super administrateur. Les dossiers sensibles des enfants et des familles ne sont jamais cherchés, pour aucun profil.
- « Fermer » rend l'écran en cours avec la saisie commencée. Le bouton Retour de l'appareil revient aux résultats.
- Hors connexion, ou si le serveur ne répond pas après dix secondes, la recherche porte sur ce qui est déjà enregistré sur l'appareil, avec un avertissement (écrans 86 à 89). Son coût en lectures est à la section 9.1.

### Bouton d'assistance

- Un bouton flottant, en bas à droite de tous les écrans et de la page de connexion, ouvre WhatsApp (lien wa.me) vers le numéro d'assistance avec un message préparé : profil et page en cours, ou seulement la page avant connexion. Aucun nom ni donnée sensible, aucun formulaire, aucun frais.
- Le super administrateur ou l'administrateur technique règle le numéro dans les paramètres (Identité), avec l'indicatif du pays. Sans numéro, le bouton n'apparaît pas.
- Ce numéro se lit sans connexion, puisque la page de connexion l'utilise. Les autres paramètres restent réservés aux comptes actifs.
- Le bouton n'est pas sur les pages publiques de vérification. Il ne cache ni les boutons, ni le pied de page, ni la barre du bas, et ne s'imprime pas (écrans 79 à 81).

## 7. Cartes de membre et QR code

La fiche d'un membre montre un aperçu de sa carte, même si l'adhésion n'est pas soldée. L'aperçu porte en travers la mention « APERÇU, non valable », n'a ni code QR, ni signature, ni sceau, ne s'imprime pas, et le montant restant à payer figure à côté.

La fiche est créée dès le premier versement. La carte est délivrée quand l'adhésion est entièrement payée. Le système génère alors la carte de membre à partir du modèle actuel, avec un design amélioré, au format horizontal (85,6 × 54 mm). La maquette de cette carte est validée (recto : photo, numéro, code QR ; verso : laissez-passer).

- Recto : logo, nom de la fondation, Direction Exécutive, adresse et contacts, photo, noms, lieu et date de naissance, fonction, adresse du membre, lieu et date de délivrance, signataire.
- Verso : « Laissez-passer », avec la demande d'assistance aux autorités civiles et militaires.
- Ajouts validés avec la maquette : numéro de membre et QR code.

La carte porte un QR code qui ouvre une page publique : nom, photo, date d'adhésion, historique des cotisations, numéro de carte, catégorie, mention « Carte valable » et reste à payer.

Toute page publique ouverte par un code QR (carte de membre, carte de service, reçu, reçu de don) porte un bouton « Aller à l'accueil du site de la fondation », vers https://fgeorgesokanda.org, même si le document est inconnu, annulé ou désactivé, ou si la vérification est impossible.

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
| Reçu de don | ni signature ni sceau, nom de la personne qui enregistre | numéro unique et QR code |
| Carte de membre, carte de service | signature, nom et titre de la personne qui valide la carte, avec le sceau | QR code |

- Sans validation, la carte s'imprime sans signature ni sceau, pour être signée à la main.
- Le Directeur exécutif valide, ou le secrétaire général en son absence. La carte porte la signature, le nom et le titre de la personne qui a validé, sans mention « pour le Directeur exécutif ». Valider ne demande aucune étape en plus, et plusieurs cartes se valident d'un coup.
- Le Directeur exécutif et le secrétaire général enregistrent chacun leur signature une fois, depuis leur compte. Personne n'enregistre celle d'une autre personne, le super administrateur non plus.
- Sans signature enregistrée, la carte s'imprime avec une ligne à signer à la main.
- Le sceau est unique. Le super administrateur et le Directeur exécutif le règlent ; le secrétaire général le lit pour imprimer.
- Le super administrateur ne signe jamais et n'enregistre pas de signature. Quand il valide une carte, c'est au nom du Directeur exécutif ou du secrétaire général : la carte porte le nom, le titre et la signature que cette personne a enregistrée elle-même.
- La carte s'imprime avec la signature depuis le compte de la personne dont elle porte le nom, ou depuis celui du super administrateur. Les autres personnes autorisées l'impriment sans signature.
- La signature du Directeur exécutif enregistrée avant cette règle reste utilisée pour ses cartes, si elle est à son nom.
- Les images ne sont jamais placées dans le dépôt GitHub.
- Une image imprimée peut être recopiée. Le QR code permet de vérifier le document dans la base, une fois la saisie synchronisée.
- La page de vérification d'un reçu montre le détail du reçu imprimé (écrans 82 à 85). Pour un versement : nom, numéro et catégorie du membre, numéro et date du reçu, objet, somme, mode de paiement, taux du jour, équivalent, mois payés, reste à payer, lieu et nom de la personne qui a encaissé. Pour un don : donateur, objet, somme ou valeur estimée, mode de paiement, désignation du don en nature, affectation et nom de la personne qui a enregistré ; l'état et le numéro à l'inventaire s'ajoutent pour un bien durable.
- Cette page donne l'adresse et le téléphone de la fondation, s'ils sont renseignés dans les paramètres. Elle ne donne jamais ceux du membre ou du donateur, ni signature, ni sceau.
- Pour un membre mineur, ou dont la date de naissance n'est pas connue, seules les initiales sont montrées. Un donateur anonyme le reste.
- Un reçu annulé n'a que la page courte : numéro, date, montant, et la mention qu'il est annulé. Le détail est effacé de la copie publique au moment de l'annulation. Les reçus émis avant ce changement gardent aussi la page courte.
- La page montre la situation au moment de l'émission du reçu. La base n'accepte le détail que s'il correspond au versement ou au don enregistré, et seulement de la personne qui l'a saisi, une seule fois. Elle ne sait pas recalculer la répartition par mois ni le reste à payer : ces chiffres viennent de l'application, et la répartition ne s'affiche que si son total correspond à la somme versée.

## 8. Utilisateurs et droits d'accès

| N° | Profil | Accès |
|---|---|---|
| 1 | Président | lecture générale, situation générale des comptes comprise ; approuve les dépenses au-dessus du seuil, les budgets et les décisions stratégiques ; délègue ; règle le seuil ; voit la liste des comptes ; approuve la sortie des biens au-dessus du seuil ; consulte les dons, l'inventaire et les envois |
| 2 | Trésorier général | lecture des finances, des pièces, de la paie, des budgets et des rapports ; marque « vérifié » ou observe ; consulte les dons, l'inventaire et les envois |
| 3 | Secrétaire général | procès-verbaux et actes ; remplace le Directeur exécutif absent pour les dépenses, les cartes et les reçus ; prérogatives du Président sur délégation ; remplace aussi le Directeur exécutif absent pour l'annulation des dons, la sortie des biens, les comptes spéciaux et leurs virements |
| 4 | Directeur exécutif | gestion générale ; approuve dans son seuil et donne son avis au-dessus ; valide les activités, les cartes et les reçus ; corrige une adhésion ; exempte de cotisation ; donne son accord à l'annulation d'un don ; approuve la sortie des biens dans son seuil ; approuve les comptes spéciaux, les virements vers eux et les reversements ; consulte les dons, l'inventaire et les envois |
| 5 | Comptable | cotisations, recettes, demandes de dépense, paiements autorisés, rapprochements, budget, paie, clôture, états financiers ; demande, alimente, renomme et ferme les comptes spéciaux ; n'approuve rien ; dons et donateurs, messages aux membres |
| 6 | Secrétaire administratif | membres, adhésions, fiches des agents, courrier, archives ; remplace le comptable pour les cotisations si une date le permet ; inventaire, étiquettes, messages aux membres |
| 7 | Chargé des projets | projets, budgets prévisionnels, activités, indicateurs, rapports techniques, demandes de financement |
| 8 | Chargée genre, famille, enfant et associations féminines | bénéficiaires, associations, dossiers sensibles, formations, rapports et indicateurs |
| 9 | Administrateur technique | comptes, paramètres, appareils, journal, sauvegarde |
| 10 | Membre du conseil d'administration | lecture seule : membres, cotisations, finances, procès-verbaux et actes |
| 11 | Super administrateur | compte de secours, voir 8.1 |

Le profil « conseil d'administration, modification » est supprimé. Un compte qui l'avait garde son accès, en lecture seule.

Nul ne décide de sa propre saisie, ni d'une saisie faite en son nom.

Un journal garde la trace de qui a créé, modifié, annulé ou supprimé quoi, et quand. Personne ne peut modifier ni effacer une ligne du journal, le super administrateur non plus.

### 8.1 Le super administrateur, compte de secours

Il sert à aider une personne bloquée, à corriger une situation que l'application ne permet pas de corriger, et à effacer les essais avant le lancement.

- Il a tous les droits, y compris supprimer : fiches, reçus, écritures, dépenses, projets et autres données.
- Chaque suppression demande un motif. Elle est inscrite au journal dans la même opération ; sans cette ligne, la base la refuse.
- Chaque action qu'il fait est au journal, avec son motif.
- La remise à zéro des essais efface les données de gestion. L'application propose d'abord une sauvegarde, demande un motif et une confirmation tapée. Le journal, les comptes, les paramètres, les catégories et les rubriques restent.
- À partir de la date de mise en service, réglée dans les paramètres, la remise à zéro est fermée et une suppression ne peut plus effacer que 50 documents à la fois. La base applique la même limite. Une fois atteinte, cette date ne change plus. Les essais s'effacent donc avant. La base ne compte pas d'une suppression à l'autre : chacune est au journal, avec son motif.
- Il agit au nom d'une personne, parmi les comptes actifs, avec un motif. Ce choix est obligatoire pour encaisser, demander ou décider une annulation, vérifier un reçu, valider une carte, exempter, saisir, transmettre ou décider une dépense, une paie ou un budget. La personne choisie doit avoir elle-même le droit de faire l'action.
- Les documents portent le nom de cette personne. Il ne signe jamais, n'enregistre pas de signature, et son nom ne figure ni sur les documents ni sur les pages publiques.
- L'historique indique « fait par le super administrateur au nom de », la personne et le motif. Les personnes qui voient la fiche ou le reçu lisent cette mention.
- Il peut décider sur une saisie qu'il a faite lui-même, au nom d'une autre personne que celle de la saisie. Le journal le marque « sur sa propre saisie ».
- Il ne lit pas les dossiers sensibles des enfants et des familles. La remise à zéro les efface sans les afficher.
- Les conversations privées de la messagerie lui restent fermées, sauf les siennes.
- Ce compte figure dans la liste des utilisateurs, que le Président peut voir.

### 8.2 L'administrateur technique

C'est le profil de la gestion courante du logiciel.

- Il crée les comptes, attribue les rôles, règle les paramètres, retire un appareil, lit le journal et télécharge la sauvegarde.
- Il ne saisit, n'approuve et ne signe rien.
- Il ne peut ni créer ni attribuer le rôle de super administrateur, ni modifier un compte qui l'a.
- Il ne peut pas changer le rôle de son propre compte.
- La sauvegarde lui donne une copie des données, sans les dossiers sensibles ni les conversations privées. Il la garde en lieu sûr.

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

La connexion internet est peu fiable sur place. L'application fonctionne donc d'abord sur l'appareil et se synchronise quand elle le peut. La première connexion d'un compte sur un appareil demande internet. La page du QR code aussi, pour la personne qui scanne. Chaque écran se charge à sa première ouverture ; les autres sont téléchargés ensuite, pour servir hors connexion.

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
- Une saisie met quelques millisecondes à être gardée sur l'appareil. Si la page se ferme ou se recharge à cet instant, le navigateur demande confirmation. Si elle se ferme quand même, la saisie peut être perdue : elle paraît alors dans les saisies refusées, avec la demande de la refaire.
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

Coût d'une recherche (section 6 quinquies). Les membres, les cartes et les reçus sont déjà suivis par l'application : les chercher ne coûte aucune lecture. Les autres listes se lisent à la validation, une lecture par fiche, sauf celles que l'accueil du profil suit déjà :

| Profil | Listes lues par la première recherche |
|---|---|
| Directeur exécutif | dons, donateurs, agents, bénéficiaires |
| Président, secrétaire général | dons, donateurs, agents |
| Trésorier général, comptable, super administrateur | dons, donateurs, agents, biens et leurs sorties, projets |
| Secrétaire administratif | agents |
| Chargée genre | projets, bénéficiaires |
| Chargé des projets | aucune |

Exemple : avec 100 dons, 60 donateurs, 20 agents, 200 biens et 10 projets, la première recherche du comptable coûte environ 400 lectures, celle du Directeur exécutif 180 et une par bénéficiaire. Une autre recherche lancée depuis les résultats ne relit rien. Dans les 30 minutes qui suivent leur fermeture, seuls les changements se paient, avec au moins une lecture par liste ; au-delà, les listes se relisent ([facturation des écoutes](https://firebase.google.com/docs/firestore/pricing)). Un numéro AG-, DON-, INV- ou BEN- ne lit que son registre, et un numéro de téléphone entier ne lit rien.

### 9.2 Ce qui change sans Cloud Storage ni Cloud Functions

Ces deux services exigent la formule payante.

- Photos et justificatifs : réduits sur l'appareil avant envoi (environ 50 Ko par photo, 50 Ko par justificatif) et conservés dans la base de données. Avec 300 membres et 1 000 justificatifs par an, l'estimation est d'environ 65 Mo la première année, puis 50 Mo par an. Les souches s'ajoutent : au plus 180 Mo par an si chacun des 300 membres paie douze fois avec un reçu manuel.
- Numéros de reçu : attribués par l'appareil dans sa propre série, et contrôlés par les règles de sécurité.
- Cartes, reçus et rapports en PDF : produits par le navigateur.
- Page du QR code : lit une copie publique limitée aux informations autorisées, accessible seulement avec le code aléatoire de la carte.
- Comptes : créés par l'administrateur technique ou le super administrateur dans l'application, avec une adresse au domaine de la fondation (nom@fgeorgesokanda.org), dont la boîte doit exister pour réinitialiser le mot de passe. Les rôles sont enregistrés dans la base et vérifiés par les règles de sécurité. Un compte sans rôle n'a accès à rien.
- Sauvegarde : l'administrateur technique ou le super administrateur télécharge une copie des données, au moins une fois par mois, sans les dossiers sensibles. Ce fichier se consulte ; l'application ne le recharge pas. Une restauration depuis l'application obligerait à ouvrir au super administrateur l'écriture de reçus, de numéros et de lignes du journal à une date passée, ce que la base interdit à tous.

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
| comptes_speciaux, noms_comptes, decisions_comptes | Comptes spéciaux | nom, type, devise, projet, fermeture ; nom réservé ; décision, motif |
| virements, decisions_virements | Virements vers un compte spécial et reversements | origine, destination, montant, taux, motif, accord du bailleur, projet ; décision, motif |
| pieces_virements | Pièces des reversements | virement, image réduite |
| pieces_recettes | Justificatifs des recettes directes | recette, image réduite |
| rubriques | Classement des recettes et dépenses | nom, type |
| budgets | Prévisions facultatives | année, rubrique, montant |
| exercices | Années | année, ouverte ou close, soldes à la clôture |
| comptages | Argent compté dans les caisses | compte, date, somme, compté par |
| cartes | Copie publique des cartes, lue par le QR code | code aléatoire, membre, informations autorisées, active |
| recus_publics | Copie publique des reçus, lue par le QR code | code aléatoire, numéro, date, montant, annulé, détail du reçu imprimé (effacé à l'annulation) |
| utilisateurs | Comptes et droits | nom, rôle, actif |
| appareils | Séries de numéros | lettre de la série, utilisateur, dernier numéro de membre, dernier numéro de reçu |
| depenses, avis_depenses, decisions_depenses | Demandes de dépense et leur circuit | demande, avis du Directeur, décision, autorité |
| controles | Contrôle du Trésorier général | objet vérifié, observation, auteur, date |
| delegations | Délégations du Président | prérogatives, début, fin, motif, retrait |
| proces_verbaux, actes, validations_actes | Conseil d'administration | date, présences, résolutions ; acte et sa validation |
| courriers, archives | Courrier et documents classés | numéro, date, correspondant, objet ; titre, catégorie, rangement |
| projets, activites, indicateurs, mesures, rapports | Projets | nom, dates, budget prévisionnel ; activités et leur validation ; résultats |
| demandes_financement | Financement des projets | projet, montant, objet, avis et décision |
| beneficiaires, aides | Personnes aidées et aides remises | identité, situation, nature, valeur, projet, décharge |
| associations_feminines, accompagnements, formations | Programmes | membres, activité, participants |
| dossiers_sensibles | Enfants et familles, lus un par un, accès restreint | numéro, nom, motif, responsable, suivi |
| registre_dossiers | Liste des dossiers sensibles, même accès restreint | numéro, type, dates d'ouverture et de clôture |
| validations_activites, validations_sociales | Validation des activités par le Directeur | activité, décision, motif |
| statistiques_sociales | Chiffres sans noms | totaux par période |
| donateurs, dons, pieces_dons | Dons et donateurs | nom, contacts ; numéro, donateur, date, montant ou bien, devise, projet ; pièce |
| achats | Dépenses payées qui peuvent entrer à l'inventaire, lues par le secrétaire administratif | numéro, libellé, date, valeur |
| biens, sorties, avis_sorties, decisions_sorties | Inventaire et circuit de sortie | numéro, bien, acquisition, valeur, emplacement, détenteur, état ; motif, avis, décision |
| inventaires, pointages | Inventaire annuel | année, clôture ; bien vu ou non |
| pieces_aides | Justificatifs joints aux aides | aide, image réduite |
| parametres/aide | Numéro du bouton d'assistance, lisible sans connexion | numéro |
| lectures | Ce que chaque personne a lu, pour elle seule | messages et sujets lus, avis marqués « Lu » |
| envois | Messages aux membres | modèle, texte, moyen d'envoi, personnes dont l'envoi est confirmé |
| suppressions | Preuve d'une suppression par le super administrateur | objet, motif, ligne du journal |
| journal | Trace des actions, que personne ne modifie ni n'efface | auteur, action, objet, date, motif |

Règles :

- L'enregistrement d'un versement écrit en une seule opération le versement, la recette, le numéro de reçu et l'historique de la carte. Tout est enregistré, ou rien.
- Le montant payé est copié dans le versement. Un changement de tarif ne modifie pas le passé.
- Un remplaçant peut créer la recette liée à une cotisation qu'il saisit, sans accéder au reste des finances.
- Les mois dus, les retards et les soldes sont calculés à partir des versements et des écritures.
- Les photos et justificatifs sont séparés pour que les listes se chargent vite.

## 10. Hors de la première version (proposition)

Après la mise en service : convocations aux réunions, attestations, espace personnel du membre, paiement en ligne, envoi automatique de messages.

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

## 13. Points remplacés par les orientations du Président

| Ce qui était prévu ou construit | Ce qui s'applique |
|---|---|
| Le comptable, le Directeur exécutif ou le secrétaire général approuvait une dépense | Le Directeur exécutif approuve dans son seuil ; le comptable n'approuve plus |
| Aucun seuil ni second niveau | Au-dessus de 300 USD, ou de son équivalent en CDF au taux du jour, avis du Directeur puis approbation du Président |
| Une dépense pouvait être payée sur un bon signé, puis confirmée | Aucun paiement avant l'approbation |
| Le justificatif pouvait manquer | La demande part avec son justificatif |
| La paie était approuvée par une ou deux personnes, sans seuil | Même circuit que les dépenses |
| Le budget était enregistré par le comptable ou le conseil, sans circuit | Préparé, transmis, avis du Trésorier général, approuvé par le Président |
| Le conseil d'administration avait un accès en modification | Lecture seule ; la gestion revient à la direction exécutive |
| Le conseil en modification corrigeait une adhésion, encaissait et saisissait | Le Directeur exécutif corrige l'adhésion, le comptable encaisse et saisit |
| Président et Trésorier général n'avaient pas de profil | Deux profils distincts |
| Le secrétaire général n'administrait que les absences du Directeur | Il tient les procès-verbaux et les actes, et agit pour le Président sur délégation |
| Les fiches d'agents étaient fermées au secrétaire | Le secrétaire administratif les tient, sans les rémunérations |
| Les fiches des bénéficiaires étaient ouvertes au super admin, au secrétaire et au secrétaire général | La chargée genre les tient, avec le Directeur exécutif ; dossiers sensibles restreints |
| Les projets n'avaient pas de responsable attitré | Le chargé des projets les tient, le Directeur valide les activités |
| Procès-verbaux, courrier et documents étaient hors de la première version | Ils en font partie |
| Les états annuels étaient vérifiés par le comptable | Le comptable les produit, le Trésorier général les vérifie |
| La clôture et les soldes d'ouverture revenaient au super admin | Ils reviennent au comptable |
| Un seul profil d'administration, qui assistait et réglait tout | Un administrateur technique pour la gestion courante, et un compte de secours |

Un point s'écarte du texte du Président : il décrit le super administrateur comme un profil de gestion technique. La fondation a retenu deux profils. L'administrateur technique correspond à cette description ; le super administrateur reste un compte de secours, avec tous les droits, sous trace obligatoire.

## 14. Le développeur

Hub FGO est développé par Chadrack Londe, journaliste et spécialiste de la communication stratégique basé à Kindu. Il a plus de quinze ans d'expérience dans le journalisme et dirige la Radio Télé Communautaire Maniema Libertés depuis début 2021, soit six ans. Il coordonne aussi les contenus francophones pour l'Afrique à United Methodist Communications. Il a étudié le droit économique et social ainsi que les sciences de l'information et de la communication. Il est titulaire d'un master en gestion de la communication stratégique d'Africa University, au Zimbabwe, et poursuit un second master, en communication stratégique des organisations, à l'Université de Kindu, où il est en année terminale.

Il conçoit des logiciels pour des besoins qu'il rencontre dans les médias, à l'université et à l'église. Pour la Radio Maniema Libertés, il développe Livre de Caisse, qui réunit les livres de caisse en francs et en dollars, les factures et les reçus. Radio Flow organise le travail d'une rédaction radio, de la proposition des sujets au conducteur des éditions. Pour l'Université de Kindu, il travaille à Uniki Hub, la base commune des étudiants, des enseignants et des agents, avec le suivi des frais académiques.

Pour l'Église Méthodiste Unie, il a entrepris ÉMU Compagnon, qui rassemble la Bible, des cantiques et un dictionnaire biblique sur téléphone, et Ibada, un logiciel de projection pour le culte. La série Mtandao sert à la vente de tickets Wi-Fi et à la gestion de sites équipés de routeurs MikroTik. Ses autres projets comprennent Andika, qui transcrit des fichiers audio sur le téléphone sans connexion, des dictionnaires hors ligne, FOCUS, un lanceur Android sans publicité, et l'application mobile de Watoto News.

Contact et portfolio : https://chadracklonde.vercel.app
