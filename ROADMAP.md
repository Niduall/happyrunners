# Feuille de route — HappyRunners

Dernière mise à jour : **13 décembre 2026**

Cette feuille de route garde les idées d’amélioration et les fonctionnalités
envisagées, avec leur priorité et leur coût. Elle ne remplace pas `AGENTS.md`
(règles techniques) ni `ARCHITECTURE.md` (fonctionnement).

## Règles de travail

- **Une tâche à la fois** : on termine, on vérifie, on montre le diff.
- `npm run lint`, `npm test` et `npm run build` avant toute présentation.
- **Aucun `git push` sans accord explicite.**
- Développement et tests uniquement sur la **base de test** ; la prod est en
  lecture seule (sauf validation explicite).
- Migration d’abord sur la base de test, puis en prod, **avant** l’interface.

## Livré — Lot rapide (8 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Contraste du texte secondaire** | Les heures et aides en `text-gray-400` à 12 px sont à ~2,7:1 sur blanc, sous WCAG AA (4,5:1). L’app s’utilise dehors, en plein soleil. | S | ✅ Livré |
| **Routes à la demande** | `Admin`, `ParcoursList` et `Chat` sont dans le bundle initial (631 Ko, 178 Ko gzip). Les charger seulement à la navigation accélère le premier écran. | S | ✅ Livré |
| **Agenda + partage** | Bouton `.ics` / Google Calendar pour le mercredi 12h30, et « Partager l’app ». Adoption et rappel sans dépendre du push. | S | ✅ Livré |

## Livré — Sauvegardes planifiées (9 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Sauvegardes planifiées** | Job quotidien qui exécute `backup.py save` et conserve un artefact chiffré, au lieu de dépendre d’une action manuelle. | M | ✅ Livré |

`backup.py` couvre désormais les **dix tables** (chat, push et historique
compris), et
`.github/workflows/backup.yml` sauvegarde la prod chaque jour à 3 h UTC dans
un artefact chiffré conservé 30 jours.

## Livré — Chat (10 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Répondre à un message** | Réponse citée dans le chat (`reply_to_id`), avec un aperçu du message d’origine. Utile dès qu’on est nombreux. L’aperçu est un instantané (`reply_to_body`, `reply_to_user_number`) qui survit à la purge des 30 jours. | M | ✅ Livré |

## Livré — Tests de bout en bout (12 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Tests de bout en bout** | Trois scénarios Playwright sur la base de test : connexion → présence/vote, envoi d’un message avec réponse citée, réaction puis « qui a réagi ». Ils ont déjà révélé une course entre « Je viens » et le chargement initial, corrigée. | M | ✅ Livré |

## Livré — Historique des sorties (16 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Historique des sorties** | Page `/historique` : 12 mercredis passés, présents, et **une sortie par personne et par semaine** (`weekly_runs`, clé `week_key,user_number`). Chacun déclare son propre parcours (liste ou « autre »), peut le corriger ou le retirer — le retrait reste possible même après la clôture ; déclarer remet la présence à « going ». Une semaine se fige au mercredi suivant 14h : seule la sortie la plus récente reste déclarable et corrigeable, et les cartes figées portent une mention « Semaine clôturée ». Les semaines sans présence ni sortie sont masquées (avec un compteur pour les déplier), sauf la semaine ouverte où l'on vient déclarer. L'accueil rappelle la sortie manquante dès 12h30 le jour du run, et un bouton « Je n'ai pas couru » coupe ce rappel **par personne** (`weekly_run_skips`, la réponse suit la personne d'un appareil à l'autre) ; la modale ne présélectionne rien sans indice. Nom, km et D+ sont figés à la déclaration, les stats personnelles comptent les valeurs connues. Le vote reste un simple indice. Source `manual` ou `gpx` selon que les chiffres ont été saisis ou lus dans un fichier ; `strava` reste à venir. | M | ✅ Livré |

## Exploré puis retiré — Montre et applications (18–20 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Le téléphone pousse ses séances** | Une application de santé du téléphone poste ses séances sur une Edge Function `ingest` avec une adresse personnelle ; la fonction dépose une proposition `pending`, et « Valider » dans `/historique` déclare la sortie (`source = 'health'`). Le jeton n'était stocké que **haché** en base. | M | ❌ Retiré |

Le code a fonctionné sur la base de test (proposition reçue, carte affichée,
validation écrite), puis a été **retiré** : il n'existe aucune voie gratuite et
simple pour envoyer les séances d'une montre vers HappyRunners.

- **iPhone** : HealthKit n'a pas d'API web ; il faut une application native ou
  un Raccourci, et la plupart des relais sont payants.
- **Android** : Health Connect n'expose rien en web ; l'application tierce est
  hors Play Store ou payante.
- **Strava** : depuis le 1er juin 2026, l'API exige un abonnement développeur
  actif, que le projet ne peut pas financer.

La solution retenue est **l'import GPX** dans une sortie « autre », déjà livré :
la personne exporte depuis sa montre et dépose le fichier. Aucun compte tiers,
aucun secret, aucune dépense. Le travail de la tâche 37 reste dans l'historique
git, avec un commit qui explique le retrait.

## Livré — Hors ligne réel (23 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Hors ligne réel** | La coquille était précachée, pas les données : sans réseau, l'accueil restait vide. Chaque lecture enregistre maintenant son dernier résultat, et un appareil hors ligne le relit au lieu d'attendre une réponse qui ne viendra pas. Un bandeau daté dit ce qu'on regarde. | M | ✅ Livré |

Le cache couvre les parcours, l'annuaire, les présences, les votes, les sorties
déclarées et « je n'ai pas couru », ainsi que la météo et les lectures groupées
de l'historique. **Aucune écriture n'est rejouée** : répondre, voter, déclarer
ou envoyer un message hors ligne échoue comme avant, et l'interface le dit. Un
instantané de plus de 30 jours est ignoré plutôt que présenté comme actuel.

## Livré — Notifications qui restent dans le centre (26 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Nettoyage des notifications** | Cliquer sur une notification laissait les autres dans le centre, surtout sur iPhone. Le service worker ferme le lot quand `notificationclick` arrive, mais WebKit ne le livre pas toujours et `getNotifications()` peut y être vide. La page ferme désormais le lot à l'ouverture, au retour au premier plan et sur le message envoyé par le worker, avec des réessais (iOS expose la liste en retard) et un balayage périodique. | S | ✅ Livré |

## Livré — Épingle, palette et profils dormants (1er décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Message épinglé** | Un message important (parcours du jour, consignes) reste en haut du fil, une seule épingle à la fois, n'importe qui peut l'épingler. La table `messages` garde **zéro politique UPDATE** : l'épingle passe par `pin_message(id)` (`SECURITY DEFINER`). | S/M | ✅ Livré |
| **Palette de réactions élargie** | 390 emoji en huit catégories (visages, cœurs, gestes, course, nourriture, nature, objets, fêtes), recherche sans accents et choix complet, ouverts par « Plus de réactions ». Les cinq réactions rapides restent sous la main ; cinq pastilles au maximum, puis « +N ». Le `CHECK` valide désormais un **format de clé**, plus une liste : ajouter un emoji ne demande plus de migration. Les `user_numbers` restent triés pour une liste stable au clic. | M | ✅ Livré |
| **Accueil sans les profils dormants** | Les personnes sans ouverture de l'app depuis 4 semaines sortent des trois groupes du tableau « Qui vient ? ». La trace (`last_seen_at`) est écrite au plus une fois par jour et par appareil, avec ou sans PIN ; la personne connectée reste toujours visible. La migration reconstitue la dernière trace connue (messages, présences, votes, sorties). | S/M | ✅ Livré |

## Livré — Ligue et badges (4 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Ligue et badges** | Page `/ligue` : classement sur les **12 derniers mercredis** ou sur l'**année civile**, par **régularité** (nombre de mercredis avec une sortie déclarée). Les ex æquo partagent le rang puis sont ordonnés par nom ; seuls les profils avec une sortie dans la fenêtre sont classés, les autres sont comptés. Sept badges cumulés sur tout l'historique : 10/25/50 sorties, 5/10 mercredis d'affilée, 100/500 km. Les distances inconnues ne comptent pas 0 km. Calcul pur dans `services/league.ts`, aucune migration, route à la demande depuis la barre de navigation. | M | ✅ Livré |

## Livré — Audit d'interface, lot rapide (4 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **« Qui vient ? » remonté** | Le tableau était à 1 547 px sur mobile, après la météo et cinq parcours. Il passe juste après le rappel de sortie : le groupe est ce qu'on vient chercher en ouvrant l'app. | S | ✅ Livré |
| **Parcours visibles avant la réponse** | Les parcours et les votes restent affichés avant « Je viens » : les voir motive. Le bouton de vote n'apparaît qu'une fois la présence confirmée, et le sous-titre invite à répondre. | S | ✅ Livré |
| **Historique allégé** | « Aucun parcours renseigné. » dans un cadre gris se répétait sur chaque semaine clôturée. Une ligne « Aucune sortie déclarée. » suffit ; le cadre reste uniquement sur la semaine encore ouverte, et le vote éventuel garde sa ligne. | S | ✅ Livré |
| **Connexion mobile** | Prénom et Nom restent empilés sous 640 px, et la carte ne répète plus « HappyRunners » sous l'en-tête. | S | ✅ Livré |

## Livré — Navigation principale (4 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Barre de navigation basse** | Accueil, Historique, Ligue et Messages étaient enterrés dans le menu du compte. Une barre fixe en bas les rend accessibles en un tap, avec l'état actif et la pastille de non-lus. Elle remplace l'icône Messages de l'en-tête (un seul comptage) et le menu ne répète plus Historique ni Ligue. Visible seulement pour une personne connectée, hors pages d'outils ; `safe-area` iPhone et marges basses sur chaque page. | S/M | ✅ Livré |

## Livré — Accueil compact et nouveautés (7 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Parcours en lignes** | Cinq cartes pleine largeur (~730 px) noyaient le classement. Chaque parcours tient sur une ligne (~71 px) : nom, distance, D+, votes, et la ligne entière se sélectionne. Le tracé est un bouton à part, chargé seulement à l'ouverture. La liste complète passe à ~355 px. | S/M | ✅ Livré |
| **Météo repliable** | La carte prenait ~354 px pour des informations consultatives. Température, condition, ressenti et pluie restent sur une ligne (~114 px) ; heures, vent, rafales et humidité se déplient derrière « Détails météo ». | S | ✅ Livré |
| **Pastille « Nouveautés »** | Un bandeau discret en haut de l'accueil annonce le dernier déploiement. La liste des changements vit dans l'app (`config/whatsNew.ts`) ; la version est la date du déploiement, et la lecture est mémorisée **par appareil** (`localStorage`). Ouvrir le bandeau le marque comme lu. Aucune migration. | S | ✅ Livré |

## Livré — Tracé des sorties (7 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Tracé d'une sortie « autre »** | Un GPX joint ne gardait que la distance et le D+ : le tracé était lu puis jeté. Il est maintenant conservé, simplifié (un point tous les 15 m, 2 000 au maximum) dans `weekly_runs.points`. L'historique déplie la carte depuis la ligne, qui charge les coordonnées seulement à l'ouverture ; les listes ne portent que `has_trace`. Corriger les chiffres préserve le tracé, passer à un parcours de la liste l'efface. Migration appliquée d'abord sur la base de test. | M | ✅ Livré |

## Livré — GIF dans les messages (8 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **GIF dans le chat** | Un bouton GIF ouvre un sélecteur KLIPY (tendances et recherche) au-dessus du composeur. Le GIF est un message dont le corps est l'URL du fichier : aucune migration, même purge de 30 jours, même suppression, mêmes réactions. Seuls les fichiers servis par KLIPY sont rendus en image ; une URL d'un autre hôte reste du texte. Le bouton reste masqué sans `VITE_KLIPY_API_KEY`. Tenor ayant fermé son API le 30 juin 2026, KLIPY le remplace ; sa clé de test est gratuite (100 appels/h), la clé de production s'obtient dans le Partner Panel. | S/M | ✅ Livré |

## Livré — Fusion des profils en double (13 décembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Fusion des doublons de profil** | Dans `/admin`, chaque profil a un bouton « Fusionner ». L’aperçu compte les présences, votes, sorties, « pas couru », réactions, messages, réponses citées et notifications qui seront rattachés au profil conservé. La fusion est **atomique** en base (une seule transaction) : le profil conservé fait foi en cas de conflit, puis le profil source est supprimé. Le profil de la session en cours ne peut pas être supprimé, et une confirmation explicite est obligatoire. Migration `2026-12-09_fusion_profils.sql`. | M | ✅ Livré |

## À faire ensuite

Rien de planifié pour l’instant. Les pistes ci-dessous sont explorées, pas
engagées.

## Exploré plus tard — montres et plateformes

Idées notées le 16 novembre 2026, revues le 18 et le 20 novembre 2026. La voie
du téléphone qui pousse vers `ingest` a été essayée puis **retirée** (voir plus
haut). Les pistes ci-dessous restent écartées pour les mêmes raisons : elles
demandent des comptes développeur, des secrets serveur ou une application
native, donc un autre projet que cette PWA.

| Piste | Ce qu'il faudrait | Réalité à connaître |
|---|---|---|
| **Import GPX / FIT depuis une montre** | Un simple champ fichier dans la déclaration de sortie. GPX est déjà lu (`gpxParser`) ; le FIT de Garmin demanderait un parseur dédié. | La plus simple, et elle règle 90 % du besoin : la personne exporte depuis sa montre et dépose le fichier. Aucun compte tiers, aucun secret. Le GPX d'une sortie « autre » est **livré** ; il reste le FIT. |
| **Strava comme passerelle** | OAuth standard (client id + **secret** dans une Edge Function), scope `activity:read`, une requête par personne et par semaine. Garmin Connect synchronise déjà ses activités vers Strava. | Envisagée puis **écartée** : l'app API est payante (~80 $/an) et sa politique réserve les données au propriétaire (2.3, 6.1) tout en interdisant les proxys et agrégateurs (5.16). Incompatible avec un historique visible par le groupe. |
| **Apple Health** | Aucune API web : HealthKit exige une app native iOS. Le relais par une application de santé a été essayé (voir « Exploré puis retiré »). | Une intégration directe dans la PWA reste impossible : elle demanderait une app native. Les relais gratuits et simples n'existent pas, et les payants sont à la charge de chaque personne — le projet ne les finance pas. |
| **Garmin Personal API** | Depuis 2026, chaque personne peut créer sa **propre** clé dans Garmin Connect Web (Réglages → Personal API Token), échangée contre un jeton de 24 h. Endpoints activités et téléchargement du fichier. | Faisable techniquement, déconseillé ici : la clé donne aussi accès au sommeil, à la fréquence cardiaque et au poids ; elle **expire en 30 à 365 jours** (renouvellement manuel) ; Garmin précise qu'elle n'est pas prévue pour une application servant plusieurs personnes. Et la stocker dans une base à RLS ouverte serait pire que le PIN. |
| **Garmin Business API** | Programme partenaire : société, dossier, approbation, OAuth multi-utilisateurs. | Surdimensionné pour un groupe de collègues, et l'ouverture aux nouveaux dossiers a été suspendue puis rouverte. À ne pas viser. |
| **Application sur montre** | watchOS ou Wear OS : une app native, donc Swift/Kotlin, un compte développeur Apple (99 $/an) et une revalidation. | Une PWA ne tourne pas sur une montre. C'est un second produit, pas une tâche de cette feuille de route. |

## Écarté volontairement

- **Indicateur de frappe et accusés de lecture** : bruit et charge pour un
  groupe de collègues.
- **Photos dans le chat** : stockage, modération et confidentialité pour un
  gain limité.
- **Realtime** : le polling 5 s suffit, le plan gratuit est instable (déjà
  documenté dans `AGENTS.md`).
- **Plusieurs emoji par personne et par message** : la clé primaire
  `message_reactions(message_id, user_number)` porte la règle « une seule
  réaction par personne ».
- **Sécurité forte** : RLS ouverte et authentification client assumées pour un
  club entre collègues. À revoir seulement si l’app dépasse ce cercle.

## Livré — Adoption des notifications (30 novembre 2026)

| Tâche | Pourquoi | Effort | État |
|---|---|---|---|
| **Carte d'adoption** | Sur l'accueil, une carte en deux temps : installer l'app, puis activer les notifications. Android/Chromium ouvre la boîte native (`beforeinstallprompt`) ; iPhone Safari affiche les étapes « Partager → Sur l'écran d'accueil ». « Plus tard » masque 7 jours, trois refus arrêtent les rappels, et une installation rouvre droit à un seul rappel. L'état push est partagé par `PushProvider`, donc la carte et le menu restent synchronisés. | M | ✅ Livré |

## Déjà livré (ne pas reproposer)

- **Hors ligne réel** : les lectures de l'accueil (parcours, annuaire,
  présences, votes, sorties déclarées, météo) sont servies depuis un instantané
  local daté quand l'appareil est hors ligne. Un bandeau dit l'âge des données.
  Aucune écriture n'est rejouée.
- Historique `/historique` : une sortie par personne et par mercredi, correction
  et retrait, semaines vides masquées, semaine clôturée annoncée.
- **Distance et D+ d'une sortie « autre »** : saisie à la main, ou pré-remplis
  par un **GPX** (`source = 'gpx'`, les chiffres seuls sont gardés). Les deux
  champs restent modifiables ; une correction repasse en `manual`. Aucune
  migration.
- « Je n'ai pas couru » **par personne** (`weekly_run_skips`) : la réponse suit
  la personne d'un téléphone à l'autre, et déclarer une sortie l'efface.
- **Import GPX** : la voie retenue pour les sorties issues d'une montre.
  L'envoi automatique depuis le téléphone a été exploré puis retiré ; ne pas le
  reproposer sans une voie gratuite et simple.
- Chat sur 30 jours glissants, envoi optimiste, non-lus, polling 5 s / 30 s.
- Réactions : **palette raisonnée** (390 emoji classés en huit catégories,
  recherche sans accents) ouverte par « Plus de réactions » ; les cinq rapides restent
  sous la main, et la **liste des personnes ayant réagi** s'ouvre au clic sur
  une pastille. Cinq pastilles au maximum, puis « +N ».
- Contraste du texte secondaire en `gray-500` (WCAG AA) sur les heures, aides
  et états d’envoi.
- Pages secondaires (`Admin`, `Chat`, `ParcoursList`) chargées à la demande.
- Fichier d’agenda `.ics` de la sortie du mercredi et partage de l’app.
- Notifications push résilientes, préférences par personne, rappel du mardi.
- **Carte d'adoption** : installer l'app (bouton natif sur Android, étapes
  Safari sur iPhone), puis activer les notifications ; « Plus tard » 7 jours,
  arrêt après trois refus, réouverture après installation.
- Tests E2E Playwright (connexion/vote, chat + réponse citée, réactions), sur la
  base de test uniquement.
- PIN optionnel, appareil de confiance, console de réinitialisation admin.
- Météo Open-Meteo 16 jours, bandeau « autour de 12h30 ».
- Sous-titre « Prévision à 12h30 » remonté à 16 px gris 700 : il porte
  l'information, il n'est plus un texte secondaire discret.
- Présences, votes multi-parcours, tableau « Qui vient ? » — les profils
  sans ouverture depuis 4 semaines en sortent, la personne connectée reste.
- Import GPX (XML et JSON Strava), carte Leaflet chargée à la demande.
- Sauvegarde/restauration `backup.py`, CI lint + tests + build.

## Lexique

- **Route à la demande** : le code d’une page n’est téléchargé qu’au moment où
  on ouvre cette page, au lieu d’être dans le fichier JavaScript chargé au
  démarrage.
- **S / M / L** : quelques heures / une à deux séances / plusieurs séances.
