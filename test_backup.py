"""Tests hors ligne de backup.py (aucun réseau, aucune base).

    python3 -m unittest test_backup.py -v
"""

import io
import json
import os
import re
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

import backup


def page(count: int, prefix: str) -> list:
    return [{"id": f"{prefix}{i}"} for i in range(count)]


def make_dump(profiles: int = 2, attendances: int = 1) -> dict:
    return {
        "user_profiles": [
            {
                "id": f"u{i}",
                "user_number": i,
                "first_name": "Alice",
                "last_name": "Test",
            }
            for i in range(1, profiles + 1)
        ],
        "parcours": [{"id": "p1", "name": "Boucle"}],
        "attendances": [
            {
                "id": f"a{i}",
                "week_key": "2026-10-21",
                "user_number": 1,
                "status": "going",
            }
            for i in range(attendances)
        ],
        "participations": [
            {
                "id": "x1",
                "week_key": "2026-10-21",
                "user_number": 1,
                "parcours_id": "p1",
                "status": "yes",
            }
        ],
        "weekly_runs": [],
        "weekly_run_skips": [],
        "messages": [],
        "message_reactions": [],
        "push_subscriptions": [],
        "notification_preferences": [],
    }


def with_chat(dump: dict | None = None) -> dict:
    """Ajoute un message et une réaction, pour les tables du chat."""
    dump = dump or make_dump()
    dump["messages"] = [{"id": "m1", "user_number": 1, "body": "Salut"}]
    dump["message_reactions"] = [
        {"message_id": "m1", "user_number": 2, "reaction": "laugh"}
    ]
    return dump


def with_history(dump: dict | None = None) -> dict:
    """Ajoute une sortie déclarée pour la semaine du dump."""
    dump = dump or make_dump()
    dump["weekly_runs"] = [
        {
            "week_key": "2026-10-21",
            "user_number": 1,
            "parcours_id": "p1",
            "parcours_name": "Boucle",
            "source": "manual",
            "distance_km": 8.4,
            "elevation_gain_m": 120,
            "declared_at": "2026-10-21T18:00:00Z",
        }
    ]
    return dump


class PaginationTest(unittest.TestCase):
    def test_lit_toutes_les_pages(self):
        pages = {
            0: page(backup.PAGE_SIZE, "a"),
            backup.PAGE_SIZE: page(backup.PAGE_SIZE, "b"),
            2 * backup.PAGE_SIZE: page(150, "c"),
        }
        calls = []

        def fake_curl(method, path, body_file=None):
            offset = int(path.rsplit("offset=", 1)[1])
            calls.append(offset)
            return json.dumps(pages.get(offset, [])).encode()

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            rows = backup.api_get("test")

        self.assertEqual(len(rows), 2 * backup.PAGE_SIZE + 150)
        self.assertEqual(calls, [0, backup.PAGE_SIZE, 2 * backup.PAGE_SIZE])

    def test_multiple_exact_du_plafond(self):
        pages = {0: page(backup.PAGE_SIZE, "a"), backup.PAGE_SIZE: []}
        calls = []

        def fake_curl(method, path, body_file=None):
            offset = int(path.rsplit("offset=", 1)[1])
            calls.append(offset)
            return json.dumps(pages.get(offset, [])).encode()

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            rows = backup.api_get("test")

        self.assertEqual(len(rows), backup.PAGE_SIZE)
        self.assertEqual(calls, [0, backup.PAGE_SIZE])

    def test_table_vide(self):
        with mock.patch.object(backup, "curl", return_value=b"[]"):
            self.assertEqual(backup.api_get("test"), [])


class ValidationTest(unittest.TestCase):
    def test_fichier_valide(self):
        counts = backup.validate_dump(make_dump())
        self.assertEqual(counts["user_profiles"], 2)
        self.assertEqual(counts["attendances"], 1)

    def test_table_absente(self):
        dump = make_dump()
        del dump["attendances"]
        with self.assertRaisesRegex(ValueError, "table absente"):
            backup.validate_dump(dump)

    def test_profils_vides_refuses(self):
        dump = {table: [] for table in backup.TABLES}
        with self.assertRaisesRegex(ValueError, "user_profiles est vide"):
            backup.validate_dump(dump)

    def test_profils_vides_avec_option(self):
        dump = {table: [] for table in backup.TABLES}
        counts = backup.validate_dump(dump, allow_empty=True)
        self.assertEqual(counts, {table: 0 for table in backup.TABLES})

    def test_presence_orpheline(self):
        dump = make_dump()
        dump["attendances"][0]["user_number"] = 99
        with self.assertRaisesRegex(ValueError, "absent de user_profiles"):
            backup.validate_dump(dump)

    def test_vote_orphelin(self):
        dump = make_dump()
        dump["participations"][0]["parcours_id"] = "inconnu"
        with self.assertRaisesRegex(ValueError, "absent de parcours"):
            backup.validate_dump(dump)

    def test_user_number_en_double(self):
        dump = make_dump()
        dump["user_profiles"][1]["user_number"] = 1
        with self.assertRaisesRegex(ValueError, "en double"):
            backup.validate_dump(dump)

    def test_meta_incoherente(self):
        dump = make_dump()
        dump["_meta"] = {"counts": {"user_profiles": 99}}
        with self.assertRaisesRegex(ValueError, "_meta annonce"):
            backup.validate_dump(dump)

    def test_statut_invalide(self):
        dump = make_dump()
        dump["attendances"][0]["status"] = "peut-etre"
        with self.assertRaisesRegex(ValueError, "statut invalide"):
            backup.validate_dump(dump)

    def test_vote_sans_presence_going(self):
        dump = make_dump()
        dump["attendances"][0]["status"] = "skip"
        with self.assertRaisesRegex(ValueError, "sans présence « going »"):
            backup.validate_dump(dump)

    def test_vote_sans_aucune_presence(self):
        dump = make_dump()
        dump["attendances"] = []
        with self.assertRaisesRegex(ValueError, "sans présence « going »"):
            backup.validate_dump(dump)

    def test_reaction_sans_id_acceptee(self):
        counts = backup.validate_dump(with_chat())
        self.assertEqual(counts["message_reactions"], 1)

    def test_reaction_en_double(self):
        dump = with_chat()
        dump["message_reactions"].append(
            {"message_id": "m1", "user_number": 2, "reaction": "like"}
        )
        with self.assertRaisesRegex(ValueError, "en double"):
            backup.validate_dump(dump)

    def test_reaction_inconnue(self):
        dump = with_chat()
        dump["message_reactions"][0]["reaction"] = "smile"
        with self.assertRaisesRegex(ValueError, "réaction inconnue"):
            backup.validate_dump(dump)

    def test_reaction_sans_message(self):
        dump = with_chat()
        dump["message_reactions"][0]["message_id"] = "inconnu"
        with self.assertRaisesRegex(ValueError, "absent de messages"):
            backup.validate_dump(dump)

    def test_reponse_a_un_message_existant(self):
        dump = with_chat()
        dump["messages"].append(
            {
                "id": "m2",
                "user_number": 2,
                "body": "Réponse",
                "reply_to_id": "m1",
                "reply_to_body": "Salut",
                "reply_to_user_number": 1,
            }
        )

        counts = backup.validate_dump(dump)
        self.assertEqual(counts["messages"], 2)

    def test_reponse_a_un_message_absent(self):
        dump = with_chat()
        dump["messages"][0]["reply_to_id"] = "inconnu"
        dump["messages"][0]["reply_to_body"] = "Texte conservé"
        with self.assertRaisesRegex(
            ValueError, "reply_to_id inconnu absent de messages"
        ):
            backup.validate_dump(dump)

    def test_reponse_a_un_auteur_absent(self):
        dump = with_chat()
        dump["messages"][0]["reply_to_body"] = "Texte conservé"
        dump["messages"][0]["reply_to_user_number"] = 99
        with self.assertRaisesRegex(
            ValueError, "reply_to_user_number 99 absent"
        ):
            backup.validate_dump(dump)

    def test_reponse_trop_longue(self):
        dump = with_chat()
        dump["messages"][0]["reply_to_body"] = "a" * 501
        with self.assertRaisesRegex(ValueError, "reply_to_body hors bornes"):
            backup.validate_dump(dump)

    def test_historique_valide(self):
        counts = backup.validate_dump(with_history())
        self.assertEqual(counts["weekly_runs"], 1)

    def test_ancien_dump_sans_historique(self):
        # Un dump de format 2 n'a pas la table : il doit rester restaurable,
        # avec un historique vide.
        dump = make_dump()
        del dump["weekly_runs"]
        counts = backup.validate_dump(dump)
        self.assertEqual(counts["weekly_runs"], 0)

    def test_ancienne_meta_sans_historique(self):
        dump = make_dump()
        del dump["weekly_runs"]
        dump["_meta"] = {
            "format": 2,
            "counts": {
                table: len(dump[table])
                for table in backup.TABLES
                if table != "weekly_runs"
            },
        }
        self.assertEqual(backup.validate_dump(dump)["weekly_runs"], 0)

    def test_historique_sans_parcours(self):
        dump = with_history()
        dump["weekly_runs"][0]["parcours_id"] = "inconnu"
        with self.assertRaisesRegex(ValueError, "absent de parcours"):
            backup.validate_dump(dump)

    def test_historique_personne_inconnue(self):
        dump = with_history()
        dump["weekly_runs"][0]["user_number"] = 99
        with self.assertRaisesRegex(ValueError, "user_number 99 absent"):
            backup.validate_dump(dump)

    def test_historique_deux_personnes_la_meme_semaine(self):
        # Le groupe ne fait pas toujours le même parcours : une ligne par
        # personne et par mercredi.
        dump = with_history()
        dump["weekly_runs"].append(
            {
                **dump["weekly_runs"][0],
                "user_number": 2,
                "parcours_id": None,
                "parcours_name": "Boucle du parc",
                "distance_km": None,
                "elevation_gain_m": None,
            }
        )
        self.assertEqual(backup.validate_dump(dump)["weekly_runs"], 2)

    def test_historique_doublon_refuse(self):
        dump = with_history()
        dump["weekly_runs"].append(dict(dump["weekly_runs"][0]))
        with self.assertRaisesRegex(ValueError, "en double"):
            backup.validate_dump(dump)

    def test_historique_source_inconnue(self):
        dump = with_history()
        dump["weekly_runs"][0]["source"] = "montre"
        with self.assertRaisesRegex(ValueError, "source inconnue"):
            backup.validate_dump(dump)

    def test_historique_source_health_refusee(self):
        # `health` n'existe plus dans le CHECK : un dump de format 5 qui en
        # contient serait refusé par la base au milieu de la restauration.
        dump = with_history()
        dump["weekly_runs"][0]["source"] = "health"
        with self.assertRaisesRegex(ValueError, "source inconnue"):
            backup.validate_dump(dump)

    def test_historique_distance_negative(self):
        dump = with_history()
        dump["weekly_runs"][0]["distance_km"] = -1
        with self.assertRaisesRegex(ValueError, "distance_km négatif"):
            backup.validate_dump(dump)

    def test_historique_sans_nom(self):
        dump = with_history()
        dump["weekly_runs"][0]["parcours_name"] = ""
        with self.assertRaisesRegex(ValueError, "parcours_name manquant"):
            backup.validate_dump(dump)

    def test_skip_valide(self):
        dump = make_dump()
        dump["weekly_run_skips"] = [
            {"week_key": "2026-10-21", "user_number": 1}
        ]
        self.assertEqual(backup.validate_dump(dump)["weekly_run_skips"], 1)

    def test_ancien_dump_sans_skip(self):
        # Un dump de format 3 (avant « je n'ai pas couru ») n'a pas la table :
        # il doit rester restaurable, avec des réponses vides.
        dump = make_dump()
        del dump["weekly_run_skips"]
        dump["_meta"] = {
            "format": 3,
            "counts": {
                table: len(dump[table])
                for table in backup.TABLES
                if table != "weekly_run_skips"
            },
        }
        self.assertEqual(backup.validate_dump(dump)["weekly_run_skips"], 0)

    def test_skip_personne_inconnue(self):
        dump = make_dump()
        dump["weekly_run_skips"] = [
            {"week_key": "2026-10-21", "user_number": 99}
        ]
        with self.assertRaisesRegex(ValueError, "user_number 99 absent"):
            backup.validate_dump(dump)

    def test_skip_sans_semaine(self):
        dump = make_dump()
        dump["weekly_run_skips"] = [{"user_number": 1}]
        # Le contrôle générique des clés passe avant la validation métier.
        with self.assertRaisesRegex(ValueError, "ligne sans week_key"):
            backup.validate_dump(dump)

    def test_skip_doublon_refuse(self):
        dump = make_dump()
        dump["weekly_run_skips"] = [
            {"week_key": "2026-10-21", "user_number": 1},
            {"week_key": "2026-10-21", "user_number": 1},
        ]
        with self.assertRaisesRegex(ValueError, "en double"):
            backup.validate_dump(dump)

    def test_skip_et_sortie_refuses_ensemble(self):
        # La base ignore la réponse quand une sortie existe : la restauration
        # retrouverait moins de lignes que le fichier n'en annonce.
        dump = with_history()
        dump["weekly_run_skips"] = [
            {"week_key": "2026-10-21", "user_number": 1}
        ]
        with self.assertRaisesRegex(ValueError, "sortie et « je n'ai pas couru »"):
            backup.validate_dump(dump)

    def test_chaque_table_a_son_tri_et_sa_cle(self):
        self.assertEqual(set(backup.TABLE_ORDER), set(backup.TABLES))
        self.assertEqual(set(backup.TABLE_KEYS), set(backup.TABLES))

    def test_dump_format_5_ignore_la_montre(self):
        # Le format 5 (tâche 37) contenait `device_links` et
        # `import_proposals`, deux tables supprimées avec le lien montre. Un
        # ancien dump reste restaurable : ces tables sont ignorées, pas
        # restaurées, puisque le schéma ne les connaît plus.
        dump = make_dump()
        dump["device_links"] = [
            {"id": "l1", "user_number": 1, "token_hash": "a" * 64}
        ]
        dump["import_proposals"] = [
            {"id": "prop-1", "user_number": 1, "status": "pending"}
        ]
        dump["_meta"] = {
            "format": 5,
            "counts": {
                **{t: len(dump[t]) for t in backup.TABLES},
                "device_links": 1,
                "import_proposals": 1,
            },
        }

        counts = backup.validate_dump(dump)
        self.assertEqual(counts["weekly_runs"], 0)
        self.assertNotIn("device_links", counts)
        self.assertNotIn("import_proposals", counts)

    def test_tables_montre_retirees(self):
        self.assertNotIn("device_links", backup.TABLES)
        self.assertNotIn("import_proposals", backup.TABLES)


class DeleteTest(unittest.TestCase):
    def test_filtre_sans_id(self):
        calls = []

        def fake_curl(method, path, body_file=None):
            calls.append((method, path))
            return b""

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            backup.api_delete_all("notification_preferences")

        self.assertEqual(
            calls,
            [("DELETE", "/notification_preferences?user_number=not.is.null")],
        )

    def test_filtre_historique_sans_id(self):
        calls = []

        def fake_curl(method, path, body_file=None):
            calls.append((method, path))
            return b""

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            backup.api_delete_all("weekly_runs")

        self.assertEqual(
            calls,
            [("DELETE", "/weekly_runs?week_key=not.is.null")],
        )

    def test_tri_composite_de_l_historique(self):
        paths = []

        def fake_curl(method, path, body_file=None):
            paths.append(path)
            return b"[]"

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            backup.api_get("weekly_runs")

        self.assertIn("order=week_key.asc,user_number.asc", paths[0])

    def test_tri_composite_des_reactions(self):
        paths = []

        def fake_curl(method, path, body_file=None):
            paths.append(path)
            return b"[]"

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            backup.api_get("message_reactions")

        self.assertIn(
            "order=message_id.asc,user_number.asc", paths[0]
        )

    def test_tri_chronologique_des_messages(self):
        # Une réponse cite un message forcément plus ancien : réinsérer dans
        # l'ordre de `created_at` évite une violation de clé étrangère.
        paths = []

        def fake_curl(method, path, body_file=None):
            paths.append(path)
            return b"[]"

        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            backup.api_get("messages")

        self.assertIn("order=created_at.asc,id.asc", paths[0])


class SequenceTest(unittest.TestCase):
    def test_sql_setval(self):
        self.assertEqual(
            backup.sequence_sql(11),
            "SELECT setval('user_number_seq', 12, false);",
        )

    def test_sql_setval_base_vide(self):
        self.assertEqual(
            backup.sequence_sql(0),
            "SELECT setval('user_number_seq', 1, false);",
        )


class GeneratedColumnTest(unittest.TestCase):
    def test_post_retire_la_colonne_generee(self):
        captured = {}

        def fake_curl(method, path, body_file=None):
            captured["body"] = json.loads(
                Path(body_file).read_text(encoding="utf-8")
            )
            return b""

        row = {
            "week_key": "2026-10-21",
            "user_number": 1,
            "has_trace": True,
        }
        with mock.patch.object(backup, "curl", side_effect=fake_curl):
            backup.api_post("weekly_runs", row)

        self.assertNotIn("has_trace", captured["body"])
        self.assertEqual(captured["body"]["week_key"], "2026-10-21")

    def test_toutes_les_colonnes_generees_sont_exclues(self):
        # Garde-fou : une future colonne `GENERATED ALWAYS` dans schema.sql
        # doit être ajoutée à TABLE_READ_ONLY_COLUMNS, sinon le restore casse
        # au milieu de la réinsertion.
        sql = (backup.ROOT / "schema.sql").read_text(encoding="utf-8")
        table = None
        generated = set()

        for line in sql.splitlines():
            created = re.match(
                r"\s*CREATE TABLE(?:\s+IF NOT EXISTS)?\s+([a-z_]+)",
                line,
                re.IGNORECASE,
            )
            if created:
                table = created.group(1)
                continue
            if re.match(r"\s*\);", line):
                table = None
                continue
            column = re.match(
                r"\s*([a-z_]+)\s+.*GENERATED ALWAYS",
                line,
                re.IGNORECASE,
            )
            if column and table:
                generated.add((table, column.group(1)))

        expected = {
            (table, column)
            for table, columns in backup.TABLE_READ_ONLY_COLUMNS.items()
            for column in columns
        }
        self.assertEqual(generated, expected)


class CompareTest(unittest.TestCase):
    def test_contenu_identique(self):
        rows = [{"week_key": "w", "user_number": 1, "distance_km": 8.4}]
        self.assertIsNone(backup.compare_table("weekly_runs", rows, list(rows)))

    def test_valeur_differente(self):
        expected = [
            {"week_key": "w", "user_number": 1, "distance_km": 8.4}
        ]
        actual = [
            {"week_key": "w", "user_number": 1, "distance_km": 8.5}
        ]
        problem = backup.compare_table("weekly_runs", expected, actual)
        self.assertIn("contenu différent", problem)
        self.assertIn("distance_km", problem)
        # Le message ne recopie pas les données personnelles.
        self.assertNotIn("8.4", problem)
        self.assertNotIn("8.5", problem)

    def test_ligne_manquante(self):
        expected = [
            {"week_key": "w", "user_number": 1, "distance_km": 8.4}
        ]
        problem = backup.compare_table("weekly_runs", expected, [])
        self.assertIn("absente", problem)

    def test_ligne_en_trop(self):
        actual = [
            {"week_key": "w", "user_number": 1, "distance_km": 8.4}
        ]
        problem = backup.compare_table("weekly_runs", [], actual)
        self.assertIn("en trop", problem)

    def test_colonne_generee_ignoree(self):
        expected = [
            {
                "week_key": "w",
                "user_number": 1,
                "points": [],
                "has_trace": False,
            }
        ]
        actual = [
            {
                "week_key": "w",
                "user_number": 1,
                "points": [],
                "has_trace": True,
            }
        ]
        self.assertIsNone(backup.compare_table("weekly_runs", expected, actual))


class SequenceAutoTest(unittest.TestCase):
    def test_ref_projet(self):
        with mock.patch.dict(
            os.environ,
            {
                "VITE_SUPABASE_URL": (
                    "https://lhotfhhatcxuhoazgtns.supabase.co"
                )
            },
        ):
            self.assertEqual(
                backup.project_ref(), "lhotfhhatcxuhoazgtns"
            )

    def test_sans_token_reste_manuel(self):
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("SUPABASE_ACCESS_TOKEN", None)
            with mock.patch.object(backup, "management_sql") as sql:
                self.assertFalse(backup.advance_sequence(5))
                sql.assert_not_called()

    def test_avec_token_ajuste_la_sequence(self):
        with mock.patch.dict(
            os.environ, {"SUPABASE_ACCESS_TOKEN": "pat"}
        ):
            with mock.patch.object(backup, "management_sql") as sql:
                self.assertTrue(backup.advance_sequence(5))
                sql.assert_called_once_with(
                    "SELECT setval('user_number_seq', 6, false);"
                )

    def test_echec_management_reste_manuel(self):
        with mock.patch.dict(
            os.environ, {"SUPABASE_ACCESS_TOKEN": "pat"}
        ):
            with mock.patch.object(
                backup, "management_sql", side_effect=RuntimeError("403")
            ):
                with redirect_stdout(io.StringIO()) as out:
                    self.assertFalse(backup.advance_sequence(5))
                self.assertIn("non ajustée", out.getvalue())

    def test_le_pat_ne_passe_pas_en_argument(self):
        seen = {}

        def fake_run(cmd, capture_output):
            header = next(arg for arg in cmd if arg.startswith("@"))[1:]
            seen["cmd"] = cmd
            seen["header"] = Path(header).read_text(encoding="utf-8")
            return mock.Mock(returncode=0, stdout=b"[]", stderr=b"")

        with mock.patch.dict(
            os.environ,
            {
                "SUPABASE_ACCESS_TOKEN": "secret-pat",
                "VITE_SUPABASE_URL": "https://abc.supabase.co",
            },
        ):
            with mock.patch.object(
                backup.subprocess, "run", side_effect=fake_run
            ):
                backup.management_sql("SELECT 1;")

        self.assertNotIn("secret-pat", " ".join(seen["cmd"]))
        self.assertIn("secret-pat", seen["header"])


class EnvTest(unittest.TestCase):
    def test_env_prime_sur_le_shell(self):
        with tempfile.TemporaryDirectory() as tmp:
            env_file = Path(tmp) / ".env"
            env_file.write_text("HAPPYRUNNERS_TEST_VAR=file\n")

            with mock.patch.dict(
                os.environ, {"HAPPYRUNNERS_TEST_VAR": "shell"}
            ):
                with redirect_stdout(io.StringIO()) as out:
                    backup.load_env(env_file)

                self.assertEqual(
                    os.environ["HAPPYRUNNERS_TEST_VAR"], "file"
                )
                self.assertIn("remplacée", out.getvalue())

    def test_fichier_absent(self):
        with self.assertRaises(SystemExit):
            backup.load_env(Path("/inexistant/.env"))


class ListTest(unittest.TestCase):
    def test_liste_ignore_meta(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            dump = make_dump()
            dump["_meta"] = {
                "format": backup.FORMAT_VERSION,
                "saved_at": "2026-10-20T00:00:00",
                "source": "https://exemple.supabase.co",
                "counts": {t: len(dump[t]) for t in backup.TABLES},
            }
            name = "happyrunners-2026-10-20_000000.json"
            (folder / name).write_text(json.dumps(dump), encoding="utf-8")

            with mock.patch.object(backup, "BACKUP_DIR", folder):
                with redirect_stdout(io.StringIO()) as out:
                    backup.cmd_list()

            # 2 profils + 1 parcours + 1 présence + 1 vote = 5.
            # Sans le filtrage, _meta ajouterait ses 4 clés.
            self.assertIn("5 lignes", out.getvalue())


class RestoreFailureTest(unittest.TestCase):
    def test_echec_indique_le_point_de_retour(self):
        dump = make_dump()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "dump.json"
            path.write_text(json.dumps(dump), encoding="utf-8")
            pre = Path(tmp) / "pre.json"

            with mock.patch.object(
                backup,
                "api_base",
                return_value="https://abc.supabase.co",
            ):
                with mock.patch.object(
                    backup, "do_save", return_value=pre
                ):
                    with mock.patch.object(backup, "api_delete_all"):
                        with mock.patch.object(
                            backup,
                            "api_post",
                            side_effect=RuntimeError("boom"),
                        ):
                            with mock.patch(
                                "builtins.input", return_value="OUI"
                            ):
                                with redirect_stdout(io.StringIO()):
                                    with redirect_stderr(
                                        io.StringIO()
                                    ) as err:
                                        with self.assertRaises(
                                            SystemExit
                                        ) as exc:
                                            backup.cmd_restore(
                                                str(path), False, False
                                            )

        self.assertEqual(exc.exception.code, 1)
        output = err.getvalue()
        self.assertIn("boom", output)
        self.assertIn("Sauvegarde préalable", output)
        self.assertIn(str(pre), output)


class VerifyTest(unittest.TestCase):
    def _write(self, dump: dict, folder: str) -> Path:
        path = Path(folder) / "dump.json"
        path.write_text(json.dumps(dump), encoding="utf-8")
        return path

    def test_fichier_conforme(self):
        dump = make_dump()
        with tempfile.TemporaryDirectory() as tmp:
            path = self._write(dump, tmp)
            with mock.patch.dict(
                os.environ,
                {"VITE_SUPABASE_URL": "https://abc.supabase.co"},
            ):
                with mock.patch.object(
                    backup,
                    "api_get",
                    side_effect=lambda table: dump[table],
                ):
                    with redirect_stdout(io.StringIO()) as out:
                        backup.cmd_verify(str(path))

        self.assertIn("correspond à la base", out.getvalue())

    def test_divergence_refusee(self):
        dump = make_dump()

        def fake_get(table):
            if table == "messages":
                return [
                    {"id": "m1", "user_number": 1, "body": "autre"}
                ]
            return dump[table]

        with tempfile.TemporaryDirectory() as tmp:
            path = self._write(dump, tmp)
            with mock.patch.dict(
                os.environ,
                {"VITE_SUPABASE_URL": "https://abc.supabase.co"},
            ):
                with mock.patch.object(
                    backup, "api_get", side_effect=fake_get
                ):
                    with redirect_stdout(io.StringIO()):
                        with redirect_stderr(io.StringIO()) as err:
                            with self.assertRaises(SystemExit) as exc:
                                backup.cmd_verify(str(path))

        self.assertEqual(exc.exception.code, 1)
        self.assertIn("ne correspond pas", err.getvalue())


class ParserTest(unittest.TestCase):
    def test_env_apres_la_sous_commande(self):
        args = backup.build_parser().parse_args(
            ["save", "--env", ".env.test"]
        )
        self.assertEqual(args.cmd, "save")
        self.assertEqual(args.env, ".env.test")

    def test_restore_dry_run(self):
        args = backup.build_parser().parse_args(
            ["restore", "f.json", "--dry-run"]
        )
        self.assertEqual(args.file, "f.json")
        self.assertTrue(args.dry_run)
        self.assertFalse(args.allow_empty)


if __name__ == "__main__":
    unittest.main()
