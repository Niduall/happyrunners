# HappyRunners 🏃‍♂️

[![CI](https://github.com/Niduall/happyrunners/actions/workflows/ci.yml/badge.svg)](https://github.com/Niduall/happyrunners/actions/workflows/ci.yml)

Application PWA pour organiser les sorties running du mercredi midi avec les collègues.

## Fonctionnalités

- 📅 **Prochain mercredi** : météo à 12h30, parcours proposés, vote
- 🌤️ **Météo** : Open-Meteo — 16 jours de prévision, **aucune clé API requise**
- 🗺️ **Parcours** : import GPX (Strava inclus) + carte Leaflet
- ✅ **Présence** : « Je viens » / « Pas aujourd'hui » par semaine
- 🗳️ **Vote** : un parcours par personne et par semaine, égalité signalée
- 🔐 **PIN** : 4 chiffres, optionnel, gérable depuis le menu du profil
- 📱 **PWA** : installable iOS/Android ; la coquille et le dernier état de
  l'accueil restent consultables hors ligne

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Leaflet + OpenStreetMap
- Supabase (base seule — pas d'authentification serveur)
- lucide-react · vite-plugin-pwa

## Installation

```bash
npm install
```

## Configuration

Copiez `.env.example` vers `.env` :

```env
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre_cle_anon
VITE_VAPID_PUBLIC_KEY=votre_cle_publique_vapid
```

La clé anon est **régénérable** depuis le dashboard Supabase. Aucune clé
météo : Open-Meteo n'en demande pas. La clé VAPID **publique** sert aux
notifications push ; la clé privée et le secret du webhook restent dans les
secrets Supabase (voir `AGENTS.md`, section Notifications).

## Notifications

Chaque personne peut activer, appareil par appareil, deux catégories :
**nouveaux messages** et **rappel du mardi soir**. Sur iPhone, iOS 16.4
minimum et l'application doit être installée sur l'écran d'accueil ; Android
fonctionne aussi dans le navigateur. Le détail du déploiement (migration,
Edge Function, webhook) est dans `AGENTS.md`.

## Base de données

`schema.sql` est la **source de vérité** de la structure : tables, séquence
`user_number`, contraintes, clés étrangères, index et politiques RLS. Il est
rejouable tel quel sur une base vide. `src/services/schema.test.ts` vérifie que
le **fichier** reste cohérent ; il ne prouve pas que la base en production lui
correspond (voir le commentaire en tête de ce test).

Pour reconstruire une base neuve : jouer `schema.sql`, puis
`python3 backup.py restore <fichier>`.

### Sauvegarde

```bash
python3 backup.py save                  # exporte la prod dans backups/<date>.json
python3 backup.py list                  # backups disponibles, sans réseau
python3 backup.py verify <fichier>      # compare le fichier à la base, sans écrire
python3 backup.py restore <fichier>     # ⚠️ REMPLACE le contenu des tables
```

Options utiles :

```bash
python3 backup.py save --env .env.test          # cible la base de test
python3 backup.py restore <fichier> --dry-run   # affiche le plan, n'écrit rien
python3 backup.py restore <fichier> --allow-empty
```

`save` pagine par 1 000 lignes : aucune table n'est tronquée. Il couvre les
dix tables, y compris le chat (`messages`, `message_reactions`), le push
(`push_subscriptions`, `notification_preferences`) et l'historique
(`weekly_runs`, `weekly_run_skips`). Un dump antérieur à l'historique reste
restaurable : la table manquante est simplement recréée vide. Un dump de
format 5 contenait `device_links` et `import_proposals`, retirées depuis : ces
tables sont ignorées à la restauration. `restore` valide le
fichier avant de supprimer quoi que ce soit (tables, comptes, clés
étrangères), prend automatiquement une sauvegarde
`happyrunners-pre-restore-<date>.json`, puis **compare le contenu relu au
fichier**, table par table. Les colonnes calculées par la base (par exemple
`weekly_runs.has_trace`) sont ignorées à l'écriture : Postgres les recalcule.
Un écart de valeur, une ligne manquante ou une ligne en trop fait échouer la
restauration, avec le chemin de la sauvegarde préalable et la commande pour
revenir en arrière. Il refuse aussi un dump contenant un vote sans présence
`going` (ancien vote orphelin) : la vérification a lieu avant toute
suppression.

`verify` fait la même comparaison **sans rien écrire** : utile pour contrôler
un artefact téléchargé avant de le restaurer.

La séquence `user_number_seq` n'est pas accessible via l'API REST. Si
`SUPABASE_ACCESS_TOKEN` est défini dans le fichier d'environnement (PAT
Supabase, à ajouter dans `.env` ou `.env.test`, jamais versionné), le script
l'ajuste automatiquement via l'API Management et se termine normalement.
Sinon, il affiche la commande SQL à exécuter et **sort avec le code 2**
(« RESTAURATION INCOMPLÈTE »). Tant qu'elle n'est pas passée, la prochaine
inscription peut échouer.

Les backups contiennent les noms et les votes des membres : ils sont ignorés
par git (`backups/`) et ne doivent pas circuler.

### Sauvegarde automatique

`.github/workflows/backup.yml` exécute `backup.py save` **chaque jour à 3 h
UTC** (4 h ou 5 h à Paris selon la saison), et peut aussi être lancé à la main
depuis l’onglet **Actions** du dépôt.

Le fichier est **chiffré** (AES-256-CBC + PBKDF2, via `openssl`) puis conservé
comme artefact GitHub pendant **30 jours**. Le job échoue si la sauvegarde est
vide ou si le déchiffrement ne redonne pas exactement le fichier d’origine.

Secrets à créer dans **Settings → Secrets and variables → Actions** :

| Secret | Valeur |
|---|---|
| `SUPABASE_URL` | URL du projet de prod |
| `SUPABASE_ANON_KEY` | clé anon de la prod (lecture seule, RLS ouverte) |
| `BACKUP_PASSPHRASE` | phrase de passe du chiffrement, à conserver hors du dépôt |

Pour restaurer un artefact : le télécharger depuis l’onglet Actions, puis

```bash
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in happyrunners-<date>.json.enc -out happyrunners-<date>.json \
  -pass env:BACKUP_PASSPHRASE
python3 backup.py restore happyrunners-<date>.json
```

Deux limites à connaître : GitHub **désactive les workflows planifiés** après
60 jours sans activité sur le dépôt, et les artefacts expirent au bout de
30 jours. Pour une conservation plus longue, télécharger régulièrement
l’artefact ou passer à un stockage dédié.

## Code administrateur

La **suppression** et la **modification** d'un parcours demandent un code
administrateur. L'**import GPX reste libre** : chaque membre peut ajouter
ses propres tracés.

| | |
|---|---|
| Où le définir | `.env` en local, Vercel → Settings → Environment Variables en prod |
| Variable | `VITE_ADMIN_CODE` |
| Durée | Le temps de rester sur la page de gestion des parcours. En la quittant, ou au changement d'utilisateur, le code est redemandé |
| Code oublié | Changer la variable dans Vercel et redéployer. Aucune base à ouvrir |

Si `VITE_ADMIN_CODE` est absente, aucun cadenas n'apparaît et tout reste
accessible : un déploiement ne bloque donc jamais l'administrateur par surprise.

### Ce que ce code n'est pas

Il vit dans une variable d'environnement, donc **il est lisible dans le bundle
JavaScript**. Il empêche la suppression accidentelle ou curieuse en un clic ;
il n'empêche pas quelqu'un d'écrire un `fetch` à la main avec la clé anon.

Un vrai verrouillage demande une authentification serveur
(Supabase Auth + politiques RLS restreintes).

## Sécurité

Les politiques RLS sont **ouvertes** (`USING (true)`) et l'authentification est
uniquement côté client (nom + PIN hashé). Conséquence : quiconque possède l'URL
et la clé anon peut lire et écrire toutes les tables.

C'est une **dissuasion**, pas une sécurité. Adapté à un club entre
collègues ; à revoir avant toute mise en ligne publique.

## Développement

```bash
npm run dev        # pointe vers la prod (.env)
npm run dev:test   # pointe vers la base de test (.env.test)
```

La base de test est un second projet Supabase, isolé. `.env.test` n'est pas
versionné. Toute manipulation de test (application, `restore`, données) doit
passer par `npm run dev:test` ou `backup.py --env .env.test` ; la prod est
réservée aux utilisateurs. Seule lecture autorisée sur la prod :
`python3 backup.py save`.

## Tests

```bash
npm test           # unitaires + intégration (Vitest)
npm run test:e2e   # bout en bout (Playwright, base de test)
```

Les tests E2E démarrent leur propre serveur `dev:test` et utilisent un compte
dédié « Test E2E » : ils ne touchent jamais la prod. Ils nécessitent Chrome
(`channel: 'chrome'` sur macOS 13, où le Chromium de Playwright ne s'installe
pas).

## Build production

```bash
npm run build
```

Le dossier `dist/` est prêt à déployer sur **Vercel** ou **Netlify**.
GitHub Pages n'est pas pris en charge : le build n'a pas de `base` et la PWA est
en `scope: '/'`.

## Déploiement PWA

1. Déployez sur Vercel/Netlify (HTTPS automatique)
2. Sur mobile : ouvrez l'URL → menu navigateur → "Ajouter à l'écran d'accueil"
3. L'app s'installe comme une app native

## Utilisation

1. **Identification** : prénom + nom → crée le profil, avec PIN optionnel
2. **Accueil** : météo du mercredi 12h30, parcours proposés, vote
3. **Gérer les parcours** : import GPX, suppression confirmée
4. **Export Strava** : strava.com → Mes activités → menu → « Exporter GPX »

## Structure

```
schema.sql          # structure de la base — SOURCE DE VÉRITÉ
backup.py           # export / restauration
ARCHITECTURE.md     # machine à états, flux, points d'attention
src/
├── components/     # Auth, UserMenu, SecurityModal, WeatherCard, ParticipantsTable…
├── pages/          # Home, ParcoursList, Chat, History, Admin
├── hooks/          # useAuth, useParcours, useParcoursVotes, useAttendance…
├── services/       # supabaseService, weatherApi, gpxParser, storage, weekKey
├── types/          # interfaces TypeScript
└── lib/            # utils (cn)
```

## Historique des sorties

`/historique` (réservé aux personnes connectées) affiche les **12 derniers
mercredis** : présents, vote indicatif et sorties **réellement courues**.

- Le vote ne dit pas ce qui a été fait. Le parcours le plus voté reste un
  simple indice, jamais un fait.
- **Chacun déclare son propre parcours** (liste des parcours ou « autre » avec
  un libellé libre), et peut le corriger ou **retirer sa sortie**. Le groupe ne
  fait pas toujours le même parcours : une ligne par personne et par mercredi.
- **Une sortie se déclare ou se corrige jusqu'au mercredi suivant 14h.**
  Ensuite la semaine est clôturée : plus de bouton de correction, la carte porte
  la mention « Semaine clôturée », et l'application refuse l'écriture. Un oubli
  après la bascule est donc définitif — c'est la règle annoncée à l'écran.
  C'est une règle d'interface, pas une authentification serveur.
- **Le retrait, lui, reste toujours possible**, même sur une semaine clôturée :
  il ne peut que baisser ses propres totaux, et une sortie déclarée par erreur
  doit pouvoir être réparée.
- **Les semaines vides sont masquées** (ni présence ni sortie), sauf la semaine
  encore ouverte, toujours affichée puisqu'on y déclare. Un bouton déplie les
  semaines vides, avec leur nombre.
- **La page se rafraîchit au retour sur l'onglet** et par le bouton
  « Actualiser » : pas de polling, mais pas de données périmées non plus.
- **L'accueil rappelle la sortie manquante** : une carte propose de l'indiquer
  dès 12h30 le jour du run, puis jusqu'au mercredi suivant 14h. Elle disparaît
  une fois la sortie déclarée.
- **« Je n'ai pas couru »** coupe ce rappel pour la semaine, **par personne** :
  la réponse est enregistrée dans `weekly_run_skips`, donc elle suit la
  personne d'un téléphone à l'autre. Un repère local la double pour masquer la
  carte sans réseau ; la base fait foi. Déclarer une sortie la supprime.
- **Aucune présélection dans la modale** sans sortie déjà déclarée ni vote : le
  bouton « Enregistrer » reste inactif tant qu'aucun parcours n'est choisi.
- Déclarer une sortie remet la présence de la semaine à « going » : quelqu'un
  qui a couru sans avoir répondu peut tout de même la renseigner.
- Les stats sont personnelles : sorties, série en cours, cumul des km et du
  D+ **connus**. Une sortie « autre » compte comme sortie ; sans GPX, elle
  n'invente ni distance ni dénivelé.
- **Une sortie « autre » saisit sa distance et son D+** à la main, ou les
  remplit avec un **GPX** (XML ou export JSON Strava). Les deux champs sont
  facultatifs : sans distance, la sortie compte comme sortie mais n'ajoute pas
  de kilomètres. Le fichier ne fait que pré-remplir — on peut corriger, et la
  provenance passe alors de `gpx` à `manual`. Seuls les chiffres sont gardés :
  le tracé n'est pas stocké, donc pas de carte des sorties passées. Un fichier
  illisible est refusé avec un message et ne touche pas aux chiffres saisis.

Table : `weekly_runs`, clé `(week_key, user_number)`. Le nom du parcours, la
distance et le dénivelé sont figés à la déclaration pour survivre à la
suppression ou au renommage d'un parcours.
## Pas de lien avec une montre

Le projet a exploré un import automatique depuis le téléphone (Edge Function
`ingest`, jeton personnel, propositions à valider). Le code a existé, a été
vérifié sur la base de test, puis **retiré** : il n'existe aucune voie gratuite
et simple pour envoyer les séances d'une montre vers HappyRunners.

- **iPhone** : HealthKit n'a pas d'API web. Il faudrait une application native
  ou un Raccourci qui poste lui-même, avec un service payant pour la plupart
  des gens.
- **Android** : Health Connect n'expose rien en web ; il faut une application
  tierce, distribuée hors du Play Store ou payante.
- **Strava** : depuis le 1er juin 2026, l'API exige un abonnement Strava actif
  côté développeur, ce que le projet ne peut pas financer.

La solution retenue est **l'import GPX** : dans `/historique`, une sortie
« autre » accepte un fichier GPX (ou un export JSON Strava) et en tire la
distance et le D+. La personne exporte depuis sa montre, puis dépose le
fichier. Aucun compte tiers, aucun secret, aucune dépense.
