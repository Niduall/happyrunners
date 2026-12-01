-- =============================================================================
-- HappyRunners — dernière visite (1er décembre 2026)
-- =============================================================================
-- L'accueil masque les profils qui n'ont plus donné signe de vie depuis
-- 4 semaines. Il faut donc savoir quand quelqu'un a ouvert l'app : aucune
-- table ne le disait jusqu'ici. `updated_at` ne convient pas (il change quand
-- on renomme ou modifie le PIN), et un appareil de confiance ne redemande pas
-- le PIN pendant 30 jours.
--
-- `last_seen_at` est écrit par le client au plus une fois par jour et par
-- appareil (`src/services/lastSeen.ts`), à chaque ouverture avec un profil
-- chargé — avec ou sans PIN.
--
-- Reprise du passé : plutôt que de repartir de maintenant (4 semaines de
-- grâce pour tout le monde), on reconstitue la dernière trace connue de
-- chaque personne. Un profil n'ayant laissé aucune trace retombe sur sa date
-- de création : c'est le comportement voulu, un compte jamais utilisé n'a pas
-- à occuper le tableau.
--
-- ⚠️ L'ordre compte : si la colonne était ajoutée directement avec
-- `DEFAULT now()`, toutes les lignes existantes vaudraient `now()` et le
-- `greatest` ci-dessous ne pourrait plus retrouver les traces. On ajoute donc
-- une colonne nullable, on la remplit, puis seulement on pose le défaut et le
-- `NOT NULL`.
--
-- Le `greatest(...)` rend le script rejouable : il ne fait jamais reculer un
-- horodatage déjà écrit.
--
-- Aucune donnée supprimée.
-- =============================================================================

BEGIN;

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

UPDATE user_profiles p
SET last_seen_at = greatest(
  -- Rejouable : une valeur déjà écrite sert de plancher.
  coalesce(p.last_seen_at, p.created_at),
  p.created_at,
  p.updated_at,
  coalesce(
    (SELECT max(m.created_at) FROM messages m WHERE m.user_number = p.user_number),
    p.created_at
  ),
  coalesce(
    (SELECT max(a.updated_at) FROM attendances a WHERE a.user_number = p.user_number),
    p.created_at
  ),
  coalesce(
    (SELECT max(pa.updated_at) FROM participations pa WHERE pa.user_number = p.user_number),
    p.created_at
  ),
  coalesce(
    (SELECT max(r.declared_at) FROM weekly_runs r WHERE r.user_number = p.user_number),
    p.created_at
  ),
  coalesce(
    (SELECT max(s.declared_at) FROM weekly_run_skips s WHERE s.user_number = p.user_number),
    p.created_at
  )
);

ALTER TABLE user_profiles
  ALTER COLUMN last_seen_at SET DEFAULT now();

ALTER TABLE user_profiles
  ALTER COLUMN last_seen_at SET NOT NULL;

COMMIT;
