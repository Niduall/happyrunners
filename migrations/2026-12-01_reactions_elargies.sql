-- =============================================================================
-- HappyRunners — palette de réactions élargie (1er décembre 2026)
-- =============================================================================
-- La palette passe de cinq emoji fixes à un catalogue de plus d'une centaine,
-- avec recherche et catégories. On stocke toujours une **clé stable**
-- (`like`, `tada`…), jamais l'emoji : changer un emoji ne touche pas aux
-- données.
--
-- Conséquence en base : le `CHECK` ne peut plus énumérer les valeurs, sinon
-- chaque nouvel emoji demanderait une migration. Il vérifie désormais le
-- **format** de la clé :
--
--   ^[a-z][a-z0-9_]{0,23}$   — minuscules, chiffres et `_`, 24 caractères max.
--
-- C'est volontairement permissif : la base garantit une clé sûre et courte,
-- le client décide de ce qu'il sait afficher (`src/services/reactions.ts`).
-- Une clé inconnue est ignorée à l'affichage, jamais inventée.
--
-- Ce qui ne change PAS : la clé primaire `(message_id, user_number)`, donc
-- une seule réaction par personne et par message. Réagir à nouveau remplace
-- la ligne (upsert) ; réappuyer sur le même emoji la retire.
--
-- Rejouable : `DROP CONSTRAINT IF EXISTS` puis `ADD CONSTRAINT`. Aucune
-- donnée touchée : les cinq clés existantes (`like`, `love`, `laugh`, `run`,
-- `fire`) respectent le nouveau format.
--
-- ⚠️ À appliquer sur la base de test, puis en prod, avant de déployer
-- l'interface.
-- =============================================================================

BEGIN;

ALTER TABLE message_reactions
  DROP CONSTRAINT IF EXISTS message_reactions_reaction_check;

ALTER TABLE message_reactions
  ADD CONSTRAINT message_reactions_reaction_check
  CHECK (reaction ~ '^[a-z][a-z0-9_]{0,23}$');

COMMIT;
