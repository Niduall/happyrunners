-- =============================================================================
-- HappyRunners — tracé des sorties déclarées
-- =============================================================================
-- Une sortie « autre » peut être accompagnée d'un GPX. Jusqu'ici seuls la
-- distance et le dénivelé étaient conservés : le tracé était lu puis jeté.
--
--   - `points` garde le tracé simplifié, au même format que `parcours.points`
--     (`[{"lat": …, "lng": …}, …]`). Il est facultatif : `[]` = pas de tracé.
--   - La simplification se fait côté client (un point tous les 15 m environ) :
--     un GPX brut de 3 000 points pèserait ~100 Ko par sortie, contre ~20 Ko
--     pour un tracé lisible sur une carte de 240 px.
--   - La borne de 2 000 points est une garde serveur, pas la cible : elle
--     empêche un envoi accidentel de fichier entier de gonfler la table.
--   - `has_trace` est calculé : les listes (historique, ligue) peuvent savoir
--     qu'un tracé existe sans transporter les coordonnées. Sans lui, il
--     faudrait choisir entre un `select('*')` lourd et un booléen que le
--     client pourrait oublier de mettre à jour.
--   - Supprimer la sortie supprime son tracé : même ligne.
--
-- RLS : les politiques existantes de `weekly_runs` couvrent la nouvelle
-- colonne, rien à ajouter.
--
-- Rejouable : `IF NOT EXISTS` / `DROP ... IF EXISTS` partout.
-- À appliquer d'abord sur la base de TEST, puis sur la prod après validation.
-- =============================================================================

BEGIN;

ALTER TABLE weekly_runs
  ADD COLUMN IF NOT EXISTS points jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN weekly_runs.points IS
  'Tracé simplifié de la sortie ([{lat,lng}, …]) ; [] = aucun tracé.';

ALTER TABLE weekly_runs
  DROP CONSTRAINT IF EXISTS weekly_runs_points_valid;

ALTER TABLE weekly_runs
  ADD CONSTRAINT weekly_runs_points_valid CHECK (
    jsonb_typeof(points) = 'array'
    AND jsonb_array_length(points) <= 2000
  );

ALTER TABLE weekly_runs
  ADD COLUMN IF NOT EXISTS has_trace boolean
    GENERATED ALWAYS AS (jsonb_array_length(points) > 0) STORED;

COMMIT;
