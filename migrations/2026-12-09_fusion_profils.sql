-- =============================================================================
-- HappyRunners — fusion de deux profils (doublons)
-- =============================================================================
-- Deux profils ont parfois été créés pour la même personne (deux graphies
-- avant la contrainte d'unicité, changement de téléphone, inscription
-- répétée…). Fusionner à la main, table par table, risque d'oublier des
-- lignes : toute référence oubliée est supprimée par `ON DELETE CASCADE`
-- quand le profil source disparaît.
--
-- Cette migration ne modifie AUCUNE donnée à l'exécution. Elle ajoute deux
-- fonctions, appelables par l'application :
--
--   - `merge_profiles_preview(source, cible)` : compte, table par table, ce
--     qui sera déplacé et ce qui sera ignoré. Lecture seule.
--   - `merge_profiles(source, cible)` : déplace toutes les références vers le
--     profil conservé, puis supprime le profil source. Tout se joue dans une
--     seule transaction : en cas d'erreur, rien n'est modifié.
--
-- Règle de conflit (même semaine, même message, mêmes préférences) : le
-- profil CONSERVÉ fait foi ; la ligne en double du profil source est ignorée,
-- et son nombre est renvoyé dans le résumé. Les écrans existants permettent de
-- corriger ensuite (présence, historique, réaction).
--
-- `SECURITY DEFINER` est indispensable : `messages` n'a volontairement aucune
-- politique UPDATE, donc une fusion exécutée avec la clé anon ne pourrait pas
-- réattribuer les messages. `SET search_path = public` protège la fonction
-- contre un détournement du chemin de recherche.
--
-- Garde-fou : avant de supprimer le profil source, la fonction vérifie sur
-- `pg_constraint` qu'aucune ligne ne pointe encore vers lui. Si une future
-- table référence `user_profiles` sans être traitée ici, la fusion s'arrête
-- au lieu de perdre ses lignes par cascade.
--
-- Rejouable : `CREATE OR REPLACE FUNCTION`.
-- À appliquer d'abord sur la base de TEST, puis en prod après validation.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- Aperçu de la fusion, sans rien écrire
-- ---------------------------------------------------------------------------
-- Renvoie, par table, le nombre de lignes du profil source, du profil cible,
-- et le nombre de lignes en double qui seront ignorées. L'interface admin
-- affiche ces chiffres avant de demander confirmation.
CREATE OR REPLACE FUNCTION merge_profiles_preview(
  p_source integer,
  p_target integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_source = p_target THEN
    RAISE EXCEPTION
      'Fusion impossible : le profil % ne peut pas être fusionné avec lui-même.',
      p_source;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM user_profiles WHERE user_number = p_source
  ) THEN
    RAISE EXCEPTION 'Profil à fusionner introuvable : %.', p_source;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM user_profiles WHERE user_number = p_target
  ) THEN
    RAISE EXCEPTION 'Profil à conserver introuvable : %.', p_target;
  END IF;

  RETURN (
    SELECT jsonb_object_agg(
      table_name,
      jsonb_build_object(
        'source', source_rows,
        'target', target_rows,
        'conflicts', conflicts
      )
    )
    FROM (
      SELECT
        'attendances' AS table_name,
        (SELECT count(*) FROM attendances WHERE user_number = p_source),
        (SELECT count(*) FROM attendances WHERE user_number = p_target),
        (SELECT count(*)
           FROM attendances AS s
           JOIN attendances AS t ON t.week_key = s.week_key
          WHERE s.user_number = p_source
            AND t.user_number = p_target)

      UNION ALL

      SELECT
        'participations',
        (SELECT count(*) FROM participations WHERE user_number = p_source),
        (SELECT count(*) FROM participations WHERE user_number = p_target),
        (SELECT count(*)
           FROM participations AS s
          WHERE s.user_number = p_source
            AND (
              EXISTS (
                SELECT 1
                  FROM participations AS t
                 WHERE t.user_number = p_target
                   AND t.week_key = s.week_key
              )
              OR EXISTS (
                SELECT 1
                  FROM attendances AS a
                 WHERE a.user_number = p_target
                   AND a.week_key = s.week_key
                   AND a.status <> 'going'
              )
            ))

      UNION ALL

      SELECT
        'weekly_runs',
        (SELECT count(*) FROM weekly_runs WHERE user_number = p_source),
        (SELECT count(*) FROM weekly_runs WHERE user_number = p_target),
        (SELECT count(*)
           FROM weekly_runs AS s
           JOIN weekly_runs AS t ON t.week_key = s.week_key
          WHERE s.user_number = p_source
            AND t.user_number = p_target)

      UNION ALL

      SELECT
        'weekly_run_skips',
        (SELECT count(*) FROM weekly_run_skips WHERE user_number = p_source),
        (SELECT count(*) FROM weekly_run_skips WHERE user_number = p_target),
        (SELECT count(*)
           FROM weekly_run_skips AS s
          WHERE s.user_number = p_source
            AND (
              EXISTS (
                SELECT 1
                  FROM weekly_run_skips AS t
                 WHERE t.user_number = p_target
                   AND t.week_key = s.week_key
              )
              OR EXISTS (
                SELECT 1
                  FROM weekly_runs AS r
                 WHERE r.user_number = p_target
                   AND r.week_key = s.week_key
              )
            ))

      UNION ALL

      SELECT
        'message_reactions',
        (SELECT count(*) FROM message_reactions WHERE user_number = p_source),
        (SELECT count(*) FROM message_reactions WHERE user_number = p_target),
        (SELECT count(*)
           FROM message_reactions AS s
           JOIN message_reactions AS t ON t.message_id = s.message_id
          WHERE s.user_number = p_source
            AND t.user_number = p_target)

      UNION ALL

      SELECT
        'messages',
        (SELECT count(*) FROM messages WHERE user_number = p_source),
        (SELECT count(*) FROM messages WHERE user_number = p_target),
        0

      UNION ALL

      SELECT
        'message_replies',
        (SELECT count(*) FROM messages WHERE reply_to_user_number = p_source),
        (SELECT count(*) FROM messages WHERE reply_to_user_number = p_target),
        0

      UNION ALL

      SELECT
        'notification_preferences',
        (SELECT count(*) FROM notification_preferences WHERE user_number = p_source),
        (SELECT count(*) FROM notification_preferences WHERE user_number = p_target),
        (SELECT count(*)
           FROM notification_preferences AS s
           JOIN notification_preferences AS t ON true
          WHERE s.user_number = p_source
            AND t.user_number = p_target)

      UNION ALL

      SELECT
        'push_subscriptions',
        (SELECT count(*) FROM push_subscriptions WHERE user_number = p_source),
        (SELECT count(*) FROM push_subscriptions WHERE user_number = p_target),
        0
    ) AS counts(table_name, source_rows, target_rows, conflicts)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Fusion elle-même
-- ---------------------------------------------------------------------------
-- Renvoie `{"source": …, "target": …, "moved": {…}, "dropped": {…}}`.
-- `dropped` liste les lignes en double ignorées, pour que l'interface puisse
-- les annoncer après coup.
CREATE OR REPLACE FUNCTION merge_profiles(
  p_source integer,
  p_target integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_source    user_profiles%ROWTYPE;
  v_target    user_profiles%ROWTYPE;
  v_count     integer;
  v_votes     integer;
  -- Toutes les clés sont présentes dès le départ (valeur 0) pour que
  -- l'interface n'ait pas à distinguer « absent » de « zéro ».
  v_moved     jsonb := jsonb_build_object(
    'attendances', 0,
    'participations', 0,
    'weekly_runs', 0,
    'weekly_run_skips', 0,
    'message_reactions', 0,
    'messages', 0,
    'message_replies', 0,
    'notification_preferences', 0,
    'push_subscriptions', 0
  );
  v_dropped   jsonb := jsonb_build_object(
    'attendances', 0,
    'participations', 0,
    'weekly_runs', 0,
    'weekly_run_skips', 0,
    'message_reactions', 0,
    'messages', 0,
    'message_replies', 0,
    'notification_preferences', 0,
    'push_subscriptions', 0
  );
  v_leftovers text := '';
  v_fk        record;
BEGIN
  IF p_source = p_target THEN
    RAISE EXCEPTION
      'Fusion impossible : le profil % ne peut pas être fusionné avec lui-même.',
      p_source;
  END IF;

  SELECT *
    INTO v_source
    FROM user_profiles
   WHERE user_number = p_source
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil à fusionner introuvable : %.', p_source;
  END IF;

  SELECT *
    INTO v_target
    FROM user_profiles
   WHERE user_number = p_target
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil à conserver introuvable : %.', p_target;
  END IF;

  -- Nombre de votes avant toute modification. Le trigger des présences peut
  -- en supprimer un quand une présence « going » de la source est écartée en
  -- double : on déduit les doublons de ce total plutôt que de sous-compter.
  SELECT count(*)
    INTO v_votes
    FROM participations
   WHERE user_number = p_source;

  -- Présences : une seule réponse par semaine et par personne.
  DELETE FROM attendances AS src
   USING attendances AS dst
   WHERE src.user_number = p_source
     AND dst.user_number = p_target
     AND src.week_key = dst.week_key;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_dropped := v_dropped
    || jsonb_build_object('attendances', v_count);

  UPDATE attendances
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('attendances', v_count);

  -- Votes de parcours. Deux cas produisent un doublon :
  --   - le profil conservé a déjà voté cette semaine ;
  --   - le profil conservé est « skip » cette semaine, et un vote exige une
  --     présence « going » (règle en base). Le vote source est alors ignoré.
  DELETE FROM participations AS src
   WHERE src.user_number = p_source
     AND (
       EXISTS (
         SELECT 1
           FROM participations AS dst
          WHERE dst.user_number = p_target
            AND dst.week_key = src.week_key
       )
       OR NOT EXISTS (
         SELECT 1
           FROM attendances AS a
          WHERE a.user_number = p_target
            AND a.week_key = src.week_key
            AND a.status = 'going'
       )
     );

  UPDATE participations
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('participations', v_count);
  v_dropped := v_dropped
    || jsonb_build_object('participations', v_votes - v_count);

  -- Sorties déclarées : une seule par semaine et par personne.
  DELETE FROM weekly_runs AS src
   USING weekly_runs AS dst
   WHERE src.user_number = p_source
     AND dst.user_number = p_target
     AND src.week_key = dst.week_key;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_dropped := v_dropped
    || jsonb_build_object('weekly_runs', v_count);

  UPDATE weekly_runs
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('weekly_runs', v_count);

  -- « Je n'ai pas couru ». Le profil conservé fait foi :
  --   - il a déjà répondu cette semaine ;
  --   - ou il a déclaré une sortie cette semaine, et une sortie l'emporte
  --     sur « je n'ai pas couru » (même règle que le trigger de la base).
  DELETE FROM weekly_run_skips AS src
   WHERE src.user_number = p_source
     AND (
       EXISTS (
         SELECT 1
           FROM weekly_run_skips AS dst
          WHERE dst.user_number = p_target
            AND dst.week_key = src.week_key
       )
       OR EXISTS (
         SELECT 1
           FROM weekly_runs AS r
          WHERE r.user_number = p_target
            AND r.week_key = src.week_key
       )
     );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_dropped := v_dropped
    || jsonb_build_object('weekly_run_skips', v_count);

  UPDATE weekly_run_skips
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('weekly_run_skips', v_count);

  -- Réactions : une seule par message et par personne.
  DELETE FROM message_reactions AS src
   USING message_reactions AS dst
   WHERE src.user_number = p_source
     AND dst.user_number = p_target
     AND src.message_id = dst.message_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_dropped := v_dropped
    || jsonb_build_object('message_reactions', v_count);

  UPDATE message_reactions
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('message_reactions', v_count);

  -- Messages écrits par la source, puis réponses citées qui la visaient.
  -- `messages` n'a aucune politique UPDATE : c'est `SECURITY DEFINER` qui
  -- permet ces deux réattributions.
  UPDATE messages
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('messages', v_count);

  UPDATE messages
     SET reply_to_user_number = p_target
   WHERE reply_to_user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('message_replies', v_count);

  -- Préférences de notification : une seule ligne par personne.
  DELETE FROM notification_preferences AS src
   USING notification_preferences AS dst
   WHERE src.user_number = p_source
     AND dst.user_number = p_target;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_dropped := v_dropped
    || jsonb_build_object('notification_preferences', v_count);

  UPDATE notification_preferences
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('notification_preferences', v_count);

  -- Abonnements push : plusieurs appareils par personne, `endpoint` est
  -- unique globalement, donc aucun doublon possible.
  UPDATE push_subscriptions
     SET user_number = p_target
   WHERE user_number = p_source;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  v_moved := v_moved
    || jsonb_build_object('push_subscriptions', v_count);

  -- Le PIN de la source n'est repris que si la cible n'en a pas : on ne
  -- remplace jamais un secret existant. La dernière visite la plus récente
  -- est conservée.
  UPDATE user_profiles
     SET pin_hash = COALESCE(v_target.pin_hash, v_source.pin_hash),
         last_seen_at = GREATEST(
           v_target.last_seen_at,
           v_source.last_seen_at
         )
   WHERE user_number = p_target;

  -- Garde-fou : toute référence oubliée serait effacée par ON DELETE CASCADE.
  -- On refuse plutôt que de perdre des lignes en silence.
  FOR v_fk IN
    SELECT c.conrelid AS relid, a.attname AS column_name
      FROM pg_constraint AS c
      JOIN pg_attribute AS a
        ON a.attrelid = c.conrelid
       AND a.attnum = c.conkey[1]
     WHERE c.contype = 'f'
       AND c.confrelid = 'user_profiles'::regclass
       AND array_length(c.conkey, 1) = 1
  LOOP
    EXECUTE format(
      'SELECT count(*) FROM %s WHERE %I = $1',
      v_fk.relid::regclass,
      v_fk.column_name
    )
    INTO v_count
    USING p_source;

    IF v_count > 0 THEN
      v_leftovers := v_leftovers
        || format(
          '%s.%I (%s ligne(s))',
          v_fk.relid::regclass,
          v_fk.column_name,
          v_count
        )
        || ' ; ';
    END IF;
  END LOOP;

  IF v_leftovers <> '' THEN
    RAISE EXCEPTION
      'Fusion interrompue : des lignes pointent encore vers le profil %. Aucune donnée n''a été modifiée. Références restantes : %',
      p_source,
      v_leftovers;
  END IF;

  DELETE FROM user_profiles WHERE user_number = p_source;

  RETURN jsonb_build_object(
    'source', p_source,
    'target', p_target,
    'moved', v_moved,
    'dropped', v_dropped
  );
END;
$$;

-- Exécution explicite pour la clé anon, comme `pin_message` : l'application
-- n'a aucun autre moyen de réattribuer les messages.
GRANT EXECUTE ON FUNCTION merge_profiles_preview(integer, integer)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION merge_profiles(integer, integer)
  TO anon, authenticated;

COMMIT;
