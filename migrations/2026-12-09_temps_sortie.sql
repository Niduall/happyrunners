-- =============================================================================
-- HappyRunners — temps de course des sorties déclarées
-- =============================================================================
-- L'historique fige déjà le nom, la distance, le dénivelé et le tracé. Il
-- manquait le temps pour calculer une allure (`min/km`).
--
--   - `duration_seconds` est un entier, facultatif : NULL = temps inconnu.
--     On ne stocke jamais 0, qui n'a pas de sens pour une sortie.
--   - La borne haute (24 h) sert à refuser une faute de frappe ou un fichier
--     d'activité multi-jours, pas à juger une performance. Le club court le
--     mercredi midi.
--   - C'est un INSTANTANÉ, comme les autres chiffres : une correction du
--     parcours ne réécrit pas un temps déjà déclaré, et inversement.
--   - Le GPX peut le pré-remplir quand ses points sont horodatés ; la
--     personne peut toujours le corriger à la main.
--
-- RLS : les politiques existantes de `weekly_runs` couvrent la nouvelle
-- colonne, rien à ajouter.
--
-- Rejouable : `IF NOT EXISTS` / `DROP ... IF EXISTS` partout.
-- À appliquer d'abord sur la base de TEST, puis sur la prod après validation.
-- =============================================================================

BEGIN;

ALTER TABLE weekly_runs
  ADD COLUMN IF NOT EXISTS duration_seconds integer;

COMMENT ON COLUMN weekly_runs.duration_seconds IS
  'Temps de course en secondes (1 à 86400) ; NULL = inconnu.';

ALTER TABLE weekly_runs
  DROP CONSTRAINT IF EXISTS weekly_runs_duration_seconds_valid;

ALTER TABLE weekly_runs
  ADD CONSTRAINT weekly_runs_duration_seconds_valid CHECK (
    duration_seconds IS NULL
    OR duration_seconds BETWEEN 1 AND 86400
  );

COMMIT;
