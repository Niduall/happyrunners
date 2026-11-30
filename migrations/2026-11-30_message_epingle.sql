-- =============================================================================
-- HappyRunners — message épinglé (30 novembre 2026)
-- =============================================================================
-- Un message important (parcours du jour, consignes) reste en haut du fil.
--
--   - `messages.pinned_at` porte l'épingle ; NULL = aucun message épinglé.
--   - Un index partiel unique garantit **une seule** épingle à la fois.
--   - `pin_message(id)` fait tomber l'ancienne puis pose la nouvelle dans la
--     même transaction. La fonction est `SECURITY DEFINER` parce que la table
--     n'a toujours **aucune politique UPDATE** : un message ne s'édite pas,
--     même avec la clé anon. Elle ne touche que `pinned_at`.
--   - `pin_message(NULL)` retire l'épingle.
--
-- Rejouable : colonne et index en `IF NOT EXISTS`, fonction en
-- `CREATE OR REPLACE`. Aucune donnée supprimée.
--
-- ⚠️ À appliquer d'abord sur la base de TEST, puis sur la prod après
-- validation, et seulement ensuite déployer l'interface : `getRecentMessages`
-- sélectionne `pinned_at`.
-- =============================================================================

BEGIN;

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS messages_one_pinned
  ON messages ((pinned_at IS NOT NULL))
  WHERE pinned_at IS NOT NULL;

CREATE OR REPLACE FUNCTION pin_message(p_message_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE messages
     SET pinned_at = NULL
   WHERE pinned_at IS NOT NULL
     AND (p_message_id IS NULL OR id <> p_message_id);

  IF p_message_id IS NOT NULL THEN
    UPDATE messages SET pinned_at = now() WHERE id = p_message_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION pin_message(uuid) TO anon, authenticated;

COMMIT;
