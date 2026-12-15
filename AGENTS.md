# AGENTS.md - HappyRunners

## ⛔ RÈGLE ABSOLUE — NE JAMAIS PUSHER SANS ACCORD

**`git push` est interdit tant que l'utilisateur n'a pas explicitement validé.**

Avant chaque push, tu DOIS :
1. Lister les fichiers modifiés
2. Expliquer ce que chaque changement fait et **pourquoi**
3. Montrer le résultat de `npm test` et `npm run build`
4. Attendre un accord explicite (« go », « ok », « validé », « pousse »)

`git commit` local est autorisé. `git push` ne l'est pas.

Cette règle a été ajoutée parce que des modifications non testées ont été poussées en production et ont cassé l'auth à plusieurs reprises.

---

## Project Overview
PWA pour organiser les courses du mercredi midi entre collègues.
React 19 + TypeScript + Vite + Tailwind v4 + Leaflet + Supabase.

**Voir `ARCHITECTURE.md` pour la cartographie complète** (machine à états, tables, flux, points d'attention).

## Key Commands
```bash
npm run dev        # Dev server (prod, .env)
npm run dev:test   # Dev server sur la base de test (.env.test)
npm run build      # TypeScript check + Vite build
npm run preview    # Preview production build
npm test           # Unit + integration tests (Vitest)
npm test:watch     # Watch mode
npm run test:e2e   # Bout en bout (Playwright, base de test)
npm run test:e2e:ui
npm run perf       # LCP/CLS/TBT sur un preview local (base de test)
npm run lint       # ESLint (TypeScript + règles React hooks)
npm run lint:fix   # ESLint avec corrections automatiques
npm run typecheck  # tsc --noEmit
```

## Workflow obligatoire avant livraison
```bash
npm run lint       # 0 erreur ESLint
npm test           # toute la suite doit passer
npm run build      # 0 erreur TypeScript
# puis : présenter les changements, attendre validation, puis push
```

## Architecture (résumé)
- **Diagnostic** : pour un symptôme précis, commencer par la table « Diagnostic
  rapide : où regarder » d'`ARCHITECTURE.md` avant de parcourir `src/`.
- **Client base** : `src/lib/supabase.ts` expose un `PostgrestClient`
  (`@supabase/postgrest-js`), **pas** `@supabase/supabase-js`. L'app n'utilise
  ni Auth, ni Storage, ni Realtime : le client complet alourdissait le premier
  écran d'environ 50 Ko gzip pour des modules jamais appelés. Seuls `from()` et
  `rpc()` existent ici — ne pas réintroduire le client complet sans besoin.
- **Dates** : `src/lib/dates.ts` formate avec `Intl.DateTimeFormat`
  (jour, date courte, heure, clés `AAAA-MM-JJ`). `date-fns` a été retiré :
  il ne servait que pour cinq opérations et pesait ~7 Ko gzip. Ne pas le
  réintroduire pour un seul format ; ajouter un helper ici.
- **SPA**: React 19 + React Router
- **PWA**: vite-plugin-pwa, autoUpdate ; manifeste dans `src/config/pwaManifest.ts` (nom, `lang: fr`, couleur de marque, icônes PNG testées) ; mise à jour surveillée par `src/services/swUpdate.ts`
- **Auth**: Prénom/Nom → `user_number` (entier attribué par la base, **jamais dérivé du nom**). PIN 4 chiffres hashé stocké en base (`user_profiles.pin_hash`), jamais en localStorage
- **State**: Supabase = source de vérité. localStorage = cache utilisateur local
- **Polling**: 30s pour parcours + participations

## Key Files
| File | Purpose |
|------|---------|
| `src/hooks/useAuth.tsx` | `AuthProvider` (Context) + `useAuth` |
| `src/services/pin.ts` | `hashPin` (hash simple côté client) |
| `src/hooks/useParcours.ts` | Parcours CRUD + 30s polling |
| `src/hooks/useParcoursVotes.ts` | Votes hebdo multi-parcours + roster + 30s polling — **source unique** |
| `src/hooks/useProfiles.ts` | Annuaire complet (une requête au montage), pour afficher aussi les sans-réponse |
| `src/services/presenceRows.ts` | Fusion annuaire + réponses → lignes du tableau (`status: null` = sans réponse) |
| `src/services/voteTallies.ts` | Décompte unique des votes (présents seulement), partagé par le hook et `getWeekTallies` |
| `src/hooks/useWeather.ts` | Météo mercredi 12h30 |
| `src/services/supabaseService.ts` | API Supabase |
| `src/lib/dates.ts` | dates en français via `Intl`, sans `date-fns` |
| `src/components/ErrorBoundary.tsx` | filet global : écran d'erreur lisible et reprise unique sur chunk manquant |
| `src/lib/chunkReload.ts` | détection d'un import dynamique en échec + rechargement anti-boucle |
| `src/lib/supabase.ts` | client PostgREST seul (`@supabase/postgrest-js`) : `from()` et `rpc()` uniquement |
| `src/services/storage.ts` | cache utilisateur local (invalide les ids non entiers) |
| `src/services/offlineCache.ts` | cache de lecture hors ligne : `readThrough`, instantanés localStorage |
| `src/services/offlineStore.ts` | état de connexion partagé + date des données affichées |
| `src/hooks/useOfflineStatus.ts` | lecture de cet état dans React (`useSyncExternalStore`) |
| `src/components/OfflineBanner.tsx` | bandeau « Hors ligne · dernières données du … » |
| `src/services/gpxParser.ts` | GPX (XML + JSON Strava) |
| `src/services/gifs.ts` | GIF KLIPY : validation d'URL, lecture de la réponse, recherche (clé publique) |
| `src/services/weatherApi.ts` | Open-Meteo (16 jours, sans clé) |
| `src/services/weatherCode.ts` | Codes WMO → emoji |
| `src/components/Auth.tsx` | `LoginForm` |
| `src/components/UserMenu.tsx` | menu du profil : nom, sécurité (PIN), déconnexion |
| `src/components/ParcoursVoteRow.tsx` | Parcours en une ligne : sélection d'un tap, votes, tracé à la demande |
| `src/components/WeatherCard.tsx` | Météo du run ; `collapsible` replie heures et vent derrière « Détails » |
| `src/components/WhatsNew.tsx` | Bandeau « Nouveautés » de l'accueil, une fois par appareil |
| `src/components/LazyMapView.tsx` | carte Leaflet chargée à la demande — **importer ce composant, pas `MapView`** |
| `src/components/ParticipantsTable.tsx` | Tout le groupe : présents en lignes (avec parcours), sans-réponse et absents en puces |
| `src/pages/Chat.tsx` | fil de discussion `/messages` : jours, auto-défilement, noms en double |
| `src/pages/History.tsx` | historique `/historique` : 12 mercredis, stats personnelles, déclaration du parcours couru |
| `src/services/history.ts` | logique pure de l'historique : semaines passées, sorties par personne, stats km/D+ |
| `src/services/trace.ts` | simplification d'un tracé GPX (1 point/15 m, max 2 000) + relecture sûre |
| `src/hooks/useHistory.ts` | chargement groupé des 12 semaines + `declare` |
| `src/hooks/useLastRun.ts` | sortie encore déclarable pour le rappel de l'accueil + « je n'ai pas couru » |
| `src/components/DeclareRunModal.tsx` | déclaration du parcours personnel (liste ou « autre ») |
| `src/components/RunHistoryRow.tsx` | ligne de sortie déclarée, tracé déplié et chargé à la demande |
| `src/components/ChatComposer.tsx` | saisie du chat (Entrée envoie, Maj+Entrée à la ligne) ; bouton GIF si la clé KLIPY est configurée |
| `src/services/chatComposerActivity.ts` | état partagé « saisie en cours dans le chat » : masque la barre basse sous le clavier |
| `src/hooks/useVisualViewport.ts` | zone réellement visible (`height` + `offsetTop`) pour caler le composeur sur le clavier |
| `src/components/GifPicker.tsx` | sélecteur de GIF KLIPY en feuille plein écran mobile : tendances, recherche, attribution |
| `src/components/ChatMessageBubble.tsx` | bulle, état d'envoi, suppression par l'auteur, rendu d'un GIF |
| `src/components/BottomNav.tsx` | barre de navigation basse : Accueil, Historique, Ligue, Messages + pastille de non-lus |
| `src/components/RequireUser.tsx` | réserve une route aux personnes connectées (redirige vers `/`) |
| `src/pages/Admin.tsx` | console admin : PIN et fusion de deux profils créés pour la même personne |
| `src/components/AdminPinResetModal.tsx` | PIN provisoire ou retrait, sans jamais afficher le hash |
| `src/components/AdminMergeModal.tsx` | aperçu puis confirmation d'une fusion de profils irréversible |

## Critical Implementation Details

### Auth — machine à états + Context
```
loading → first_login | pin_verification → authenticated
```

**`useAuth()` est un Context (`AuthProvider` monté dans `main.tsx`).**
C'est NON NÉGOCIABLE : sans ça, chaque composant a son propre état et on obtient
« Bonjour undefined undefined » + champs PIN manquants. Ce bug a coûté plusieurs
itérations. `useAuth()` hors provider → throw explicite plutôt qu'un état silencieux faux.
- `loading` → `first_login` : pas de user en localStorage
- `loading` → `pin_verification` : profil en base avec `pin_hash`
- `createUserProfile()` vérifie la base **avant** de créer — si un PIN existe, bascule en `pin_verification` et **n'écrase jamais** le PIN
- `verifyUserPin()` appelle `ensureLocalUser()` **avant** `setMode('authenticated')`
- `logout()` remet `first_login` — **pas** de rechargement nécessaire

### ⚠️ Ne PAS utiliser de rechargement de page dans les flux d'auth
Les anciens bugs venaient de `window.location.href = '/'` qui causait des boucles d'état. L'hydratation est maintenant correcte via le state machine. Si tu penses avoir besoin d'un rechargement, vérifie d'abord si un état manque dans `useAuth`.

### Identifiant unique : `user_number`
Entier attribué par la base (1, 2, 3…), **jamais modifié**.
- Changer son nom ne touche PAS l'identifiant → votes, PIN et historique suivent
- `findProfileByName(firstName, lastName)` retrouve le numéro sur un autre appareil
- Les noms sont lus via JOIN sur `user_profiles`, jamais dupliqués
- ⚠️ Ne jamais réintroduire un identifiant dérivé du nom : c'est la source du bug
  « changer de nom casse les votes »

### GPX Parsing
- Formats : XML GPX (`trk`, `rte`, `wpt`), JSON Strava `{ "points": [...] }`
- Le XML est lu avec le `DOMParser` natif, **pas** avec `gpxparser` (retiré en
  tâche 13 : il tirait jsdom 15 et cassait le teardown des tests)
- Retourne `{ distance_km, elevation_gain_m, points[] }`
- Le D+ ne cumule qu'entre altitudes connues (une altitude absente vaut
  « inconnue », jamais 0)
- La liste (`getParcours`) ne charge **jamais** `points` (1,1 Mo pour 5
  parcours). Utiliser `useParcoursPoints(id)` (qui appelle
  `getParcoursPoints`) quand la carte est dépliée ; le hook garde le tracé en
  cache tant que le composant reste monté.

### Polling
- `useParcours.ts` : `setInterval(loadParcours, 30000)`
- `useParcoursVotes.ts` : `setInterval(loadAll, 30000)`
- Aucun composant ne doit implémenter sa propre écoute
- `useParcoursVotes` ne refetch `getWeekAttendances` que si la liste des
  présents n'est pas fournie par Home. Après un vote, recharger les votes
  seuls (`loadVotesOnly`), pas les présences.
- Ne pas remplacer une référence inchangée au polling : comparer les données
  avant `setState` (listes, compteurs, choix). Sinon Home se re-rend toutes
  les 30 s pour rien.
- `useProfiles` (annuaire) ne se recharge **pas** en boucle : il ne dépend pas
  de la semaine. Une personne qui s'inscrit apparaît dès qu'elle répond, puis
  avec tout le monde au rechargement suivant.
- **Une écriture optimiste invalide les chargements déjà partis** : dans
  `useAttendance`, `setMyStatus` incrémente `mutationRef`, et `loadAll` ignore
  une réponse dont la mutation a changé entre-temps. Sans ça, cliquer
  « Je viens » pendant le chargement initial réappliquait l'ancien état et
  verrouillait les parcours jusqu'au polling suivant (30 s). Même principe que
  `mutationRef` dans `useMessages`.

### Fil de discussion (chat)
- Table `messages` : **pas de `week_key`**. La fenêtre est **glissante de
  30 jours** (`MESSAGE_RETENTION_DAYS`), calculée depuis `created_at`. Un
  message du mercredi reste donc visible le mardi suivant, puis sort seul.
- **Le chat est réservé aux personnes connectées** : la route `/messages` est
  enveloppée par `RequireUser`, qui redirige vers `/` (et empêche le montage,
  donc les requêtes) sans identité. L'entrée « Messages » et la pastille de la
  barre basse n'apparaissent que si `isAuthenticated` ; `useUnreadMessages(enabled)`
  ne compte rien pour un visiteur. `useMessages(null)` continue de refuser
  l'envoi : un message doit avoir un auteur.
- **Pas de Realtime.** Le plan gratuit est instable (piège 7) et tout le projet
  fonctionne au polling. `useMessages` interroge toutes les **5 s** quand le
  chat est visible, **30 s** en arrière-plan, et immédiatement au retour sur
  l'onglet. Ne pas réintroduire de websocket pour « faire plus vivant ».
- **Aucune politique UPDATE** : un message ne s'édite pas, même avec la clé
  anon. La longueur (1 à 500) est un `CHECK` en base, pas seulement côté UI.
- **Purge** : `purgeOldMessages()` au chargement du chat, avec la **même
  borne** que la lecture (`retentionCutoff()`). Pas de cron, pas de fonction
  planifiée ; si personne n'ouvre le chat, rien n'est purgé et ce n'est pas
  grave — la lecture filtre déjà.
- **Envoi optimiste** : le message apparaît en local (`pending-…`), puis est
  remplacé par la ligne serveur. En cas d'échec il reste affiché en `failed`
  avec un réessai — le polling ne doit jamais l'effacer.
- Un polling **parti avant** une écriture locale est ignoré (`mutationRef`) :
  sa réponse ne connaît pas le message qu'on vient d'envoyer et le ferait
  disparaître.
- **Non-lus** : `lastReadAt` en `localStorage`, par appareil. Sans valeur
  (première visite), la pastille reste à zéro : on n'annonce pas 30 jours de
  messages comme non lus.
- **La pastille ne charge pas les messages** : `useUnreadMessages` fait un
  `count` toutes les 30 s, au retour sur l'onglet et quand la dernière lecture
  change. Ne pas y brancher `getRecentMessages`.
- **La pastille s’éteint tout de suite** : `writeLastRead` émet
  `MESSAGES_READ_EVENT` dans l’onglet (car `storage` ne se déclenche pas dans
  l’onglet qui écrit), et `BottomNav` masque aussi la pastille dès que la page
  courante est `/messages`. Sans ces deux chemins, elle restait allumée jusqu’au
  polling de 30 s après l’ouverture du chat. La lecture reste **monotone**
  (`markReadAt`) : un fil sans message plus récent ne fait pas reculer la date
  et ne rallume pas la pastille.
- **Ses propres messages ne comptent jamais** : `countMessagesSince(since, me)`
  ajoute `.neq('user_number', me)`. À l'envoi, on enregistre le `created_at`
  **serveur** du message enregistré : l'heure locale du message optimiste peut
  être en retard de quelques centaines de millisecondes et rallumait la
  pastille après chaque envoi.
- **Le chat ouvert vaut lecture** : `Chat` appelle `markAllRead()` après
  chargement. Revenir à l'accueil doit éteindre la pastille sans action.
- **Un vrai fil, pas une liste inversée** : le plus ancien en haut, arrivée en
  bas. Si la personne lisait plus haut, ne pas lui voler son défilement :
  afficher « Nouveau message », sauf pour son propre envoi.
- **Les images arrivent après le premier rendu** : un GIF est chargé à la
  demande, donc sa hauteur n'est pas connue quand le fil se cale en bas. Un
  `ResizeObserver` sur le contenu recolle au bas quand la hauteur change — mais
  seulement si la personne y était déjà. Sans lui, le dernier message GIF
  restait sous l'écran à l'ouverture. Ne pas le remplacer par un simple
  `scrollTop = scrollHeight` après le chargement des messages.
- **Deux prénoms identiques** : ajouter l'initiale du nom (« Julie D. »,
  « Julie M. ») uniquement quand le prénom est en double. Ne pas afficher le
  nom complet en permanence : le groupe se connaît.
- **Un GIF est un message dont le corps est l'URL du fichier.** Rien de plus
  en base : il suit la même purge de 30 jours, la même suppression et les
  mêmes réactions qu'un texte. Seuls les fichiers servis par KLIPY
  (`static.klipy.com`, `static.klipy.co`) sont rendus en image ; une URL
  d'un autre hôte reste du texte, pour ne pas faire fuiter l'adresse IP des
  lecteurs vers un serveur inconnu. `isGifUrl` et `messagePreview` vivent dans
  `services/gifs.ts`.
- **Tenor n'existe plus.** Son API s'est arrêtée le 30 juin 2026 ; KLIPY la
  remplace. La clé (`VITE_KLIPY_API_KEY`) est publique et voyage dans l'URL,
  donc dans le bundle : c'est une limite de débit, pas un secret. La définir
  dans Vercel ; **sans clé, le bouton GIF est masqué** plutôt que d'ouvrir un
  sélecteur cassé. La clé de test KLIPY est gratuite (100 appels/h) ; la clé
  de production s'obtient dans le Partner Panel.
- **Le sélecteur ne bloque pas la saisie** : c'est une **feuille plein écran
  sur mobile** (carte centrée sur ordinateur), posée sur la même boîte
  `visualViewport` que le chat. Le champ de recherche reste donc visible en
  haut quand le clavier s'ouvre, et la grille défile dessous. Un panneau
  flottant au-dessus du composeur sortait de l'écran avec le clavier : ne pas
  y revenir. Le brouillon texte reste intact quand on envoie un GIF. La
  recherche est temporisée (350 ms) et la requête précédente est annulée à
  chaque frappe. Le crédit « GIF par KLIPY » est obligatoire dans le
  sélecteur. Son champ fait **16 px sur mobile** et ne prend **pas le focus
  automatiquement** : sous 16 px, Safari iOS zoome sur le champ à l'ouverture
  et la page reste agrandie. La feuille se ferme par la croix, au clic sur le
  fond sombre ou par Échap.
- **Le composeur reste collé au clavier** : la page du chat est `fixed` et sa
  position/hauteur viennent de `visualViewport` (`useVisualViewport`), car
  `100dvh` ne suit pas le clavier virtuel. `offsetTop` est indispensable :
  sur iOS, Safari décale la zone visible pour amener le champ au-dessus du
  clavier, et un élément `fixed` reste ancré au document — sans cette
  compensation, le chat sortait entièrement de l'écran. Le document est mis
  en `overflow: hidden` pendant que le chat est monté. Pendant la saisie,
  `BottomNav` s'efface (`chatComposerActivity` + `useChatComposerActive`) :
  sinon la barre fixée en bas remontait au-dessus du clavier et recouvrait le
  composeur. La réserve `pb-[calc(3.5rem+env(safe-area-inset-bottom))]`
  disparaît alors. Ne pas remettre `h-dvh` seul, ni retirer `offsetTop`, ni
  laisser la barre visible pendant qu'on écrit.
- **La saisie du chat est à 16 px sur mobile** (`text-base sm:text-sm`) :
  en dessous, Safari iOS zoome automatiquement sur le champ et la page reste
  agrandie. Ne pas repasser le champ en `text-sm` sans le préfixe responsive.
- **Un message ne s'édite pas.** Suppression immédiate par son auteur, sans
  confirmation, bouton discret à gauche de la bulle. Le rouge reste réservé à
  cette action et aux erreurs.
- **Réactions : une seule par personne et par message.** La clé primaire
  `message_reactions(message_id, user_number)` porte la règle ; réagir à
  nouveau remplace la ligne (upsert), réappuyer sur le même emoji la retire.
  Ne pas autoriser plusieurs emoji par personne sans changer la clé primaire.
- **Le catalogue vit dans `src/services/reactions.ts`** : 390 emoji en huit
  catégories (visages, cœurs, gestes, course, nourriture, nature, objets,
  fêtes), un libellé français et des mots-clés par clé. C'est une palette
  **raisonnée**, pas tout Unicode : au-delà de ~500, il faudrait générer les
  libellés CLDR, virtualiser la grille et maintenir le catalogue chaque année.
  Une clé doit rester ≤ 24 caractères (`^[a-z][a-z0-9_]{0,23}$`) : c'est ce qui
  permet d'ajouter un emoji sans migration. `ReactionKey` en est
  dérivé, donc ajouter un emoji = ajouter une entrée, rien d'autre à câbler.
  La palette rapide garde les cinq historiques (`like`, `love`, `laugh`, `run`,
  `fire`) ; « Plus de réactions » ouvre le sélecteur complet (recherche sans
  accents, catégories, grille). On stocke toujours la **clé**, jamais l'emoji :
  changer un emoji ne touche pas aux données.
- **La base valide un FORMAT, pas une liste** : `reaction ~
  '^[a-z][a-z0-9_]{0,23}$'` (migration `2026-12-01_reactions_elargies.sql`).
  C'est ce qui évite une migration par emoji. Une clé inconnue du client est
  ignorée à l'affichage (`summarizeReactions`), jamais inventée : la base et
  l'interface peuvent évoluer séparément.
- **Cinq pastilles au maximum, puis « +N »** : au-delà, elles mangeraient plus
  de place que le message. « +N » ouvre la liste complète groupée par emoji.
  Les pastilles restent triées par nombre décroissant, puis par ordre du
  catalogue à égalité.
- **Le sélecteur ne vide pas sa recherche quand le fil se rafraîchit** :
  l'effet d'ouverture ne dépend que de `open`, `onClose` passe par une ref. Un
  effet dépendant de `onClose` se relançait à chaque rendu du parent (polling
  de 5 s) et effaçait la frappe en cours.
- **Les réactions se chargent avec le message** (`select` imbriqué
  `message_reactions(user_number,reaction)`) : pas de N+1 à chaque polling de
  5 s. Un message optimiste (`pending-…`) n'a pas d'identifiant serveur et ne
  peut pas recevoir de réaction.
- **Bascule optimiste** : la pastille change immédiatement, puis le serveur
  est prévenu ; en cas d'échec, l'état exact d'avant est restauré. Comme pour
  l'envoi, incrémenter `mutationRef` invalide les pollings déjà partis.
- **Appui long = palette** (450 ms, annulé dès 8 px de mouvement) : c'est le
  geste des messageries, disponible sur tous les messages. Les messages reçus
  ont en plus un **bouton smiley à droite**, affiché au survol ou au focus
  clavier — indispensable à ces deux usages, qui ne peuvent pas « appuyer
  longuement » ; les pastilles existantes sont aussi des boutons. Il reste dans
  le DOM et redevient cliquable au survol/focus (`pointer-events`), et visible
  tant que la palette est ouverte.
- **Qui a réagi : un appui sur une pastille** ouvre la liste des personnes,
  comme sur WhatsApp ; elle n'est jamais affichée au repos. Le tap ne bascule
  donc plus la réaction : ajouter ou retirer se fait dans la palette, où
  l'emoji déjà choisi est marqué. Les pastilles **chevauchent le bord bas de la
  bulle**, calées sur son coin extérieur (gauche pour un message reçu, droite
  pour le sien), avec un anneau `ring-gray-50` qui les détache de la bulle,
  comme sur WhatsApp. La liste est triée par prénom, nomme la
  personne connectée « (vous) », se ferme au clic extérieur et par Échap (le
  focus revient à la pastille). `summarizeReactions` expose les `userNumbers`
  triés par `user_number` pour que l'ordre ne change pas d'un polling à
  l'autre ; les prénoms viennent de la map déjà calculée par `Chat` (initiale
  du nom en cas de doublon).
- **La sélection de texte est coupée sur mobile** (`@media (hover: none)` dans
  `index.css`, classe `.chat-message-text`) : sans ça, l'appui long ouvre le
  menu natif et ses poignées par-dessus la palette. D'où **« Copier le
  message »** dans la palette, qui garde la copie possible. Sur ordinateur,
  la sélection reste active.
- **L'heure est dans la bulle**, sur la **dernière ligne** du texte, comme sur
  WhatsApp : elle flotte à droite (`float-right`), ce qui réserve sa place sans
  créer de seconde ligne, avec seulement 2 px de descente
  (`translate-y-0.5`). Elle est à **10 px** (métadonnée, seule exception à la
  règle des 12 px). Ne pas la descendre au bas de la bulle : les bulles courtes
  s'élargissaient et gardaient un vide en haut à droite. L'avatar est aligné sur
  le haut de la bulle.
- **Le bouton de réaction n'apparaît qu'au survol ou au focus** des messages
  reçus, à droite de la bulle, sans superposition. Il reprend **le design de la
  prod** : icône grise de 32 px (`h-8 w-8`), sans bordure ni fond, 44 px de
  cible (`after:-inset-1.5`), fond gris et accent au survol. Au repos il est
  invisible **et non cliquable** (`pointer-events-none`) pour ne pas capter un
  tap sur mobile ; il reste dans le DOM pour le clavier et les lecteurs
  d'écran, et redevient visible/cliquable au `group-hover` ou au
  `focus-visible`. Les messages envoyés n'en ont pas : on ne réagit presque
  jamais à son propre message, et l'appui long reste disponible. Ne pas le
  remettre au-dessus de la bulle ni à cheval sur son bord, et ne pas le rendre
  permanent.
- **Cibles tactiles** : les pastilles font 36 px de haut mais 44 px de cible
  (`after:-inset-1`) ; le bouton smiley 32 px → 44 px (`after:-inset-1.5`).
  Ne pas retirer ces pseudo-éléments en « simplifiant » les classes.
- **La palette se retourne** vers le bas quand la bulle est à moins de 190 px
  du haut : sinon elle sort de la zone de défilement. Elle se ferme au clic
  extérieur, par Échap, et après un choix.
- **Aucune notification push pour une réaction** : un 👍 n'allume pas le
  téléphone de l'auteur.
- **Réponse citée** : `reply_to_id` garde le lien, `reply_to_body` et
  `reply_to_user_number` sont un **instantané** pris à l'envoi. Un message
  n'étant jamais modifié, l'instantané ne peut pas diverger ; il survit à la
  purge des 30 jours, qui remet seulement `reply_to_id` à NULL. Les deux clés
  étrangères sont en `ON DELETE SET NULL` : supprimer l'original ou son auteur
  n'emporte jamais la réponse. « Répondre » vit dans la palette (appui long,
  clic droit, ou bouton smiley sur les messages reçus), pas dans un bouton
  permanent sur la bulle. Le bandeau du composeur s'annule sans vider le texte
  déjà saisi, et la saisie reprend le focus après le choix.
- **Message épinglé** : `messages.pinned_at` (NULL = aucun) et un index partiel
  unique garantissent **une seule** épingle. Elle s'affiche dans un bandeau
  au-dessus du fil (auteur, texte tronqué, bouton retirer) et
  « Épingler / Désépingler » vit dans la palette. N'importe qui peut épingler :
  c'est un outil de groupe, comme le fil lui-même.
- **La table `messages` n'a toujours aucune politique UPDATE** : un message ne
  s'édite pas. L'épingle passe par `pin_message(id)` (`SECURITY DEFINER`), qui
  ne touche que `pinned_at`, en une transaction. `pin_message(NULL)` retire
  l'épingle. Ne pas la remplacer par un `update` client : RLS **filtre les
  lignes sans erreur** (0 ligne modifiée, HTTP 204), donc l'épingle semblerait
  marcher puis disparaîtrait au rechargement. Et ajouter une politique UPDATE
  rouvrirait la réécriture du texte.
- ⚠️ **Ordre de déploiement obligatoire pour l'épingle** : appliquer
  `migrations/2026-11-30_message_epingle.sql` **avant** de déployer
  l'interface. `getRecentMessages` sélectionne `pinned_at` ; sans la colonne,
  le chat entier tombe. Test d'abord, prod ensuite.
- ⚠️ **Ordre de déploiement obligatoire** : appliquer la migration
  `message_reactions` **avant** de déployer l'interface. La requête du chat
  référence la table : sans elle, `getRecentMessages` échoue et le fil ne
  s'affiche plus. Test d'abord, prod ensuite.
- ⚠️ **Même ordre pour la réponse citée** : appliquer
  `migrations/2026-11-10_tache34_reponse_chat.sql` avant de déployer
  l'interface. `getRecentMessages` et `sendMessage` sélectionnent les trois
  colonnes `reply_to_*` : sans elles, le chat entier tombe.

### Historique des sorties (tâche 35)
- **Le vote n'est pas la réalité.** `participations` dit ce que le groupe
  préférait ; `weekly_runs` dit ce que chaque personne a couru. Ne jamais
  présenter le parcours gagnant du vote comme un fait.
- **Une sortie par personne et par mercredi** : la clé primaire
  `(week_key, user_number)` porte la règle. Le groupe ne fait pas toujours le
  même parcours, et une ligue ou des badges exigent de savoir qui a fait quoi.
- **Chacun ne renseigne que la sienne** (upsert sur
  `week_key,user_number`). Personne ne peut écrire à la place d'un autre.
- **Retrait possible** : « Retirer ma sortie » supprime la ligne de la
  personne après confirmation. La présence de la semaine n'est **pas**
  modifiée : elle exprime une intention (« je viens »), pas une preuve de
  course. Déclarer l'avait passée à « going » ; l'annulation ne doit ni
  effacer une réponse réelle ni en inventer une.
- **Une semaine se fige au mercredi suivant 14h** : seule la sortie la plus
  récente (`weekKeys[0]`, la semaine qui vient de se terminer) reste
  déclarable et corrigeable. Au-delà, aucun bouton de correction n'est proposé
  et `useHistory` refuse l'écriture (`refuseIfFrozen`). Une fois la bascule
  passée, un oubli est définitif : c'est la règle annoncée dans l'interface.
  ⚠️ C'est une **règle d'interface**, pas une sécurité : la RLS est ouverte et
  la clé anon est dans le bundle. Elle empêche une correction de bonne foi de
  réécrire un classement passé, pas une écriture délibérée via l'API.
- **Le retrait, lui, reste toujours possible**, y compris sur une semaine
  clôturée. C'est un choix explicite : un retrait ne peut que **baisser ses
  propres totaux**, il ne réécrit jamais le classement des autres, et une
  sortie déclarée par erreur doit rester réparable. Les cartes figées portent
  donc un « Retirer ma sortie » discret, avec confirmation sur place (pas de
  modale pour une seule action destructive). Ne pas l'aligner sur la règle de
  correction : ce sont deux gestes différents.
- **Déclarer sa sortie remet la présence de la semaine à « going »**
  (`declareWeeklyRun` écrit la présence puis la sortie). Quelqu'un qui a couru
  sans avoir répondu doit pouvoir déclarer. Il n'y a donc **pas** de trigger
  `weekly_runs_require_going` : exiger la présence avant la déclaration
  bloquerait précisément ce cas.
- **La modale part de la sortie déjà déclarée** en correction, sinon du
  parcours le plus voté. **Sans sortie ni vote, rien n'est présélectionné** et
  « Enregistrer » reste inactif : partir du premier parcours de la liste
  enregistrerait un choix arbitraire d'un seul clic, donc une fausse sortie
  dans une ligue.
- **L'accueil rappelle la sortie à déclarer** (`useLastRun`) tant qu'elle
  manque : la carte vise le mercredi précédent, ou celui du jour dès 12h30
  (`hasRunStarted`), pour ne pas faire attendre la bascule de 14h. Elle
  disparaît une fois la sortie déclarée ; correction et retrait restent dans
  l'historique.
- **« Je n'ai pas couru » est enregistré par personne** (`weekly_run_skips`,
  clé `(week_key, user_number)`) : la réponse suit la personne d'un téléphone à
  l'autre. Un repère local (`runReminderDismissal.ts`) double l'écriture pour
  masquer la carte tout de suite et tenir hors ligne ; **la base fait foi** au
  chargement. C'est ce qui manquait quand la réponse vivait uniquement dans
  `localStorage`.
- **Ce n'est pas `attendances.status = 'skip'`** : « skip » dit « pas cette
  semaine » (une intention, avant le run), cette table dit « j'ai couru ? non »
  (un fait, après). Les deux peuvent coexister, et une réponse ne remplace
  jamais une présence.
- **Une sortie déclarée efface la réponse** (trigger `weekly_runs_clear_skip`),
  et une réponse tardive est ignorée si une sortie existe
  (`weekly_run_skips_ignore_if_run`) : on ne peut pas avoir couru et déclaré ne
  pas avoir couru. Déclarer depuis l'historique oublie aussi le repère local,
  pour que le rappel revienne si la sortie est retirée.
- **La réponse ne crée aucune sortie** et n'entre dans aucun total de km. La
  semaine suivante a son propre rappel, sans rien nettoyer.
- **`parcours_name`, `distance_km`, `elevation_gain_m` et
  `duration_seconds` sont des instantanés** pris à la déclaration. Renommer,
  modifier ou supprimer un parcours ne doit jamais réécrire les totaux d'une
  ligue passée. `parcours_id` est un lien facultatif (`ON DELETE SET NULL`).
- **Le temps de course est facultatif et personnel** (`duration_seconds`,
  entier de 1 à 86 400, NULL = inconnu) : c'est le temps de la personne, pas
  celui du parcours. Il vaut pour tous les parcours, y compris ceux de la
  liste. Saisie en heures/minutes/secondes, bornes refusant une faute de
  frappe (minutes et secondes ≤ 59). L'allure se calcule seulement si la
  distance **et** le temps sont connus et non nuls ; une sortie sans chrono
  n'affiche aucune allure estimée. **La vitesse (km/h) est affichée juste
  après l'allure**, dérivée de la même donnée (`formatSpeed`) : ne pas la
  recalculer séparément ni la stocker. La moyenne se fait sur les totaux des
  sorties complètes (distance et temps connus), jamais en moyennant des
  vitesses par sortie. **Pas de classement à l'allure ni à la vitesse** : ce
  sont des informations personnelles dans l'historique.
- **Une sortie « autre » saisit sa distance, son D+ et son temps** :
  `parcours_id` NULL et `parcours_name` porte le libellé libre. Tous les
  champs sont facultatifs : sans distance, km et D+ restent NULL — on ne
  compte que le connu, jamais un chiffre inventé. La distance accepte la
  virgule (« 8,4 »), deux décimales au plus ; le D+ est arrondi au mètre. Des
  bornes refusent une faute de frappe (500 km, 20 000 m, 24 h), pas une
  sortie.
- **Un GPX pré-remplit ces champs, il ne les verrouille pas** : le fichier
  remplit la distance et le D+, et le temps si ses points sont horodatés
  (temps **écoulé** du premier au dernier point, pauses comprises — un GPX ne
  dit pas le temps en mouvement). La personne peut corriger. Un fichier sans
  dates ne remplace pas un temps déjà saisi. Tant que les chiffres viennent
  du fichier, `source = 'gpx'` ; dès qu'on les modifie, la sortie redevient
  `manual`. Corriger seulement le nom d'une sortie déjà importée garde `gpx`
  (la provenance est portée par `HistoryRun.source`).
- **Le tracé d'une sortie « autre » est conservé**, simplifié (un point tous
  les 15 m, 2 000 au maximum) dans `weekly_runs.points`. Il ne remplace pas le
  tracé d'un parcours de la liste : seul « Autre » en reçoit un.
  `simplifyTrace` vit dans `services/trace.ts` et s'applique à l'import ; la
  borne est aussi un `CHECK` en base. Corriger les chiffres sans nouveau
  fichier **préserve** le tracé (`points` omis) ; passer à un parcours de la
  liste l'**efface** (`points: []`), sinon la carte montrerait un autre
  parcours que le nom affiché.
- **Le tracé n'est pas dans les listes** : `WEEKLY_RUN_SUMMARY_COLUMNS` exclut
  `points` et expose `has_trace` (colonne générée). L'historique affiche un
  bouton « Voir le tracé » et télécharge les coordonnées par
  `getWeeklyRunPoints` seulement à l'ouverture. Ne jamais remettre `points`
  dans un `select('*')` : douze semaines de tracés pèsent plusieurs Mo.
- **La carte d'une sortie se déplie dans la ligne** (`RunHistoryRow`) : la
  ligne entière est le bouton (`aria-expanded`), le tracé se charge une fois
  et reste en mémoire tant que la page est ouverte. Douze cartes ouvertes
  d'office seraient illisibles ; replié par défaut, c'est un détail.
- **Un fichier refusé ne casse rien** : remplacer un GPX valide par un fichier
  illisible garde les chiffres déjà saisis et le dit. Un GPX sans tracé laisse
  la distance à saisir — il ne bloque pas l'enregistrement, et le message dit
  quoi faire.
- **`source` dit d'où viennent les chiffres** : `manual` par défaut, `gpx` quand
  un fichier a fourni km, D+ et éventuellement le temps. `strava` existe en
  base pour plus tard et n'est encore jamais écrit.
- **Les stats sont personnelles** : sorties, série, cumul des km et du D+
  **connus** de la personne connectée, et allure moyenne sur les sorties où
  distance et temps sont tous deux connus. Une sortie « autre » compte comme
  sortie mais n'ajoute ni km ni D+ ; une sortie sans chrono n'entre pas dans
  l'allure moyenne.
- **Douze semaines** (`HISTORY_WEEKS`) : un trimestre, assez pour voir une
  série et léger à charger. Présences, votes et sorties arrivent en trois
  requêtes groupées (`IN (week_keys)`), pas une par semaine.
- **Les semaines vides sont masquées** : une semaine sans présence ni sortie
  n'apprend rien et noyait les vraies sorties sous du bruit. Exception
  volontaire : **la semaine encore ouverte reste toujours visible**, même vide,
  parce que c'est là qu'on vient déclarer. Un bouton « Afficher les N semaines
  vides » les déplie toutes, et son compteur n'inclut pas la semaine ouverte
  (déjà affichée). Une réponse « pas cette semaine » ne rend pas une semaine
  intéressante : c'est un refus, pas une sortie.
- **Une carte figée le dit** : « Semaine clôturée », discret, en haut à droite.
  Sans ça, l'absence de bouton ressemblait à un oubli de l'interface.
- **L'historique se rafraîchit au retour sur l'onglet** (`visibilitychange`,
  comme le chat et la pastille) **et par un bouton « Actualiser »** dans
  l'en-tête. Pas de polling : la page n'a pas besoin de vivre, mais elle ne
  doit pas non plus afficher des données périmées après un aller-retour.
  Le rafraîchissement d'arrière-plan ne repasse pas par l'écran de chargement.
- ⚠️ **Ordre de déploiement obligatoire** : appliquer
  `migrations/2026-11-12_tache35_historique.sql` **avant** de déployer
  l'interface. `useHistory` interroge `weekly_runs` : sans la table, la page
  entière échoue. Puis `migrations/2026-12-09_temps_sortie.sql` **avant** de
  déployer l'interface qui lit `duration_seconds`. Test d'abord, prod ensuite.

### Ligue et badges
- **Le classement mesure la régularité, pas les kilomètres.** Il compte les
  mercredis de la fenêtre où une sortie est déclarée. Une sortie « autre »
  peut ne pas avoir de distance : classer aux km sous-classerait précisément
  les personnes qui courent sans chiffres. Les km ne servent qu'aux badges.
- **Deux fenêtres au choix** : les douze derniers mercredis (trimestre
  glissant) ou l'année civile en cours (`yearWeekKeys`). Dans les deux cas,
  **jamais la semaine courante** : avant le run du mercredi elle n'a pas eu
  lieu, après 14h la cible a déjà basculé. `pastWeekKeys` fait ce calcul, la
  ligue ne réimplémente pas de calendrier. Changer de période ne relit pas la
  base : les données brutes sont chargées une fois, seul `buildLeague`
  recalcule la fenêtre.
- **Les ex æquo partagent le rang** (1, 1, 3), puis sont ordonnés par nom
  affiché. Sans ce départage, l'ordre dépendrait du hasard de la base et
  changerait d'un chargement à l'autre.
- **Seuls les profils avec une sortie dans la fenêtre sont classés.** Une
  liste de seize lignes à zéro n'apprend rien ; les autres sont comptés et
  mentionnés sous le classement.
- **Les badges cumulent tout l'historique**, pas la fenêtre : 10/25/50
  sorties, 5/10 mercredis d'affilée, 100/500 km. Un badge ne disparaît pas
  parce qu'on a manqué un mercredi depuis. La plus longue série est calculée
  sur les clés de semaine (`weeksBetween`), pas sur des dates locales.
- **Les distances inconnues ne comptent pas 0 km dans un badge** : elles sont
  simplement absentes du cumul. Un badge kilométrique ne s'obtient jamais avec
  des chiffres inventés.
- **La ligue ne lit que `weekly_runs` et l'annuaire** (`getAllWeeklyRuns`,
  `getAllProfiles`), via `readThrough`. Aucune écriture, aucune migration :
  tout est déjà dans les instantanés pris à la déclaration.
- **`/ligue` est une route à la demande**, accessible depuis le menu du
  compte, comme l'historique. Le calcul vit dans `services/league.ts`
  (fonction pure) et les tests n'ont besoin ni de Supabase ni d'horloge.

### Hors ligne (cache de lecture)
- **La coquille est précachée, les données ne l'étaient pas.** Workbox sert
  `index.html` et les bundles sans réseau ; les lectures Supabase échouaient et
  l'accueil restait vide. `readThrough` (`src/services/offlineCache.ts`) comble
  ce trou : en ligne, il interroge la base et enregistre l'instantané ; hors
  ligne, il sert le dernier instantané.
- **Seules les lectures passent par le cache** : parcours, annuaire, présences,
  votes, sorties déclarées et « je n'ai pas couru » — y compris les lectures
  groupées de l'historique (`getHistoryAttendances`, `getHistoryVotes`). Les
  messages du chat et les tracés GPX en sont exclus (volume et usage).
- **Aucune écriture n'est rejouée.** Voter, déclarer une sortie, répondre à la
  présence ou envoyer un message hors ligne échoue comme avant, et l'interface
  le dit. Un cache qui prétendrait avoir enregistré une réponse serait pire
  qu'une erreur franche. Ne pas ajouter de file d'attente sans rediscuter du
  conflit « dernière écriture gagne ».
- **Une erreur serveur n'est pas du hors ligne.** Le repli n'a lieu que si
  `navigator.onLine` est faux, y compris quand le réseau tombe pendant la
  requête. En ligne, une panne réelle remonte : on ne la masque pas derrière
  des données périmées.
- **La date affichée est celle des données**, pas celle du dernier essai. Le
  store (`offlineStore.ts`) garde la plus ancienne lecture ; le bandeau dit
  « Hors ligne · dernières données du lundi 23 novembre à 7h42 ». Une lecture
  qui échoue ne rajeunit donc rien.
- **Fraîcheur limitée par le polling** : l'instantané est réécrit par la
  lecture suivante (30 s). Après une écriture réussie, il peut décrire l'état
  d'avant pendant au plus un polling. C'est assumé : le hors ligne sert à
  consulter, pas à remplacer la base.
- **Un instantané de plus de 30 jours est ignoré** (et purgé) : mieux vaut une
  page vide qu'un classement d'il y a deux mois présenté comme actuel. La
  version du préfixe (`happyrunners:cache:v1:`) doit changer si la forme d'un
  instantané change.
- **La météo a son propre cache** (`weather_cache_<weekKey>`). Hors ligne, il
  accepte une prévision plus vieille qu'une heure ; en ligne, la règle d'une
  heure reste. Son horodatage est déjà affiché dans la carte, il n'entre donc
  pas dans le bandeau.
- **Le bandeau ne s'affiche que si le navigateur se sait déconnecté**, sur
  l'accueil et sur l'historique — les deux écrans de lecture. Il est absent de
  l'écran de connexion.

### Mise à jour de la PWA
- Un onglet ouvert **ne se met jamais à jour seul** : il enregistre le service
  worker une fois, puis exécute le JS déjà chargé. `skipWaiting` +
  `clientsClaim` font prendre la main au nouveau worker, mais seul un
  rechargement va chercher le nouveau bundle.
- `src/services/swUpdate.ts` (appelé depuis `main.tsx`, **en production
  seulement**) : `register('/sw.js')`, `update()` toutes les 30 min, au retour
  sur l'onglet (`visibilitychange`) et à la restauration (`pageshow`), puis
  rechargement différé de 2 s sur `controllerchange`.
- ⚠️ Le **premier** `controllerchange` ne recharge pas : c'est `clientsClaim`
  qui prend en charge une page vierge, pas une mise à jour. On ne fige pas
  l'état au démarrage (`Boolean(controller)`) — un onglet ouvert avant la
  première activation ne se mettrait alors jamais à jour. C'est le premier
  événement qui est ignoré, les suivants rechargent.
- `injectRegister: false` dans `vite.config.ts` : c'est nous qui enregistrons.
  Sans `injectRegister`, le plugin **n'ajoute plus** `skipWaiting`/
  `clientsClaim` tout seul → ils sont déclarés explicitement dans `workbox`,
  sinon la nouvelle version resterait en attente et aucun rechargement
  n'aurait lieu.
- Un `update()` sans nouvelle version renvoie un 304 : pas de rechargement,
  pas de clignotement. Tailwind v4 scanne aussi les `.md` : un commit de doc
  **peut** changer le CSS — mais seulement si la prose contient un mot qui
  ressemble à une classe utilitaire (`table`, `grid`, `flex`…). Un texte
  ordinaire laisse le CSS identique. Dans les deux cas, c'est rare et sans
  conséquence.
- Vérifié de bout en bout en `preview` : rebuild à chaud → `visibilitychange`
  → rechargement automatique en moins de 8 s.

### Installation de la PWA (vérifié le 15 décembre 2026)
- **L'app est installable, sans réserve.** Contrôlé avec les outils du
  navigateur, pas à l'œil : `Page.getAppManifest` et
  `Page.getInstallabilityErrors` (CDP) renvoient **zéro erreur** de manifeste
  et **zéro erreur d'installabilité**. Le seul code qui apparaît,
  `in-incognito`, vient du contexte headless de Playwright — ce n'est pas un
  défaut de l'app.
- **`id: '/'` est figé dans le manifeste** (`src/config/pwaManifest.ts`).
  Sans `id`, Chrome dérive l'identité de l'app depuis `start_url` : changer
  l'adresse de départ un jour ferait installer une **seconde icône** sur
  Android au lieu de mettre à jour l'ancienne. La valeur choisie est celle que
  Chrome calculait déjà, donc les installations existantes ne changent pas
  d'identité. `pwaManifest.test.ts` vérifie `id` et `start_url` ensemble.
- **Les icônes sont de vrais PNG entièrement opaques** (aucun pixel
  transparent), y compris `apple-touch-icon.png` (180 × 180). C'est
  volontaire : iOS rend la transparence en **noir**, des coins transparents
  donneraient des coins noirs sur l'écran d'accueil.
- **Le précache contient toute l'application** : `index.html`, les deux CSS,
  **tous les chunks de route** (`History`, `Chat`, `League`, `ParcoursList`,
  `Admin`, `MapView`), le manifeste, les icônes et `push-handler.js` — 21
  entrées. Vérifié réseau coupé : l'app s'ouvre et affiche son écran, et
  l'historique comme la ligue fonctionnent alors qu'ils n'ont jamais été
  visités. C'est ce qui rend le cache de lecture hors ligne utile.
- **Pas d'`apple-touch-startup-image`** : au lancement depuis l'icône, iOS
  montre un blanc avant le premier rendu. Le corriger demande une balise par
  résolution d'appareil ; le coût d'entretien dépasse le gain. Décision
  assumée, pas un oubli.
- **Mettre à jour ≠ réinstaller.** L'icône installée se met à jour par le
  service worker (voir « Mise à jour de la PWA »). Désinstaller une PWA efface
  ses données locales : `pinTrust` (le PIN est redemandé), l'abonnement push
  (à réactiver), `lastReadAt` (pastille de non-lus remise à zéro), les
  compteurs de rappel et le cache hors ligne. Ne jamais conseiller une
  réinstallation pour « récupérer la dernière version ».

### Filet de sécurité (erreurs de rendu)
- `src/main.tsx` enveloppe **toute** l'application dans `ErrorBoundary`,
  au-dessus des fournisseurs : une erreur dans `AuthProvider` ou `App` doit
  afficher un écran lisible, pas une page blanche. L'écran porte un `main`
  (audit axe) et deux actions : recharger, revenir à l'accueil.
- Deux cas sont distingués :
  - **chunk manquant** (`Failed to fetch dynamically imported module`,
    `Importing a module script failed`, `Loading chunk N failed`…) : la page
    recharge une fois, car le nouveau HTML pointe vers les fichiers du
    déploiement courant. C'est le cas d'un onglet resté ouvert pendant un
    déploiement (ou du cache du service worker).
  - **toute autre erreur** : écran d'erreur immédiat.
- `reloadOnceForChunkError` (`src/lib/chunkReload.ts`) n'autorise qu'un
  rechargement **par minute** (`sessionStorage`). Sans cette fenêtre, un
  fichier réellement absent ferait boucler l'onglet à l'infini. Si le stockage
  est indisponible (navigation privée restrictive), on n'essaie pas : l'écran
  d'erreur vaut mieux qu'une boucle.
- Ne pas ajouter de second rechargement automatique ailleurs (ni de
  `location.reload()` au chargement) : deux mécanismes se cumuleraient.
- ⚠️ Un `ErrorBoundary` ne rattrape que les **erreurs de rendu**. Celles des
  gestionnaires d'événements, des `setTimeout` et des promesses non attendues
  restent à traiter sur place.
- Vérifié en E2E (`e2e/error-boundary.spec.ts`) en coupant le chunk `Admin` :
  une seule reprise, puis l'écran d'erreur, zéro violation axe.

### Cycle : mercredi 14h → mercredi 14h
- `getCurrentWeekKey()` = date du mercredi cible (`"2026-10-07"`)
- Le run est le mercredi 12h30 ; **à 14h** l'app bascule sur le suivant
- Bascule automatique (pas de cron), y compris si l'app reste ouverte
- `useTargetWednesday()` fournit l'horloge partagée (tick 30 s) : à **consommer**
  dans tout hook qui a besoin de la clé de semaine, sinon le hook fige sa clé au
  montage et affiche le run d'hier
- L'horloge est un **store de module** : un seul `setInterval` pour toute
  l'application, quel que soit le nombre d'appelants. Appeler le hook dans
  chaque composant concerné est donc sans coût ; ne pas réintroduire un
  `setInterval` local ni exiger un montage unique.
- Cache météo lié à la semaine (`weather_cache_<weekKey>`) → invalidé à la bascule
- Toute réponse réseau liée à la semaine (présences, votes, météo) est ignorée
  si une requête plus récente est partie ou si la clé de semaine a changé
  pendant la requête. Une action lancée avant 14h ne réécrit pas l'interface
  de la nouvelle semaine.

### Météo — Open-Meteo
- **Aucune clé API** (contrairement à OpenWeather). Ne pas en réintroduire une.
- 16 jours de prévision, 384 heures horaires, `timezone=Europe/Paris`
- Les heures renvoyées sont **murales Europe/Paris**, sans suffixe : les parser
  avec `isoToEpoch` (deux passes pour l'heure d'été/hiver), jamais avec
  `new Date(iso)` seul. Afficher lever/coucher avec `timeZone: 'Europe/Paris'`.
- Vent **déjà en km/h** : ne pas multiplier par 3.6 (bug OpenWeather)
- `precipitation_probability` est en **pourcent** → normaliser en 0..1
- La probabilité de pluie est **toujours affichée**, même à `0 %` : « pas de
  pluie prévue » est une information. Ne pas remasquer le bloc à zéro.
- Un bandeau **« Autour de 12h30 »** affiche les heures 11h → 14h
  (`getRunWindow`), avec la même tolérance de ±90 min que la sélection du run.
  Ce sont les **heures murales réelles** (`11h`, `12h`…) : ne pas étiqueter
  « 12h30 » une donnée de 12h. Le bandeau disparaît sans prévision du run.
- Les quatre heures du bandeau sont **traitées à l'identique** : ne pas
  ré-encadrer celle du run (ni anneau, ni fond, ni titre au survol). La
  prévision du run est déjà la carte du dessus ; le cadre ne faisait que
  désigner une case sur quatre.
- Tolérance de sélection : ±90 min autour de 12h30
- `isDay` forcé à `true` pour la prévision du run (toujours à 12h30)
- Icônes via `weatherCode.ts` (mapping WMO → emoji), pas d'images externes
- Hors couverture → `getRunForecast` renvoie `null`, l'app affiche la météo du
  jour avec un badge explicite
- **Le sous-titre de la météo n'est pas un texte secondaire** : « Prévision à
  12h30 » (ou « Météo actuelle ») est à **16 px, gris 700**, sous le titre de
  section. C'est lui qui dit ce que montre la carte ; à 14 px gris 500 il se
  lisait mal dehors. Ne pas le redescendre : l'heure de fraîcheur (`text-xs`,
  gris 500) reste, elle, une métadonnée.

### Verrou admin (suppression / modification des parcours)
- Défini par `VITE_ADMIN_CODE`. **Variable absente = aucun cadenas** : ne
  jamais bloquer l'admin par surprise sur un déploiement non configuré.
- L'**import GPX reste libre** pour tous. Seules la suppression et la
  modification demandent le code.
- Déverrouillé, le crayon ouvre une modale de **renommage** (nom seul) et
  « Remplacer le GPX » remplace le tracé **sans changer le nom**. Le GPX est
  parsé avant l'écriture : un fichier invalide ne modifie rien.
- ⚠️ Le déverrouillage est un **état local à `ParcoursList`** (`useState`).
  **Ne pas le remettre dans `useAuth` ni dans `sessionStorage`** : c'était
  l'implémentation précédente, et elle laissait l'accès ouvert à tout l'onglet,
  y compris après un changement d'utilisateur. Le verrou doit mourir avec la
  page.
- `adminCode.ts` ne mémorise rien (volontaire) : il ne fait que lire et
  comparer le code.
- Le profil arrive de façon asynchrone : une première résolution d'identité
  n'est pas un changement. Reverrouiller naïvement sur `[user?.id]` efface un
  déverrouillage saisi pendant le chargement (course couverte par un test).
- Conséquence assumée : un **rechargement de page redemande le code**.

### Console d'administration (PIN)
- `/admin` sert à **réinitialiser un PIN oublié**, pas à consulter un code :
  `getProfilesWithPinStatus` lit `pin_hash` uniquement pour renvoyer
  `hasPin: boolean`. **Ne jamais faire remonter le hash** dans un composant,
  un log ou un test.
- Accès protégé par le **même code** que la gestion des parcours
  (`VITE_ADMIN_CODE`), redemandé à chaque visite et jamais stocké. La page
  refuse aussi l'accès direct si le code n'est pas configuré.
- Deux actions : **PIN provisoire** (4 chiffres saisis deux fois, affiché une
  seule fois dans la confirmation pour transmission) ou **retrait** du PIN.
  Aucune des deux ne demande l'ancien code — c'est tout l'intérêt.
- **Aucune migration** : `user_profiles.pin_hash` et sa politique `UPDATE`
  existent déjà. `resetUserPin` réutilise `updateUserProfile`, donc
  `updated_at` suit la règle habituelle.
- La personne réinitialisée garde sa session en cours. Le nouveau PIN lui est
  demandé à la prochaine ouverture **si** son appareil n'est pas déjà de
  confiance ; le retrait la laisse se connecter sans code jusqu'à ce qu'elle
  en définisse un.
- **L'écran de connexion n'a plus de bouton « J'ai oublié mon PIN »** : il
  affiche la marche à suivre (demander à un administrateur). Ne pas
  réintroduire un bouton qui déconnecte en laissant croire que le PIN est
  définitif — c'était faux depuis l'ajout de la console.

### Fusion de deux profils (doublons)
- Chaque ligne de `/admin` a un bouton **Fusionner** : le profil ouvert est
  celui qui sera **supprimé**, l'admin choisit le profil **conservé**.
- `getMergeProfilePreview(source, cible)` compte, table par table, ce qui sera
  déplacé et ce qui sera ignoré. `mergeUserProfiles(source, cible)` exécute la
  fusion. Les deux appellent des RPC créées par la migration
  `2026-12-09_fusion_profils.sql` (reprises dans `schema.sql`).
- La fusion est **atomique** : une seule transaction. En cas d'erreur, rien
  n'est modifié. Le profil source n'est supprimé qu'après vérification
  qu'aucune ligne ne pointe encore vers lui (`pg_constraint`).
- **Conflit** (même semaine, même message, mêmes préférences) : le profil
  **conservé** fait foi. Les lignes ignorées sont comptées dans le résumé.
  Les triggers métier restent actifs : un vote exige une présence `going` et
  une sortie déclarée l'emporte sur « je n'ai pas couru ».
- `messages` n'a **aucune politique UPDATE** : `merge_profiles` est donc
  `SECURITY DEFINER` avec `search_path = public`, comme `pin_message`.
- **Le profil de la session en cours ne peut pas être la source** : l'identité
  locale pointerait vers un profil supprimé. Il faut d'abord se connecter avec
  le profil à conserver.
- La confirmation exige une case à cocher explicite. Ne pas rendre l'action
  « silencieuse » : la suppression est définitive et il n'y a pas de retour
  arrière depuis l'application.
- Comme le reste de l'admin, l'accès repose sur le code du bundle et la RLS
  ouverte : ce n'est **pas** une authentification forte.

### PIN et appareil de confiance
- Un PIN saisi n'est **pas redemandé à chaque ouverture**. `pinTrust.ts`
  mémorise `{ userNumber, verifiedAt }` dans `localStorage` pendant
  **30 jours** (`PIN_TRUST_DAYS`).
- Au démarrage, `useAuth` ne demande le PIN que si le profil en a un **et**
  que l'appareil n'est pas de confiance. `trustDevice` est posé après une
  vérification réussie, une création de profil avec PIN, ou l'ajout d'un PIN
  depuis « Sécurité (PIN) ».
- La confiance est **liée au `user_number`** : un autre profil sur le même
  téléphone doit saisir son propre PIN. `logout()` appelle `forgetDevice()`.
- ⚠️ C'est un compromis explicite : au-delà de 30 jours (ou après une
  déconnexion), le PIN est redemandé. Ne pas le rendre éternel sans rediscuter
  du risque « téléphone perdu ».
- ⚠️ Ce n'est **pas une authentification forte** : le code admin est dans le
  bundle et la RLS est ouverte. Cela empêche une erreur ou une curiosité, pas
  une attaque délibérée. Ne pas le présenter autrement.

### Notifications push (tâche 31)
- **Web Push standard**, sans service tiers : le service worker généré par
  Workbox importe `public/push-handler.js` (`workbox.importScripts`). Ce
  fichier porte les écouteurs `push` et `notificationclick` ; ne pas le
  déplacer hors de `public/`, Workbox le copie à la racine de `dist/`.
- **Un clic sur une notification ferme tout le lot** : les messages s'empilent
  (un tag par message), et ouvrir l'app depuis l'une d'elles appelle
  `registration.getNotifications()` pour fermer les autres. Sinon des
  notifications déjà lues restaient dans le centre.
- **Le nettoyage ne dépend pas de `notificationclick`** : sur iPhone, WebKit
  ne livre pas toujours cet événement (bug 268797) et `getNotifications()` y a
  longtemps renvoyé une liste vide (bug 258922). `src/services/notificationCleanup.ts`
  refait donc le travail **côté page** à l'ouverture, au retour au premier plan
  (`visibilitychange`, `pageshow`, `focus`) et sur le message
  `notifications-clicked` envoyé par le worker. Ouvrir l'app vaut lecture du
  lot. Ne pas retirer cet appel de `main.tsx` en le croyant redondant : c'est
  le seul chemin fiable sur iPhone.
- **iOS expose la liste avec un retard** : une tentative immédiate au retour
  au premier plan renvoie souvent une liste vide. La page réessaie donc à
  **1 s et 3 s**, et balaie toutes les **15 s** tant qu'elle est visible (filet
  si `visibilitychange` n'arrive pas). Le worker réessaie aussi à **500 ms et
  1,5 s** pendant que `waitUntil` le garde en vie. Sans ces réessais, le test
  « app en arrière-plan » échoue alors que le démarrage à froid fonctionne.
- **Un abonnement par appareil** (`push_subscriptions`, endpoint unique) et
  **des préférences par personne** (`notification_preferences`). Une ligne de
  préférences absente vaut « tout activé ».
- `src/services/push.ts` ne fait que le navigateur (support, permission,
  abonnement). `usePushNotifications` fait le lien avec la base et expose
  `status` : `unsupported`, `unconfigured`, `needs-install`, `denied`,
  `subscribed`, `available`.
- **iPhone : iOS 16.4+ et application installée sur l'écran d'accueil.**
  Dans Safari, `PushManager` peut exister mais l'abonnement échoue : le hook
  renvoie `needs-install` avant même de demander la permission. Ne pas
  contourner ce garde-fou.
- **La demande de permission part d'un clic** (`NotificationsModal`), jamais
  au chargement : iOS l'exige.
- **Se déconnecter retire l'abonnement de l'appareil** (`UserMenu` appelle
  `disable()` avant `logout()`), sinon le téléphone continuerait à recevoir
  les notifications du profil précédent.
- **Le service worker est désactivé en développement** (`devOptions.enabled:
  false`) : tester le push avec `npm run build && npm run preview`, ou sur le
  déploiement Vercel. En dev, `subscribeToPush` demande de recharger plutôt
  que d'attendre indéfiniment `navigator.serviceWorker.ready`.
- Le webhook Supabase appelle l'Edge Function `send-push` avec l'en-tête
  `x-push-secret`. La fonction utilise la clé de service **uniquement côté
  serveur**, exclut l'auteur du message, respecte la préférence `messages`,
  et supprime les abonnements révoqués (404/410).
- **Rappel du mardi** : la même fonction répond aussi à
  `{ "type": "run_reminder" }`. Elle calcule le mercredi cible (bascule 14h,
  fuseau `Europe/Paris`), ne garde que les appareils des personnes **sans
  ligne `attendances`** pour cette semaine et respecte `run_reminder`. Une
  personne qui a répondu « pas cette semaine » a répondu : elle n'est pas
  relancée.
- ⚠️ **Un `\n` en fin de `VAPID_SUBJECT` fait répondre `403 BadJwtToken`**
  aux serveurs de push (Apple). La fonction nettoie les secrets
  (`cleanSecret`), mais garder chaque valeur sur une seule ligne.
- **Le petit icône Android est le `badge`, pas `icon`.** Android ne garde que
  le **canal alpha** du badge : une icône opaque et colorée donne un carré
  blanc dans la barre d'état. `public/notification-badge.png` est donc une
  silhouette blanche 96×96 sur fond transparent, et `push-handler.js` la
  référence explicitement. Ne pas remettre `pwa-192x192.png` en badge.

#### Déploiement des notifications (dashboard)
1. **SQL** : appliquer `migrations/2026-11-04_tache31_notifications_push.sql`
   dans le SQL Editor, d'abord sur la base de test, puis sur la prod.
2. **Vercel** : ajouter `VITE_VAPID_PUBLIC_KEY` (Settings → Environment
   Variables) puis redéployer. Sans elle, l'écran affiche « non configuré ».
3. **Secrets Supabase** (Edge Functions → Secrets) :
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (ex.
   `mailto:admin@happyrunners.fr`), `PUSH_WEBHOOK_SECRET`.
   Les valeurs générées localement sont dans `backups/vapid-keys.txt`
   (non versionné). **Ne jamais committer la clé privée ni le secret.**
4. **Edge Function** : Dashboard → Edge Functions → Deploy a new function →
   via l'éditeur, nom `send-push`, coller
   `supabase/functions/send-push/index.ts`. **Désactiver la vérification JWT**
   (le webhook ne présente pas de JWT ; l'authentification se fait par
   `x-push-secret`).
5. **Webhook** : Database → Webhooks → Create, table `messages`, événement
   `INSERT`, type HTTP, méthode `POST`, URL
   `https://<ref>.supabase.co/functions/v1/send-push`, en-têtes
   `Content-Type: application/json` et `x-push-secret: <secret>`.
6. **Rappel du mardi** : Integrations → Cron → Create job, nom
   `send-run-reminder`, planification `0 17 * * 2` (mardi 18h Paris l'hiver,
   19h l'été : pg_cron raisonne en UTC). Cible « SQL snippet », car
   `x-push-secret` doit être fourni :

   ```sql
   select net.http_post(
     url := 'https://<ref>.supabase.co/functions/v1/send-push',
     headers := jsonb_build_object(
       'Content-Type', 'application/json',
       'x-push-secret', '<secret>'
     ),
     body := '{"type":"run_reminder"}'::jsonb,
     timeout_milliseconds := 10000
   );
   ```

   Activer l'extension `pg_net` (Database → Extensions) si le job le
   réclame. Un projet gratuit **mis en pause** n'exécute pas ses jobs.
7. **Test** : Android fonctionne depuis le navigateur ; iPhone depuis l'icône
   de l'écran d'accueil uniquement. Le premier envoi peut demander quelques
   secondes (cold start de la fonction). Le rappel se teste sans attendre
   mardi : même appel que le job, avec le corps `{"type":"run_reminder"}`.

#### Résilience de l'abonnement (tâche 33)

Un abonnement Web Push peut mourir sans action de la personne : données de
site évincées, PWA déchargée par iOS, mise à jour du navigateur. La ligne en
base reste alors valide côté service de push, qui répond encore `201` — mais
aucun appareil n'affiche la notification. Deux garde-fous, à ne pas retirer :

- **`pushsubscriptionchange`** dans `public/push-handler.js` : quand le
  navigateur renouvelle l'abonnement, le worker se réabonne et met la base à
  jour (upsert du nouvel endpoint, suppression de l'ancien). Il lit la
  configuration Supabase déposée par `src/services/pushConfigStore.ts` dans
  IndexedDB : un service worker n'a ni `import.meta.env` ni `localStorage`.
- **Resynchronisation à l'ouverture** (`src/services/pushSync.ts`, appelée par
  `usePushNotifications`) : si l'abonnement du navigateur existe, ses clés et
  son propriétaire sont réécrits ; s'il a disparu, il est recréé sans clic
  **uniquement** si la permission est toujours accordée et que cet appareil
  était déjà abonné pour cette personne (`src/services/pushDevice.ts`).

**Pas de bouton de test dans l'interface.** Il a existé (tâche 33) puis a été
retiré : il faisait « pro » de vérifier soi-même, mais un bouton « Tester les
notifications » exposé à tout le monde n'a pas sa place dans un produit fini —
et son appel direct à `send-push` échouait en CORS. La vérification se fait en
conditions réelles : un message envoyé par quelqu'un d'autre, ou le rappel du
mardi. Ne pas le réintroduire.

#### Adoption : installer puis activer

- **Une seule carte sur l'accueil** (`src/components/PushAdoptionCard.tsx`), en
  deux temps : installer l'app, puis activer les notifications. Elle disparaît
  dès que l'appareil est abonné.
- **Android / Chromium** : `beforeinstallprompt` est capturé au niveau du
  module (`src/services/installPrompt.ts`), car l'événement peut arriver
  **avant** le montage de React. Un clic ouvre la boîte native. L'événement est
  à usage unique : après un refus, la carte bascule sur l'activation, qui
  fonctionne dans un simple onglet.
- **iPhone Safari** : Apple n'expose aucun déclencheur d'installation. La carte
  affiche les trois étapes (Partager → Sur l'écran d'accueil → ouvrir l'icône).
  Ne pas promettre un bouton qui n'existe pas.
- **Si l'installation n'est pas proposée** (Firefox, critères non remplis, ou
  prompt déjà consommé), la carte passe directement à l'activation : sur
  Android et ordinateur, le push fonctionne sans installer l'app.
- **Rythme** (`src/services/pushAdoption.ts`, `localStorage` par appareil) :
  « Plus tard » masque la carte **7 jours** et compte un refus ; **trois refus**
  l'arrêtent définitivement. Une installation rouvre droit à **un** rappel,
  celui de l'activation, en remettant les compteurs à zéro une seule fois.
  Un retrait explicite depuis le menu (`isPushOptedOut()`) masque aussi la
  carte : on ne relance pas quelqu'un qui a déjà dit non sur cet appareil.
- **Un seul état partagé** : `PushProvider` (monté dans `main.tsx` sous
  `AuthProvider`) fait tourner `usePushNotifications` une fois ; la carte et
  `UserMenu` lisent `usePushState()`. Ne pas rappeler le hook dans chaque
  composant : deux instances se désynchronisaient (activer depuis la carte
  laissait le menu sur « Activer »).

### Accessibilité (tâche 16)
- **Audit automatisé** : `e2e/a11y.spec.ts` passe **axe-core** sur l'accueil,
  l'historique, la ligue et les messages, après connexion, et exige zéro
  violation. `eslint-plugin-jsx-a11y` n'accepte pas encore ESLint 10 (peer
  `< 10`) ; axe vérifie le rendu réel et les contrastes calculés. Ajouter une
  page à la liste quand un nouvel écran principal arrive.
- **Avatars et puces sans-réponse en `gray-600`** : `gray-500` sur `gray-100`
  ou sur `primary/5` tombe à 4,39–4,45:1, sous le seuil AA de 4,5:1. Ne pas
  les « harmoniser » en `gray-500` : le texte est petit (10 à 14 px).
- **Le menu utilisateur annonce le nom** (`aria-label="Menu utilisateur : …"`) :
  un `aria-label` qui remplace un texte visible doit contenir ce texte
  (WCAG 2.5.3, label in name).
- **Le chat garde un `main`** autour du fil, des bandeaux et du composeur.
  L'en-tête reste un `banner` hors de ce `main` ; tout le reste doit être dans
  un landmark, sinon axe signale le composeur comme du contenu flottant.
- Toute modale : `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, et fermeture par **Échap** — sauf pendant une écriture en cours.
- Tout champ a un `<label htmlFor>` ; sinon un `aria-label` explicite.
- Les erreurs dynamiques portent `role="alert"` (jamais un simple texte rouge).
- Les en-têtes de tableau ont `scope="col"`.

### Performance perçue (audit du 15 décembre 2026)
- **Mesure** : `npx vite build --mode test`, `npx vite preview --mode test
  --port 4174`, puis `npm run perf` (`scripts/perf-audit.mjs`). Profil Slow 4G
  (1,6 Mbit/s, 150 ms de latence), processeur bridé ×4, cache vidé, viewport
  390 × 844. Le script se connecte au compte « Test E2E » de la base de test :
  ne jamais le lancer contre la prod.
- **Résultats** : accueil connecté LCP ≈ 1,8 s, **CLS 0,02**, TBT ≈ 0 ;
  première visite (déconnecté) LCP ≈ 1,6 s, TBT ≈ 0,35 s ; historique ouvert à
  froid LCP ≈ 2,2 s, CLS 0,06. Avant correction, le CLS de l'accueil connecté
  valait **0,45** : la page sautait pendant ~600 ms.
- **Cause** : chaque bloc de l'accueil s'insérait à son rythme. Le rappel de
  sortie (216 px) poussait « Qui vient ? », la météo remplaçait un cartouche
  trop court, la carte de notifications apparaissait ensuite.
- **Correctif** : `firstLoad` dans `Home` attend les présences, l'annuaire et
  la sortie à déclarer, puis peint tout le contenu **en une fois** sous
  l'en-tête. `HomeSkeleton` occupe la place entre-temps (`role="status"`,
  hauteurs proches des blocs réels).
- **Règle** : ne pas réintroduire d'insertion tardive au-dessus du contenu déjà
  affiché. Un bloc chargé après coup doit être sous le contenu stable, ou
  annoncé par un squelette de même hauteur. C'est ce déplacement d'éléments
  visibles que mesure le CLS.
- Un bundle plus léger ne garantit pas une page plus stable : comparer
  LCP **et** CLS **et** TBT avant de conclure.

### Interface — tenue (tâche 20)
- **La date du run n'est écrite qu'une fois** : dans la carte « Tu viens ? »
  (`Mercredi 28 octobre · 12h30 · dans 3 jours`). Ne pas la répéter dans les
  titres de section, les cartes ou le tableau.
- **Refuser une sortie n'est pas une action destructive** : « Pas cette
  semaine » est gris, jamais rouge. Le rouge est réservé aux suppressions et
  aux erreurs. Une fois choisi, il est **rempli en gris foncé** (`neutral`) :
  le gris clair se confondait avec le contour violet resté sur « Je viens »,
  on ne voyait pas que la réponse était enregistrée.
- **Un seul titre par bloc** : la carte météo n'a pas de titre (celui de la
  section suffit) ; le tableau de présence n'a **ni titre ni récapitulatif**
  au-dessus ou en dessous — ses trois en-têtes de groupe portent le compte
  (« Présents · 1 »). Ne jamais réintroduire une ligne « 1 présent · 10 en
  attente » : c'était le même chiffre, écrit deux fois.
- **L'accueil va à l'essentiel dans cet ordre** : le bandeau **Nouveautés**
  (une fois par déploiement), « Tu viens ? », le rappel de la sortie passée,
  **« Qui vient ? »**, la carte d'installation/notifications, la météo, puis les
  parcours. Le groupe passe avant la météo : c'est l'information qu'on vient
  chercher en ouvrant l'app. Ne pas redescendre le tableau en bas de page.
- **Les parcours restent visibles avant la réponse** (sauf « Pas cette
  semaine »). Les voir motive : on découvre les tracés et les votes avant de
  s'engager. Tant que la présence n'est pas confirmée, `voteLocked` garde les
  noms et les compteurs mais retire le bouton de vote — on n'affiche pas une
  action qui rejette un clic. Le sous-titre dit « Dis que tu viens pour
  voter ». Ne pas remasquer la section : c'était une régression.
- **Un parcours tient sur une ligne** (`ParcoursVoteRow`) : nom, distance, D+ et
  votes, plus le bouton de tracé. La ligne entière se sélectionne ; le tracé est
  un bouton séparé (un bouton ne peut pas en contenir un autre) et se charge à
  l'ouverture. Cinq cartes pleine largeur prenaient ~730 px, la liste en prend
  ~355. Ne pas revenir à une carte par parcours.
- **La météo est repliée par défaut sur l'accueil** (`collapsible`) :
  température, condition, ressenti et pluie restent visibles ; les heures, le
  vent, les rafales et l'humidité se déplient derrière « Détails météo ». Le
  bouton a un libellé explicite (`aria-expanded`, `aria-controls`), jamais une
  simple icône muette.
- **Les nouveautés vivent dans l'app** (`config/whatsNew.ts`) : une entrée dit
  ce que la personne peut faire, pas l'implémentation. `WHATS_NEW_VERSION` est
  la date du déploiement ; la changer fait réapparaître le bandeau **une fois
  par appareil** (`localStorage`), sans migration. Ouvrir le bandeau le marque
  comme lu. Ne pas le transformer en modale au chargement : il doit rester
  discret.
- **L'écran de connexion n'a qu'un titre** : celui de l'en-tête. La carte ne
  répète pas « HappyRunners » avec une icône. Prénom et Nom s'empilent sur
  mobile (`grid-cols-1 sm:grid-cols-2`) : côte à côte, les deux champs
  devenaient trop étroits.

### Navigation principale (barre basse)
- **Quatre destinations** : Accueil, Historique, Ligue, Messages. La barre est
  fixée en bas (`BottomNav`), visible **seulement pour une personne connectée**
  et sur ces quatre pages. Les pages d'outils (`/parcours`, `/admin`) gardent
  leur bouton retour et n'affichent pas la barre.
- **Elle remplace l'icône Messages de l'en-tête** : une seule entrée, un seul
  comptage (`useUnreadMessages`). Ne pas réintroduire un bouton Messages dans
  l'en-tête, il ferait doublon et lancerait un second polling.
- **Le menu du compte ne répète plus Historique ni Ligue** : la barre est le
  chemin visible. Le menu garde le nom, la sécurité, les notifications,
  l'administration et la déconnexion.
- **L'état actif passe par `NavLink`** (`aria-current="page"`), pas par une
  comparaison maison. Cibles ≥ 56 px de haut, libellés à 12 px minimum.
- **`safe-area` iPhone** : la barre porte
  `pb-[env(safe-area-inset-bottom)]` pour que les libellés restent au-dessus de
  l'indicateur d'accueil.
- **Chaque page doit laisser la place à la barre** : `pb-24` sur `main` pour
  Accueil, Historique et Ligue. Le chat est un `h-dvh` à défilement interne :
  il porte `pb-[calc(3.5rem+env(safe-area-inset-bottom))]` sur sa racine, sinon
  le composeur passe dessous. Ne pas retirer ces marges en « nettoyant » les
  classes.
- **Le tableau « Qui vient ? » montre tout le groupe** — présents, absents et
  sans-réponse. Il ne liste jamais seulement ceux qui ont répondu : une
  personne silencieuse doit rester visible, sinon personne ne peut la relancer.
  La fusion vit dans `presenceRows.ts`, pas dans `Home`.
- **Les profils dormants sortent du tableau** : plus de 4 semaines sans
  ouverture (`ACTIVE_WINDOW_DAYS`), et la personne disparaît des trois groupes.
  La trace est `user_profiles.last_seen_at`, écrite au plus **une fois par jour
  et par appareil** à l'ouverture (`lastSeen.ts` → `touchLastSeen`), avec ou
  sans PIN : un appareil de confiance ne redemande pas le PIN pendant 30 jours,
  donc compter les saisies de PIN masquerait des gens actifs. La personne
  connectée reste toujours visible (horodatage en retard possible), et un
  profil sans horodatage — instantané hors ligne d'avant la migration — n'est
  pas masqué. Une réponse sans profil connu reste affichée.
  ⚠️ Au déploiement, `migrations/2026-12-01_derniere_visite.sql` reconstitue la
  dernière trace (messages, présences, votes, sorties, réponses) ; un compte
  sans aucune trace retombe sur sa date de création.
- **Trois sections, deux présentations** : « Présents » en lignes (avatar
  coloré, nom, pastille du parcours) parce qu'ils ont quelque chose à montrer ;
  « Absents » et « N'ont pas répondu » en puces compactes (avatar gris, nom),
  parce que dix noms identiques ne méritent pas dix lignes. Une section vide
  disparaît. La personne connectée remonte en tête de son groupe.
- **Ordre des sections : présents → absents → sans-réponse.** Les deux réponses
  franches d'abord, le silence ensuite : c'est un état, pas une réponse, et il
  n'a pas à s'intercaler entre les deux. Ne pas remonter les sans-réponse
  au-dessus des absents.
- **Échelle d'espacement : 4 / 8 / 16 px.** Dans une section, 8 px entre
  l'en-tête et le contenu, 16 px entre deux sections. Les en-têtes (pastille de
  couleur) et les avatars des deux listes commencent au **même retrait de
  8 px** : c'est ce qui fait tenir le bloc. Ne pas revenir à `gap-1.5` ni à un
  en-tête collé au bord de la carte.
- **« Sans réponse » est un état neutre, pas une alerte** : gris
  (`text-gray-500`, avatars gris), jamais ambre ni rouge. Dix lignes orange
  volaient la vedette au seul présent. Le vert reste réservé à « vient », le
  rouge aux absents et aux actions destructives.
- **Une seule entrée vers la gestion des parcours** : l'icône de l'en-tête.
  Pas de bouton pleine largeur en bas de page.
- **Cibles tactiles ≥ 44 px** (`min-h-11` dans `Button`) et **aucun texte
  inférieur à 12 px** — seule exception : l'heure des bulles du chat, à 10 px.
- **L'accent `#0077a8`** est le seul bleu portant du texte blanc (contraste
  AA ≈ 5:1). Ne pas revenir à `#009ddc` pour un bouton.

## Environment Variables
| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | Oui | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Oui | Supabase anon key (**régénérable** — copier depuis le dashboard si "Invalid API key") |
| `VITE_VAPID_PUBLIC_KEY` | Pour le push | Clé publique VAPID ; sans elle, l'écran Notifications affiche « non configuré » |
| `VITE_KLIPY_API_KEY` | Pour les GIF | Clé d'app KLIPY (gratuite) ; sans elle, le bouton GIF du chat reste masqué |
| ~~`VITE_OPENWEATHER_API_KEY`~~ | **Supprimé** | Open-Meteo n'a pas besoin de clé |

Secrets **serveur** (Supabase Edge Functions, jamais dans Vercel ni dans le
dépôt) : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`,
`PUSH_WEBHOOK_SECRET`.

**Base de test** : `.env.test` (non versionné) pointe vers un second projet
Supabase isolé. `npm run dev:test` et `backup.py --env .env.test` l'utilisent.
La prod est réservée aux utilisateurs ; la seule lecture autorisée dessus est
`python3 backup.py save`.

## Database Schema

**Source de vérité : `schema.sql`.** Ce fichier est rejouable tel quel sur une
base vide. Ne jamais décrire le schéma dans la prose ci-dessous : c'est ainsi
que ce document avait fini par annoncer un `participations(local_user_id)`
qui n'existait plus depuis la migration `user_number`.

### Les 10 tables qui comptent
| Table | Clé | Particularité |
|---|---|---|
| `user_profiles` | `user_number` (SEQUENCE) | identifiant **stable**, indépendant du nom |
| `parcours` | `id` uuid | `points` jsonb = tracé GPX |
| `attendances` | `UNIQUE(week_key, user_number)` | `going` \| `skip` |
| `participations` | `UNIQUE(user_number, week_key)` | **un seul parcours par personne et par semaine** |
| `messages` | `id` uuid | fil de discussion, fenêtre glissante de 30 jours |
| `message_reactions` | `(message_id, user_number)` | **une seule réaction par personne** : la clé primaire le garantit |
| `push_subscriptions` | `id` uuid, `endpoint` unique | un abonnement par appareil, supprimé avec le profil |
| `notification_preferences` | `user_number` | un booléen par catégorie ; ligne absente = tout activé |
| `weekly_runs` | `(week_key, user_number)` | sortie **réellement courue** par une personne ; nom, km et D+ figés, tracé simplifié facultatif (`points`) |
| `weekly_run_skips` | `(week_key, user_number)` | « je n'ai pas couru » : une réponse par **personne**, pas par appareil |

### Points non négociables
- `participations.parcours_id` est en **`ON DELETE CASCADE`** : supprimer un
  parcours emporte ses votes. C'est ce que la confirmation annonce.
- `onConflict` des votes = **`user_number,week_key`**, jamais `parcours_id`.
- **Un vote exige une présence `going`**. Les triggers
  `participations_require_going` et `attendances_remove_vote*` le garantissent
  en base ; le client ne suffit pas (vote orphelin `#16`).
- **Une sortie n'exige pas de présence préalable** : déclarer remet la
  présence à `going` (`declareWeeklyRun`), pour que le tableau de la semaine
  ne contredise pas l'historique. `weekly_runs.parcours_id` est en
  **`ON DELETE SET NULL`** et `parcours_name` garde le nom : supprimer un
  parcours ne doit jamais effacer une ligne d'historique.
- **`weekly_run_skips` est une réponse, pas une sortie** : elle ne crée aucune
  ligne dans `weekly_runs` et n'entre dans aucun total de km. Elle suit la
  personne d'un appareil à l'autre, et déclarer une sortie la supprime.
- **`updated_at` est tenu par la base** : les triggers `trg_parcours_touch`,
  `trg_attendances_touch` et `trg_participations_touch` appellent
  `touch_updated_at()` à chaque `UPDATE`. Ne pas compter sur le client pour
  l'écrire ; `updateParcours` le fait encore par sécurité, sans effet de bord.
- **Un nom = un compte** : index unique `user_profiles_name_key` sur
  `lower(first_name), lower(last_name)`. Une écriture en doublon renvoie
  Postgres `23505`, que `UserMenu` traduit en « Ce nom est déjà utilisé ».
- **Le PIN est optionnel et la casse d'un nom est un choix personnel.** Ne jamais
  forcer un PIN, ni normaliser un nom écrit en majuscules : aucune des deux
  choses n'a d'effet fonctionnel (connexion en `ilike`, tri
  `localeCompare(…, 'fr')`, index sur `lower(...)`).
- La séquence `user_number` est irremplaçable. La perdre casse la création.
- `profiles` et `responses` sont des tables **mortes** (ancien identifiant
  dérivé du nom). `schema.sql` les supprime ; ne pas les recréer.

### Migrations
`schema.sql` décrit l'**état cible** d'une base vide. `migrations/` contient les
scripts datés qui font évoluer une base **existante** :

```bash
# 1. base de test d'abord, 2. prod après validation explicite
# (SQL Editor du dashboard Supabase, ou psql avec la chaîne de connexion)
```

Règles : un fichier par tâche, **rejouable** (`IF NOT EXISTS`, `OR REPLACE`,
`DROP ... IF EXISTS`), **jamais de perte de données** (pas de `DELETE` /
`TRUNCATE` / `DROP TABLE`), et il doit reprendre exactement ce que `schema.sql`
décrit. `src/services/schema.test.ts` vérifie que les deux ne divergent pas.

### Sauvegarde
```bash
python3 backup.py save                  # exporte la prod (hors dépôt)
python3 backup.py list                  # backups disponibles
python3 backup.py verify <fichier>      # compare un fichier à la base, sans écrire
python3 backup.py restore <fichier>     # ⚠️ remplace le contenu des tables
python3 backup.py restore <fichier> --dry-run
python3 backup.py save --env .env.test  # cible la base de test
```

`save` pagine par 1 000 lignes et couvre les **dix tables**, chat, push et
historique compris. Un dump de format 2 (sans `weekly_runs`), 3 (sans
`weekly_run_skips`) ou 4 (sans les tables de la montre) reste restaurable : la
table manquante est simplement vide. Un dump de format 5 contenait
`device_links` et `import_proposals` : elles sont **ignorées** à la
restauration, le schéma ne les connaît plus. `restore` valide le
fichier, sauvegarde l'état courant, supprime dans l'ordre inverse puis
**compare le contenu relu au fichier**, pas seulement les comptes. Les
colonnes calculées (`weekly_runs.has_trace`) sont retirées avant l'INSERT et
recalculées par la base. Un écart affiche la sauvegarde préalable et la
commande de retour arrière. Il refuse aussi un dump contenant un vote sans
présence `going` (ancien vote orphelin), avant toute suppression. Si
`SUPABASE_ACCESS_TOKEN` est défini, le `setval` de `user_number_seq` est
appliqué via l'API Management ; sinon le script sort en **code 2** et affiche
la commande SQL. Tests hors ligne : `python3 -m unittest test_backup.py -v`.

**Sauvegarde planifiée** : `.github/workflows/backup.yml` lance `save` chaque
jour à 3 h UTC et conserve un artefact chiffré 30 jours. Secrets requis :
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `BACKUP_PASSPHRASE` (Settings → Secrets
and variables → Actions). Le chiffrement passe par
`openssl enc -aes-256-cbc -pbkdf2` ; la procédure de restauration est dans
`README.md`. Ne jamais committer la phrase de passe. GitHub désactive les
workflows planifiés après 60 jours sans activité sur le dépôt : vérifier de
temps en temps que le job tourne encore.

## Testing
```bash
npm test
```
Toute la suite doit passer. **Ne jamais figer un nombre de tests dans ce
document** : le chiffre devient faux au prochain test ajouté. Cette section a
déjà annoncé « 30 tests doivent passer » pendant des mois.

Fichiers à connaître (liste **non exhaustive** — `ls src/**/*.test.*` pour le reste) :

| Fichier | Couvre |
|---------|--------|
| `src/services/weekKey.test.ts` | bascule 14h, passage d'année, bissextile |
| `src/services/weatherApi.test.ts` | parsing Open-Meteo, couverture 16 j |
| `src/services/weatherCode.test.ts` | mapping des 28 codes WMO, jour/nuit |
| `src/services/pin.test.ts` | `hashPin` |
| `src/services/pinTrust.test.ts` | appareil de confiance : 30 jours, autre profil, repère illisible, oubli |
| `src/services/push.test.ts` | support, iOS/standalone, permission, abonnement/désabonnement, réabonnement sans clic |
| `src/services/pushDevice.test.ts` | marqueurs locaux : retrait explicite, profil abonné |
| `src/services/pushConfigStore.test.ts` | configuration partagée avec le service worker, sans IndexedDB |
| `src/services/pushSync.test.ts` | resynchronisation à l'ouverture, recréation d'un abonnement disparu |
| `src/services/notificationCleanup.test.ts` | fermeture du lot côté page : ouverture, retour au premier plan, réessais, balayage périodique, message du worker |
| `src/services/pushHandler.test.ts` | clic sur une notification : fermeture du lot avec réessais et message à la page |
| `src/hooks/usePushNotifications.test.tsx` | états de l'écran, activation, préférences, resynchronisation |
| `src/services/pushAdoption.test.ts` | rythme de la carte : semaine, trois refus, réouverture après installation, stockage illisible |
| `src/services/installPrompt.test.ts` | `beforeinstallprompt`, acceptation/refus, `appinstalled`, événement à usage unique |
| `src/components/PushAdoptionCard.test.tsx` | carte : étapes iPhone, installation Android, activation, blocage, masquage |
| `src/components/NotificationsModal.test.tsx` | catégories, états iPhone/navigateur, fermeture |
| `src/hooks/useAuth.integration.test.tsx` | flux auth complet + partage d'état |
| `src/hooks/useParcoursVotes.test.tsx` | votes hebdo, tri, pendingCount, optimisme |
| `src/hooks/useParcoursVotes.attendance.test.tsx` | un vote sans présence ne compte pas |
| `src/hooks/useAttendance.test.tsx` | réponse optimiste, échec, course avec un chargement déjà parti |
| `src/services/adminCode.test.ts` | verrou admin, ne mémorise rien |
| `src/pages/ParcoursList.admin.test.tsx` | portée du déverrouillage (page + personne) |
| `src/services/schema.test.ts` | `schema.sql` rejouable et à jour |
| `src/services/storage.test.ts` | cache utilisateur local |
| `src/services/offlineCache.test.ts` | repli hors ligne : cache servi sans réseau, erreur serveur non masquée, instantané corrompu ou périmé, quota plein |
| `src/services/offlineStore.test.ts` | date la plus ancienne, événements `online`/`offline`, désabonnement |
| `src/components/OfflineBanner.test.tsx` | bandeau : en ligne, hors ligne daté, sans instantané |
| `src/pages/Home.offline.test.tsx` | bandeau branché sur l'accueil, absent pour un visiteur |
| `src/pages/History.offline.test.tsx` | bandeau branché sur l'historique |
| `src/services/supabaseService.offline.test.ts` | les lectures servent le cache hors ligne sans appel réseau |
| `src/services/gpxParser.test.ts` | XML/JSON GPX, distance, dénivelé, simplification, bounds |
| `src/services/messages.test.ts` | fenêtre 30 j, validation, regroupement par jour, non-lus |
| `src/services/gifs.test.ts` | URLs KLIPY acceptées, lecteur de réponse, recherche/tendances, erreur HTTP, absence de clé |
| `src/components/GifPicker.test.tsx` | tendances, recherche temporisée, vide, erreur + réessai, choix, fermeture |
| `src/components/ChatComposer.test.tsx` | envoi, longueur, lecture seule, réponse citée, GIF sans perdre le brouillon |
| `src/components/ChatMessageBubble.test.tsx` | bulle, états d'envoi, réactions, réponses, GIF rendu en image |
| `src/services/reactions.test.ts` | catalogue : clés uniques au format de la base, catalogue ↔ emoji/libellés, recherche sans accents, ordre |
| `src/services/reactionSummary.test.ts` | résumé des pastilles : nombre, égalités, clé inconnue, « la mienne », auteurs triés |
| `src/services/lastSeen.test.ts` | trace de passage : une écriture par jour et par personne, stockage illisible ou plein |
| `src/services/presenceRows.test.ts` | tableau de l'accueil : tout le groupe, profils dormants masqués, personne connectée gardée, réponse orpheline |
| `src/components/ReactionPicker.test.tsx` | sélecteur : recherche, catégories, choix, Échap, focus rendu, saisie conservée pendant un rafraîchissement |
| `src/hooks/useMessages.test.tsx` | polling, envoi optimiste, échec, purge, épingle optimiste, course polling/envoi |
| `src/hooks/useUnreadMessages.test.tsx` | pastille : première visite, 30 s, retour d'onglet |
| `src/pages/Chat.test.tsx` | lecture ouverte, fil, marquage lu, prénoms en double, bandeau d’épingle |
| `src/services/history.test.ts` | semaines passées, une sortie par personne, stats km/D+ |
| `src/hooks/useHistory.test.tsx` | verrouillage : seule la semaine la plus récente est déclarable ou retirable |
| `src/hooks/useLastRun.test.tsx` | semaine déclarable sur l'accueil, sortie existante, déclaration, « je n'ai pas couru » |
| `src/services/runReminderDismissal.test.ts` | réponse locale par profil et par semaine, effacement, repère illisible |
| `src/pages/Home.lastRun.test.tsx` | rappel de la sortie à déclarer, modale sans présélection |
| `src/components/DeclareRunModal.test.tsx` | sortie « autre » : distance et D+ à la main, pré-remplissage GPX, fichier refusé, source `gpx`/`manual` |
| `src/pages/History.test.tsx` | mercredis, déclaration « autre », correction, retrait, semaine figée, Échap |
| `src/components/RequireUser.test.tsx` | visiteur redirigé, connecté autorisé, attente du chargement |
| `src/pages/Home.messages.test.tsx` | Messages absent sans identité, présent une fois connecté |
| `src/config/vercelConfig.test.ts` | repli SPA de Vercel : toute route inconnue → `index.html` |
| `src/config/pwaManifest.test.ts` | manifeste installable : nom, langue, couleurs, `id`, icônes PNG aux bonnes dimensions |
| `src/pages/Admin.test.tsx` | code admin, recherche, réinitialisation et retrait du PIN |
| `e2e/a11y.spec.ts` | axe-core : accueil, historique, ligue, messages sans violation |
| `src/components/AdminPinResetModal.test.tsx` | validation du PIN, confirmation, retrait, panne |
| `src/test/setup.ts` | mock Supabase global + cleanup |
| `scripts/perf-audit.mjs` | LCP/CLS/TBT en Slow 4G sur le premier écran, l'accueil connecté et l'historique |

Ajouter un test pour toute nouvelle logique d'auth ou d'identification.

### Bout en bout (Playwright)

```bash
npm run test:e2e       # 3 parcours + 4 audits a11y + reprise sur chunk manquant
npm run test:e2e:ui    # mode interface
```

`playwright.config.ts` démarre lui-même `npm run dev:test` sur le port 5175 :
les scénarios tournent **uniquement sur la base de test** (`.env.test`).

- Trois parcours : connexion → présence/vote, envoi d'un message avec réponse
  citée, réaction puis « qui a réagi ».
- Un audit **axe-core** (`e2e/a11y.spec.ts`) scanne l'accueil, l'historique, la
  ligue et les messages : zéro violation attendue.
- Un scénario (`e2e/error-boundary.spec.ts`) coupe le chunk `Admin` : l'app
  recharge une fois, affiche l'écran d'erreur, et ne boucle pas. L'écran est
  aussi audité par axe.
- Compte dédié **Test E2E** (prénom/nom), créé au premier passage via
  « Passer sans PIN ». Ses messages sont supprimés en fin de scénario ; sa
  présence est remise à « Pas cette semaine ».
- **Un seul worker** : les scénarios partagent la base de test.
- macOS 13 : le Chromium fourni par Playwright ne s'installe pas. On utilise
  `channel: 'chrome'` (Chrome du système). Sur une autre machine, retirer
  cette ligne et lancer `npx playwright install chromium`.
- `vite.config.ts` ignore `test-results/` et `playwright-report/` : sans ça,
  Vite recharge la page quand Playwright écrit une trace, ce qui annule les
  requêtes en cours (le message restait en « Envoi… »).
- La CI ne les lance pas encore : ils écrivent dans la base de test et
  demandent un navigateur.

## Deployment
- GitHub : `Niduall/happyrunners` (branche `main`)
- Vercel auto-deploy au push sur `main` → **nécessite validation utilisateur avant push**
- CI GitHub Actions (`.github/workflows/ci.yml`) : `npm ci` + lint + tests + build
  sur chaque push `main` et PR. Vercel ne lance que `npm run build` : ne pas
  pousser sur un run rouge.
- Env vars : Vercel Dashboard → Settings → Environment Variables

## Common Pitfalls to Avoid
1. **⛔ Ne jamais `git push` sans accord explicite de l'utilisateur**
2. **Ne pas dupliquer la logique de vote** — un seul `useParcoursVotes`, et un seul décompte (`voteTallies.ts`)
2b. **Toujours passer par `castWeekVote()`** — un vote sans `week_key` est invisible dans le tableau
3. **`pendingUser` requis** pour `verifyUserPin` — sans lui retourne `false`
4. **Ne pas écraser un `pin_hash` existant** lors d'une "création" de compte
4b. **Ne jamais recréer `useAuth` sans Context** — l'état doit être partagé, pas dupliqué
5. **Tester en navigation privée** (Ctrl+Shift+N) — le cache Vercel masque les changements
6. **`onConflict` des votes** doit être `user_number,week_key` — un seul parcours par personne et par semaine
7. **Realtime instable** sur plan gratuit → polling 30s
7b. **Consommer `useTargetWednesday()`** plutôt que `getCurrentWeekKey()` figé au montage
7c. **Météo : vent déjà en km/h** — ne pas reconvertir (Open-Meteo ≠ OpenWeather)
7d. **`useTargetWednesday()` obligatoire** dans tout hook qui lit la semaine
7e. **Double garde sur les réponses asynchrones** — identifiant de requête + clé
    de semaine pour tout hook lié à la semaine ; une réponse obsolète n'écrit ni
    état ni cache. La météo est vidée au changement de `cacheKey` pour laisser
    voir l'erreur du nouveau fetch.
7f. **Heures météo en Europe/Paris** — `isoToEpoch` interprète les dates
    Open-Meteo dans ce fuseau, pas dans celui du navigateur ; lever/coucher
    affichés avec `timeZone: WEATHER_TIMEZONE`.
7g. **Importer `LazyMapView`, jamais `MapView` en direct** — un import statique
    ramène Leaflet (~43 kB gzip) dans le bundle principal et au démarrage.
7h. **Un changement de présence ne relance pas un chargement complet** —
    `useParcoursVotes` recalcule depuis `votesRef`, puis rafraîchit les votes
    seuls en silence. Un refetch complet = écran vidé, `loading`, et deux
    requêtes pour rien.
7i. **`injectRegister: false` exige `workbox.skipWaiting` + `clientsClaim`
    explicites** — le plugin ne les ajoute plus tout seul. Sans eux, la
    nouvelle version reste en attente, aucun `controllerchange` n'arrive et
    les onglets ouverts ne se mettent jamais à jour.
7j. **Le chat n'utilise pas Realtime** — polling 5 s visible / 30 s caché.
    Et une réponse de polling partie avant un envoi doit être **ignorée** :
    elle ne contient pas le message optimiste et le ferait disparaître.
7k. **Vercel a besoin d'un repli SPA** (`vercel.json`) — sans lui, ouvrir
    `/messages` ou `/parcours` directement renvoie 404, même si la navigation
    interne fonctionne. Les fichiers statiques sont servis avant la
    réécriture : ne pas restreindre la règle aux seuls assets sans raison.
7l. **Le hash du PIN ne sort jamais du service** — `getProfilesWithPinStatus`
    le convertit en `hasPin`. Ne pas renvoyer `pin_hash` à l'écran admin :
    il n'en a aucun besoin, et un hash affiché finit dans une capture d'écran.
7m. **Le push ne se teste pas en `npm run dev`** — le service worker y est
    désactivé. Utiliser `npm run build && npm run preview` ou Vercel, et
    installer l'app sur l'écran d'accueil pour iPhone (iOS 16.4+). Le webhook
    doit envoyer `x-push-secret`, et la fonction doit être déployée avec la
    vérification JWT désactivée.
7n. **La clé privée VAPID et `PUSH_WEBHOOK_SECRET` ne sortent jamais du
    serveur** — elles vivent dans les secrets Supabase, pas dans `.env`, pas
    dans Vercel, pas dans un commit.
7o. **Un secret VAPID qui finit par `\n` casse tout en silence** — Apple
    répond `403 BadJwtToken`. La fonction nettoie les valeurs, mais un
    copier-coller multi-lignes dans le dashboard reste le piège n° 1 : les
    quatre valeurs tiennent chacune sur une seule ligne.
7p. **Le rappel du mardi ne relance que les sans-réponse** — filtrer sur
    `attendances` pour la semaine cible, pas sur les votes. `pg_cron` est en
    UTC : `0 17 * * 2` = 18h Paris en hiver, 19h en été.
7q. **Le `badge` Android doit être monochrome et transparent** — Android
    n'utilise que son canal alpha. Un PNG opaque (l'icône de l'app) produit
    le carré blanc dans la barre d'état. Utiliser
    `public/notification-badge.png`, jamais `pwa-192x192.png`.
7r. **Les réactions se migrent avant de se déployer** — `getRecentMessages`
    sélectionne `message_reactions(...)`. Si la table n'existe pas encore en
    prod, le chat entier tombe. Appliquer
    `migrations/2026-11-06_tache32_reactions_chat.sql` d'abord sur la base de
    test, puis sur la prod, et seulement ensuite pousser l'interface.
7s. **Un abonnement push peut mourir en silence** — le service de push répond
    encore `201` alors que l'appareil n'affiche plus rien. Ne pas conclure
    « le serveur envoie » sans vérifier l'appareil. Les garde-fous sont
    `pushsubscriptionchange` et la resynchronisation à l'ouverture
    (`pushSync.ts`). Pas de bouton de test dans l'interface : la vérification
    se fait avec un vrai message ou le rappel du mardi.
7t. **La réponse citée se migre avant l'interface** — `getRecentMessages` et
    `sendMessage` lisent les colonnes `reply_to_*`. Appliquer
    `migrations/2026-11-10_tache34_reponse_chat.sql` d'abord sur la base de
    test, puis en prod. La sauvegarde doit aussi restaurer les messages dans
    l'ordre de `created_at` (pas `id`) : une réponse cite toujours un message
    plus ancien, sinon la clé étrangère échoue.
7u. **Playwright écrit dans le projet** — traces, captures et rapports vont
    dans `test-results/` et `playwright-report/`. Sans les exclure du watcher
    Vite (`server.watch.ignored`), le serveur recharge la page en pleine
    action et annule les requêtes en cours. Symptôme : un message reste en
    « Envoi… » alors que la ligne existe en base.
7v. **Une écriture optimiste doit invalider les chargements partis avant**
    (`mutationRef` dans `useAttendance` et `useMessages`). Sinon la réponse
    d'un chargement antérieur réapplique l'ancien état : « Je viens » semble
    ne pas être pris en compte jusqu'au polling suivant.
7w. **L'historique se migre avant l'interface** — `useHistory` interroge
    `weekly_runs`. Appliquer
    `migrations/2026-11-12_tache35_historique.sql` d'abord sur la base de
    test, puis en prod, et seulement ensuite pousser l'interface. Un dump
    antérieur (format 2) n'a pas cette table : `validate_dump` l'accepte et
    restaure un historique vide.
7x. **« Je n'ai pas couru » se migre avant l'interface** — `getWeeklyRunSkip`
    interroge `weekly_run_skips`. Appliquer
    `migrations/2026-11-16_tache36_je_nai_pas_couru.sql` d'abord sur la base de
    test, puis en prod, et seulement ensuite pousser. Sans la table, le
    chargement du rappel échoue et la carte de l'accueil ne s'affiche plus.
7z. **Le tracé des sorties se migre avant l'interface** — les listes
    sélectionnent `weekly_runs.has_trace` ; sans la colonne, l'historique et la
    ligue échouent. Appliquer
    `migrations/2026-12-07_traces_sorties.sql` d'abord sur la base de test,
    puis en prod, et seulement ensuite pousser.
7y. **Le hors ligne ne rejoue aucune écriture** — `readThrough` ne sert que
    des lectures ; répondre, voter, déclarer ou envoyer un message hors ligne
    échoue et l'interface le dit. Ne pas transformer le cache en file d'attente
    sans traiter le conflit « dernière écriture gagne ».
7z. **Sur iPhone, le nettoyage des notifications est fait par la page** —
    `notificationclick` n'est pas toujours livré (WebKit 268797) et
    `getNotifications()` du worker peut être vide (258922). `main.tsx` appelle
    `startNotificationCleanup()` en production ; sans lui, les notifications
    déjà lues restent dans le centre. Ne pas le supprimer en croyant que le
    service worker suffit.
7aa. **La carte d'adoption et le menu partagent un seul état push** —
    `PushProvider` est monté une fois dans `main.tsx` ; les composants lisent
    `usePushState()`. Rappeler `usePushNotifications` dans la carte créait une
    seconde instance : activer depuis la carte laissait le menu afficher
    « Activer », et la resynchronisation de l'appareil partait deux fois.
7ab. **L’épingle ne s’écrit pas avec un `update` client** — `messages` n’a
    volontairement aucune politique UPDATE : un message ne s’édite pas. La
    fonction `pin_message` (`SECURITY DEFINER`) ne touche que `pinned_at`, et
    l’index partiel `messages_one_pinned` garantit une seule épingle. Appliquer
    `migrations/2026-11-30_message_epingle.sql` avant de déployer l’interface :
    `getRecentMessages` sélectionne `pinned_at`.
7ac. **La palette élargie se migre avant l’interface** — le nouveau `CHECK`
    accepte un format de clé au lieu de cinq valeurs. Tant qu’il n’est pas
    appliqué, toute réaction hors des cinq historiques est refusée
    (`23514`), donc la nouvelle palette semble « ne rien enregistrer ».
    Appliquer `migrations/2026-12-01_reactions_elargies.sql` d’abord sur la
    base de test, vérifier, puis en prod, et seulement ensuite pousser. Les
    données existantes respectent déjà le nouveau format : aucune perte.
7ad. **La dernière visite se migre avant l’interface** — `getAllProfiles`
    sélectionne `last_seen_at`. Sans la colonne, l’annuaire de l’accueil ne
    charge plus et le tableau retombe sur les seules réponses. Appliquer
    `migrations/2026-12-01_derniere_visite.sql` d’abord sur la base de test,
    vérifier, puis en prod, avant de pousser. La migration ajoute la colonne
    **nullable**, la remplit depuis les traces, puis pose `DEFAULT now()` et
    `NOT NULL` : l’inverse figerait toutes les lignes à `now()`.
7ae. **Le précache de Workbox sert toute l’app, pas seulement `index.html`** —
    les chunks de route (`History`, `League`, `Chat`, `ParcoursList`) sont
    précachés, c’est pourquoi l’historique et la ligue s’ouvrent hors ligne
    sans avoir été visités. Un réglage qui les exclurait (limite de taille,
    `globIgnores`) casserait l’ouverture hors ligne en silence : la coquille
    s’afficherait, puis la route échouerait sur un chunk manquant. Vérifier
    le nombre d’entrées du précache (21) après toute modification de la
    configuration Workbox.
8. **`npm run lint` + `npm test` + `npm run build` obligatoires** avant de présenter un changement

## Known Issues
- Vulnérabilités npm : 4 `moderate`, uniquement dans l'outillage de build
  (`vite-plugin-pwa` → `workbox-build` → `glob`/`minimatch`). Il n'existe pas
  de correctif sans rétrograder `vite-plugin-pwa` (ce que propose
  `npm audit fix --force`) ; elles ne sont jamais servies aux utilisateurs.
  Ne pas lancer ce `--force` pour faire passer l'audit au vert.
- Depuis Vite 8.4 (Rolldown), le chunk d'entrée absorbe des modules partagés
  qui vivaient dans les chunks différés : `index-*.js` gagne ~3 Ko gzip alors
  que le **total** JS baisse légèrement. Comparer le total des assets avant de
  conclure à une régression de bundle.
- **TypeScript 7 n'est pas encore applicable** : `typescript-eslint` 8.76
  (dernière version stable) exige `typescript < 6.1.0`. Ne pas forcer avec
  `--legacy-peer-deps` : le lint TypeScript tournerait sur une version non
  supportée. Attendre le support amont, puis relancer toute la suite.
- Sécurité du PIN faible par conception (hash client simple, pas d'auth serveur) — acceptable pour un club de collègues, **pas** pour un usage réel
- `npx knip` ne signale plus que l'import `npm:` de l'Edge Function Deno
  (`supabase/functions/send-push`) : c'est un faux positif, la fonction ne fait
  pas partie du bundle et n'est pas résolue par npm. Le reste de la passe de
  consolidation a supprimé les exports et types morts.
- La CI ne lance pas Playwright (base de test + navigateur requis) : les
  scénarios E2E et l'audit axe-core se lancent à la main avant livraison.
