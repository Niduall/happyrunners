#!/usr/bin/env python3
"""
HappyRunners — export / restauration de la base.

Ne dépend que de la bibliothèque standard Python et de curl.

    python3 backup.py save [--env .env]
    python3 backup.py list
    python3 backup.py verify <fichier> [--env .env]
    python3 backup.py restore <fichier> [--env .env] [--dry-run] [--allow-empty]

Le fichier d'environnement par défaut est `.env`. `--env .env.test` cible une
autre base (par exemple le projet de test).

ATTENTION — restore REMPLACE le contenu des tables. Il prend automatiquement
une sauvegarde de l'état courant avant de supprimer quoi que ce soit, puis
compare le contenu relu au fichier (pas seulement les comptes). En cas
d'échec, il indique la sauvegarde préalable et la commande pour revenir en
arrière.

ATTENTION — la séquence `user_number_seq` n'est pas accessible via l'API REST.
Si `SUPABASE_ACCESS_TOKEN` est défini (PAT Supabase), le script l'ajuste via
l'API Management et se termine normalement. Sinon, il affiche la commande SQL
à exécuter et sort avec le code 2 : tant qu'elle n'est pas passée, la
restauration est INCOMPLÈTE.

ATTENTION — ces fichiers contiennent les noms et les votes de tes collègues.
Ils ne sont pas versionnés (voir .gitignore) et ne doivent pas circuler.
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
BACKUP_DIR = ROOT / "backups"

# Taille d'une page PostgREST. Le plafond par défaut de Supabase est 1000 :
# sans pagination, une table plus grande serait exportée tronquée en silence.
PAGE_SIZE = 1000
FORMAT_VERSION = 6

# L'ordre compte à la restauration :
# participations référence parcours, qui référence user_profiles ; les
# réactions référencent messages, qui référence user_profiles.
TABLES = [
    "user_profiles",
    "parcours",
    "attendances",
    "participations",
    "weekly_runs",
    "weekly_run_skips",
    "messages",
    "message_reactions",
    "push_subscriptions",
    "notification_preferences",
]

# Colonne(s) de tri par table. Un tri explicite rend la pagination stable :
# sans lui, PostgREST peut renvoyer deux fois la même ligne entre deux pages.
# `message_reactions` et `notification_preferences` n'ont pas de colonne `id`.
TABLE_ORDER = {
    "user_profiles": "id.asc",
    "parcours": "id.asc",
    "attendances": "id.asc",
    "participations": "id.asc",
    "weekly_runs": "week_key.asc,user_number.asc",
    "weekly_run_skips": "week_key.asc,user_number.asc",
    "messages": "created_at.asc,id.asc",
    "message_reactions": "message_id.asc,user_number.asc",
    "push_subscriptions": "id.asc",
    "notification_preferences": "user_number.asc",
}

# Colonnes calculées par la base : `select=*` les renvoie, mais un INSERT qui
# les contient est refusé (`428C9`, « cannot insert a non-DEFAULT value »).
# Elles sont retirées avant réécriture. `test_backup.py` vérifie que cette
# liste couvre tous les `GENERATED ALWAYS` de `schema.sql`.
TABLE_READ_ONLY_COLUMNS = {
    "weekly_runs": {"has_trace"},
}

# Colonne(s) qui identifient une ligne : sert à refuser un doublon avant de
# supprimer quoi que ce soit. Deux tables ont une clé primaire composite.
TABLE_KEYS = {
    "user_profiles": ("id",),
    "parcours": ("id",),
    "attendances": ("id",),
    "participations": ("id",),
    "weekly_runs": ("week_key", "user_number"),
    "weekly_run_skips": ("week_key", "user_number"),
    "messages": ("id",),
    "message_reactions": ("message_id", "user_number"),
    "push_subscriptions": ("id",),
    "notification_preferences": ("user_number",),
}

# Clés de réaction acceptées par le CHECK de `message_reactions`.
REACTIONS = ("like", "love", "laugh", "run", "fire")

# Libellés courts de `cmd_list` : `t[:4]` faisait collision entre `messages`
# et `message_reactions`.
SHORT_LABELS = {
    "user_profiles": "profil",
    "parcours": "parc",
    "attendances": "pres",
    "participations": "votes",
    "weekly_runs": "hist",
    "weekly_run_skips": "skip",
    "messages": "msg",
    "message_reactions": "react",
    "push_subscriptions": "push",
    "notification_preferences": "prefs",
}

# Filtre « toutes les lignes » pour la suppression. PostgREST n'a pas de
# DELETE sans filtre : on utilise une condition toujours vraie. Les tables
# sans `id` ne peuvent pas réutiliser le filtre des autres.
NEVER_UUID = "00000000-0000-0000-0000-000000000000"
TABLE_DELETE_FILTER = {
    table: f"id=neq.{NEVER_UUID}" for table in TABLES
}
TABLE_DELETE_FILTER["message_reactions"] = "message_id=not.is.null"
TABLE_DELETE_FILTER["notification_preferences"] = "user_number=not.is.null"
TABLE_DELETE_FILTER["weekly_runs"] = "week_key=not.is.null"
TABLE_DELETE_FILTER["weekly_run_skips"] = "week_key=not.is.null"


def die(msg: str) -> None:
    # Vider stdout avant stderr : sinon, dans un pipe, le message d'erreur
    # peut s'afficher au milieu d'une ligne de progression encore bufferisée.
    sys.stdout.flush()
    print(f"x {msg}", file=sys.stderr, flush=True)
    raise SystemExit(1)


def incomplete(msg: str) -> None:
    sys.stdout.flush()
    print(f"!  {msg}", file=sys.stderr, flush=True)
    raise SystemExit(2)


def ok(msg: str) -> None:
    print(f"OK {msg}")


def warn(msg: str) -> None:
    print(f"!  {msg}")


def load_env(env_file: Path) -> None:
    """Lit le fichier d'environnement.

    Contrairement à l'ancienne version, le fichier est PRIORITAIRE sur le
    shell : un `VITE_SUPABASE_URL` resté exporté ne peut plus détourner une
    sauvegarde ou une restauration vers une autre base sans le dire.
    """
    if not env_file.exists():
        die(f"fichier d'environnement introuvable : {env_file}")

    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key in os.environ and os.environ[key] != value:
            warn(f"{key} : valeur du shell remplacée par {env_file.name}")
        os.environ[key] = value


def api_base() -> str:
    """URL du projet, sans slash final ni suffixe `/rest/v1` en trop."""
    base = os.environ["VITE_SUPABASE_URL"].rstrip("/")
    if base.endswith("/rest/v1"):
        base = base[: -len("/rest/v1")]
    return base


def curl(method: str, path: str, body_file: Path | None = None) -> bytes:
    """Appelle l'API REST via curl.

    curl et non urllib : le Python installe par python.org n'a pas de bundle
    de certificats CA, et urllib echoue alors que curl reussit.
    """
    cmd = [
        "curl", "-sS", "--fail-with-body", "--max-time", "60",
        "-X", method,
        "-H", "apikey: " + os.environ["VITE_SUPABASE_ANON_KEY"],
        "-H", "Authorization: Bearer " + os.environ["VITE_SUPABASE_ANON_KEY"],
        "-H", "Content-Type: application/json",
        "-H", "Prefer: return=minimal",
    ]
    if body_file:
        cmd += ["--data-binary", "@" + str(body_file)]
    cmd.append(api_base() + "/rest/v1" + path)

    proc = subprocess.run(cmd, capture_output=True)
    if proc.returncode != 0:
        detail = proc.stderr.decode()[:300] or proc.stdout.decode()[:300]
        die(f"{method} {path} a echoue : {detail}")
    return proc.stdout


def api_get_page(table: str, offset: int) -> list:
    order = TABLE_ORDER.get(table, "id.asc")
    path = (
        f"/{table}?select=*&order={order}"
        f"&limit={PAGE_SIZE}&offset={offset}"
    )
    return json.loads(curl("GET", path))


def api_get(table: str) -> list:
    """Lit toute une table, page par page.

    Le tri explicite (`TABLE_ORDER`) rend la pagination stable : sans ordre,
    PostgREST peut renvoyer les mêmes lignes deux fois entre deux pages.
    """
    rows: list = []
    offset = 0
    while True:
        page = api_get_page(table, offset)
        if not isinstance(page, list):
            die(f"{table} : réponse inattendue de l'API")
        rows.extend(page)
        if len(page) < PAGE_SIZE:
            return rows
        offset += PAGE_SIZE


def api_post(table: str, row: dict) -> None:
    readonly = TABLE_READ_ONLY_COLUMNS.get(table, set())
    writable = {key: value for key, value in row.items() if key not in readonly}
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as fh:
        json.dump(writable, fh)
        tmp = Path(fh.name)
    try:
        curl("POST", f"/{table}", body_file=tmp)
    finally:
        tmp.unlink(missing_ok=True)


def api_delete_all(table: str) -> None:
    # Filtre qui ne peut exclure aucune vraie ligne : efface toute la table
    # sans avoir à lister les clés. `message_reactions` et
    # `notification_preferences` n'ont pas de colonne `id`.
    curl("DELETE", f"/{table}?{TABLE_DELETE_FILTER[table]}")


def do_save(prefix: str = "happyrunners") -> Path:
    BACKUP_DIR.mkdir(exist_ok=True)
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M%S")
    out = BACKUP_DIR / f"{prefix}-{stamp}.json"

    print(f"Export de {api_base()}")
    dump: dict = {}
    counts: dict[str, int] = {}

    for table in TABLES:
        print(f"  {table:<22}", end="", flush=True)
        rows = api_get(table)
        dump[table] = rows
        counts[table] = len(rows)
        print(f"{len(rows)} lignes")

    dump["_meta"] = {
        "format": FORMAT_VERSION,
        "saved_at": datetime.now().isoformat(timespec="seconds"),
        "source": api_base(),
        "counts": counts,
    }

    out.write_text(json.dumps(dump, ensure_ascii=False))

    # Relecture : détecte une écriture tronquée (disque plein, interruption).
    relu = json.loads(out.read_text(encoding="utf-8"))
    for table in TABLES:
        got = len(relu.get(table, []))
        if got != counts[table]:
            die(f"{table} : {got} lignes relues, {counts[table]} attendues")

    size_kb = out.stat().st_size / 1024
    ok(
        f"{out.name} — {size_kb:.0f} Ko, "
        f"{sum(counts.values())} lignes au total"
    )
    return out


def cmd_list() -> None:
    # Pas besoin de réseau ni de .env : `list` doit fonctionner hors ligne.
    files = sorted(BACKUP_DIR.glob("happyrunners-*.json"), reverse=True)
    if not files:
        warn(f"aucun backup dans {BACKUP_DIR.name}/")
        return

    print(f"Backups ({len(files)})")
    for f in files:
        try:
            dump = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            print(f"  {f.name:<40} illisible")
            continue
        # On ne compte que les tables : `_meta` n'est pas un tableau de lignes.
        total = sum(len(dump.get(t, [])) for t in TABLES)
        detail = " ".join(
            f"{SHORT_LABELS[t]}:{len(dump.get(t, []))}" for t in TABLES
        )
        label = f.stem.replace("happyrunners-", "")
        print(f"  {label:<32} {total:>5} lignes   {detail}")


def validate_dump(dump: dict, allow_empty: bool = False) -> dict[str, int]:
    """Refuse un fichier incomplet AVANT de supprimer quoi que ce soit."""
    if not isinstance(dump, dict):
        raise ValueError("le fichier ne contient pas un objet JSON")

    # Les dumps antérieurs n'ont pas toutes les tables :
    #   - format 2 : pas de `weekly_runs` (historique) ;
    #   - format 3 : pas de `weekly_run_skips` (« je n'ai pas couru ») ;
    #   - format 4 : pas de `device_links` ni `import_proposals` (montre).
    # On les accepte : la table manquante sera simplement vide.
    dump.setdefault("weekly_runs", [])
    dump.setdefault("weekly_run_skips", [])

    # Un dump de format 5 contient en plus `device_links` et
    # `import_proposals`, deux tables supprimées avec le lien montre. On les
    # ignore au lieu de les restaurer : le schéma ne les connaît plus.
    for obsolete in ("device_links", "import_proposals"):
        dump.pop(obsolete, None)

    for table in TABLES:
        if table not in dump:
            raise ValueError(f"table absente : {table}")
        if not isinstance(dump[table], list):
            raise ValueError(f"{table} : ce n'est pas une liste")

    # Identifiants présents et uniques dans chaque table.
    for table in TABLES:
        keys = TABLE_KEYS[table]
        seen = set()
        for row in dump[table]:
            if not isinstance(row, dict):
                raise ValueError(f"{table} : ligne qui n'est pas un objet")
            missing = [key for key in keys if not row.get(key)]
            if missing:
                raise ValueError(
                    f"{table} : ligne sans {', '.join(missing)}"
                )
            ident = tuple(row[key] for key in keys)
            if ident in seen:
                label = ", ".join(
                    f"{key}={value}" for key, value in zip(keys, ident)
                )
                raise ValueError(f"{table} : {label} en double")
            seen.add(ident)

    profiles = dump["user_profiles"]
    if not profiles and not allow_empty:
        raise ValueError(
            "user_profiles est vide : restauration refusée "
            "(--allow-empty pour forcer)"
        )

    users = set()
    for row in profiles:
        number = row.get("user_number")
        if number is None:
            raise ValueError("user_profiles : ligne sans user_number")
        if number in users:
            raise ValueError(f"user_profiles : user_number {number} en double")
        for field in ("first_name", "last_name"):
            if not row.get(field):
                raise ValueError(
                    f"user_profiles : {field} manquant pour {number}"
                )
        users.add(number)

    parcours_ids = {row["id"] for row in dump["parcours"]}

    for row in dump["attendances"]:
        if row.get("user_number") not in users:
            raise ValueError(
                "attendances : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        if not row.get("week_key"):
            raise ValueError("attendances : week_key manquant")
        if row.get("status") not in ("going", "skip"):
            raise ValueError(
                f"attendances : statut invalide {row.get('status')!r}"
            )

    # Un vote n'est valide que si la présence correspondante est « going ».
    # Indispensable depuis les triggers de la tâche 6 : un dump contenant
    # l'ancien orphelin #16 serait refusé par la base au moment du restore.
    going = {
        (row["week_key"], row["user_number"])
        for row in dump["attendances"]
        if row.get("status") == "going"
    }

    for row in dump["participations"]:
        if row.get("user_number") not in users:
            raise ValueError(
                "participations : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        if row.get("parcours_id") not in parcours_ids:
            raise ValueError(
                "participations : parcours_id "
                f"{row.get('parcours_id')} absent de parcours"
            )
        if not row.get("week_key"):
            raise ValueError("participations : week_key manquant")
        if row.get("status") not in ("yes", "no"):
            raise ValueError(
                f"participations : statut invalide {row.get('status')!r}"
            )
        if (row["week_key"], row["user_number"]) not in going:
            raise ValueError(
                "participations : vote sans présence « going » "
                f"(personne {row['user_number']}, semaine {row['week_key']})"
            )

    message_ids = {row["id"] for row in dump["messages"]}

    for row in dump["messages"]:
        if row.get("user_number") not in users:
            raise ValueError(
                "messages : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        if not row.get("body"):
            raise ValueError("messages : corps vide")

        reply_body = row.get("reply_to_body")
        reply_number = row.get("reply_to_user_number")
        reply_id = row.get("reply_to_id")

        if reply_body is not None and not 1 <= len(reply_body) <= 500:
            raise ValueError("messages : reply_to_body hors bornes")
        if reply_number is not None and reply_number not in users:
            raise ValueError(
                "messages : reply_to_user_number "
                f"{reply_number} absent de user_profiles"
            )
        if reply_id and reply_id not in message_ids:
            raise ValueError(
                f"messages : reply_to_id {reply_id} absent de messages"
            )

    for row in dump["message_reactions"]:
        if row.get("message_id") not in message_ids:
            raise ValueError(
                "message_reactions : message_id "
                f"{row.get('message_id')} absent de messages"
            )
        if row.get("user_number") not in users:
            raise ValueError(
                "message_reactions : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        if row.get("reaction") not in REACTIONS:
            raise ValueError(
                f"message_reactions : réaction inconnue {row.get('reaction')!r}"
            )

    for row in dump["push_subscriptions"]:
        if row.get("user_number") not in users:
            raise ValueError(
                "push_subscriptions : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        if not row.get("endpoint"):
            raise ValueError("push_subscriptions : endpoint manquant")

    for row in dump["notification_preferences"]:
        if row.get("user_number") not in users:
            raise ValueError(
                "notification_preferences : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )

    for row in dump["weekly_runs"]:
        if not row.get("week_key"):
            raise ValueError("weekly_runs : week_key manquant")
        if row.get("user_number") not in users:
            raise ValueError(
                "weekly_runs : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        if not row.get("parcours_name"):
            raise ValueError("weekly_runs : parcours_name manquant")
        parcours_id = row.get("parcours_id")
        if parcours_id is not None and parcours_id not in parcours_ids:
            raise ValueError(
                f"weekly_runs : parcours_id {parcours_id} absent de parcours"
            )
        if row.get("source", "manual") not in ("manual", "gpx", "strava"):
            raise ValueError(
                f"weekly_runs : source inconnue {row.get('source')!r}"
            )
        for field in ("distance_km", "elevation_gain_m"):
            value = row.get(field)
            if value is not None and value < 0:
                raise ValueError(
                    f"weekly_runs : {field} négatif ({value})"
                )

    runs = {
        (row["week_key"], row["user_number"]) for row in dump["weekly_runs"]
    }

    for row in dump["weekly_run_skips"]:
        if not row.get("week_key"):
            raise ValueError("weekly_run_skips : week_key manquant")
        if row.get("user_number") not in users:
            raise ValueError(
                "weekly_run_skips : user_number "
                f"{row.get('user_number')} absent de user_profiles"
            )
        # Une sortie et « je n'ai pas couru » ne peuvent pas coexister : la
        # base ignore la réponse, et la restauration ne retrouverait pas ses
        # comptes. Autant refuser le fichier avant de supprimer quoi que ce soit.
        if (row["week_key"], row["user_number"]) in runs:
            raise ValueError(
                "weekly_run_skips : sortie et « je n'ai pas couru » pour "
                f"({row['week_key']}, {row['user_number']})"
            )

    # Un fichier tronqué à l'écriture ou édité à la main se voit ici.
    meta_counts = (dump.get("_meta") or {}).get("counts")
    if meta_counts:
        for table in TABLES:
            # Un dump antérieur ne connaît pas les tables les plus récentes :
            # l'absence de la clé n'est pas une incohérence.
            if table not in meta_counts:
                continue
            announced = meta_counts[table]
            if announced != len(dump[table]):
                raise ValueError(
                    f"{table} : _meta annonce {announced} lignes, "
                    f"le fichier en contient {len(dump[table])}"
                )

    return {table: len(dump[table]) for table in TABLES}


def sequence_sql(max_user: int) -> str:
    return f"SELECT setval('user_number_seq', {max_user + 1}, false);"


def project_ref() -> str:
    """Référence du projet Supabase, déduite de son URL."""
    host = urlparse(api_base()).hostname or ""
    ref = host.split(".")[0]
    if not ref:
        raise RuntimeError(
            "référence du projet introuvable dans VITE_SUPABASE_URL"
        )
    return ref


def management_sql(sql: str) -> None:
    """Exécute une requête SQL via l'API Management (PAT).

    Le PAT n'est jamais passé en argument de commande : curl lit l'en-tête
    depuis un fichier temporaire, supprimé aussitôt.
    """
    token = os.environ.get("SUPABASE_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError("SUPABASE_ACCESS_TOKEN absent")

    with tempfile.NamedTemporaryFile(
        "w", suffix=".hdr", delete=False
    ) as fh:
        fh.write(f"Authorization: Bearer {token}\n")
        header_file = Path(fh.name)

    try:
        cmd = [
            "curl", "-sS", "--fail-with-body", "--max-time", "30",
            "-X", "POST",
            "https://api.supabase.com/v1/projects/"
            f"{project_ref()}/database/query",
            "-H", "@" + str(header_file),
            "-H", "Content-Type: application/json",
            "--data-binary", json.dumps({"query": sql}),
        ]
        proc = subprocess.run(cmd, capture_output=True)
    finally:
        header_file.unlink(missing_ok=True)

    if proc.returncode != 0:
        detail = proc.stderr.decode()[:300] or proc.stdout.decode()[:300]
        raise RuntimeError(f"API Management : {detail}")


def advance_sequence(max_user: int) -> bool:
    """Ajuste `user_number_seq` si un PAT est configuré.

    Sans PAT, on retombe sur la commande SQL manuelle : le script reste
    utilisable sur une machine sans accès à l'API Management.
    """
    if not os.environ.get("SUPABASE_ACCESS_TOKEN", "").strip():
        return False
    try:
        management_sql(sequence_sql(max_user))
    except RuntimeError as exc:
        warn(f"séquence non ajustée automatiquement : {exc}")
        return False
    return True


def without_readonly(table: str, row: dict) -> dict:
    readonly = TABLE_READ_ONLY_COLUMNS.get(table, set())
    return {key: value for key, value in row.items() if key not in readonly}


def rows_by_key(table: str, rows: list) -> dict:
    keys = TABLE_KEYS[table]
    return {
        tuple(row[key] for key in keys): without_readonly(table, row)
        for row in rows
    }


def compare_table(table: str, expected: list, actual: list) -> str | None:
    """Compare le contenu, pas seulement le nombre de lignes.

    Les colonnes calculées sont ignorées : elles ne sont pas restaurées, la
    base les recalcule. Le message ne cite que la clé et les noms de champs,
    jamais le contenu des messages ou des noms.
    """
    want = rows_by_key(table, expected)
    got = rows_by_key(table, actual)

    missing = set(want) - set(got)
    if missing:
        return f"{table} : {len(missing)} ligne(s) absente(s) après restauration"
    extra = set(got) - set(want)
    if extra:
        return f"{table} : {len(extra)} ligne(s) en trop après restauration"

    for ident, row in want.items():
        restored = got[ident]
        if restored != row:
            fields = sorted(
                key
                for key in set(row) | set(restored)
                if row.get(key) != restored.get(key)
            )
            label = ", ".join(
                f"{key}={value}"
                for key, value in zip(TABLE_KEYS[table], ident)
            )
            return (
                f"{table} : contenu différent pour {label} "
                f"({', '.join(fields)})"
            )
    return None


class RestoreError(Exception):
    """Le contenu relu ne correspond pas au fichier restauré."""


def print_recovery(pre: Path) -> None:
    """Indique quoi faire quand une restauration s'arrête en cours de route."""
    sys.stdout.flush()
    print(
        f"  La base peut être partielle. Sauvegarde préalable : {pre}",
        file=sys.stderr,
    )
    print("  Pour revenir en arrière :", file=sys.stderr)
    print(
        f"    python3 backup.py restore {pre} "
        "--env <même fichier d'environnement>",
        file=sys.stderr,
    )


def cmd_verify(path: str) -> None:
    """Compare un fichier à la base, sans rien écrire.

    Sert à contrôler un artefact téléchargé avant de s'en servir : un dump
    ancien ou tronqué est signalé table par table.
    """
    src = Path(path)
    if not src.exists():
        die(f"fichier introuvable : {path}")

    try:
        dump = json.loads(src.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        die(f"JSON invalide ({exc.lineno}:{exc.colno}) : {exc.msg}")

    try:
        counts = validate_dump(dump)
    except ValueError as exc:
        die(f"fichier refusé : {exc}")

    print(f"Vérification de {src.name}")
    print(f"Base cible : {api_base()}")

    problems = 0
    for table in TABLES:
        actual = api_get(table)
        problem = compare_table(table, dump[table], actual)
        if problem:
            print(f"x {problem}", file=sys.stderr)
            problems += 1
        else:
            print(f"OK {table:<22} {counts[table]} lignes")

    if problems:
        die(f"{problems} table(s) différente(s) — le fichier ne correspond pas")
    ok("le fichier correspond à la base")


def cmd_restore(path: str, dry_run: bool, allow_empty: bool) -> None:
    src = Path(path)
    if not src.exists():
        die(f"fichier introuvable : {path}")

    try:
        dump = json.loads(src.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        die(f"JSON invalide ({exc.lineno}:{exc.colno}) : {exc.msg}")

    try:
        counts = validate_dump(dump, allow_empty=allow_empty)
    except ValueError as exc:
        die(f"fichier refusé : {exc}")

    print(f"Restauration depuis {src.name}")
    print(f"Base cible : {api_base()}")
    for table in TABLES:
        print(f"  {table:<22} {counts[table]} lignes")
    print(f"  suppression     {' → '.join(reversed(TABLES))}")
    print(f"  réinsertion     {' → '.join(TABLES)}")

    if dry_run:
        ok("dry-run — aucune écriture effectuée")
        return

    warn(f"REMPLACE le contenu de : {', '.join(TABLES)}")
    answer = input("Écrire par-dessus les données actuelles ? tapez OUI : ")
    if answer.strip() != "OUI":
        die("annulé")

    # Point de retour AVANT toute suppression.
    pre = do_save(prefix="happyrunners-pre-restore")
    ok(f"sauvegarde préalable : {pre.name}")

    # Ordre inverse : évite de déclencher les cascades de clés étrangères.
    try:
        for table in reversed(TABLES):
            print(f"  suppression {table:<22}", end="", flush=True)
            api_delete_all(table)
            print("ok")

        for table in TABLES:
            rows = dump[table]
            print(f"  réinsertion {table:<22}", end="", flush=True)
            for row in rows:
                api_post(table, row)
            print(f"{len(rows)} lignes")

        print("  vérification", end="", flush=True)
        for table in TABLES:
            problem = compare_table(table, dump[table], api_get(table))
            if problem:
                print()
                raise RestoreError(problem)
        print(" ok")
    except SystemExit as exc:
        # `die()` a déjà affiché la cause : on ajoute seulement le point de
        # retour, car la base peut être à moitié réécrite.
        if exc.code not in (0, None):
            print_recovery(pre)
        raise
    except RestoreError as exc:
        print(f"x {exc}", file=sys.stderr)
        print_recovery(pre)
        raise SystemExit(1)
    except Exception as exc:
        print(f"x {exc}", file=sys.stderr)
        print_recovery(pre)
        raise SystemExit(1)

    ok("contenu restauré et vérifié")

    max_user = max(
        (row["user_number"] for row in dump["user_profiles"]), default=0
    )
    print()
    if advance_sequence(max_user):
        ok(
            "séquence user_number ajustée — "
            f"prochain numéro : {max_user + 1}"
        )
        return

    warn("La séquence user_number n'est pas accessible via l'API REST.")
    print("  Dans le SQL Editor du dashboard, exécute :")
    print(f"    {sequence_sql(max_user)}")
    print(f"  Prochain user_number attendu : {max_user + 1}")
    if os.environ.get("SUPABASE_ACCESS_TOKEN", "").strip():
        warn("L'ajustement automatique a échoué ; exécute la commande.")
    incomplete("RESTAURATION INCOMPLÈTE — exécute la commande ci-dessus")


def build_parser() -> argparse.ArgumentParser:
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--env",
        default=".env",
        help="fichier d'environnement (défaut : .env)",
    )

    parser = argparse.ArgumentParser(
        description="Export / restauration de la base HappyRunners.",
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser(
        "save", parents=[common], help="exporte toutes les tables"
    )
    sub.add_parser(
        "list", parents=[common], help="liste les sauvegardes locales"
    )
    verify = sub.add_parser(
        "verify",
        parents=[common],
        help="compare un fichier à la base, sans écrire",
    )
    verify.add_argument("file", help="fichier JSON à vérifier")
    restore = sub.add_parser(
        "restore", parents=[common], help="recharge une sauvegarde"
    )
    restore.add_argument("file", help="fichier JSON à restaurer")
    restore.add_argument(
        "--dry-run",
        action="store_true",
        help="affiche le plan sans écrire",
    )
    restore.add_argument(
        "--allow-empty",
        action="store_true",
        help="autorise un fichier sans aucun profil",
    )
    return parser


def main(argv=None) -> None:
    args = build_parser().parse_args(argv)

    # `list` est purement local : ni réseau, ni fichier d'environnement.
    if args.cmd == "list":
        cmd_list()
        return

    env_path = Path(args.env)
    if not env_path.is_absolute():
        env_path = ROOT / env_path
    load_env(env_path)

    for var in ("VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"):
        if not os.environ.get(var):
            die(f"{var} absent (fichier {env_path.name})")

    if args.cmd == "save":
        do_save()
    elif args.cmd == "verify":
        cmd_verify(args.file)
    elif args.cmd == "restore":
        cmd_restore(args.file, args.dry_run, args.allow_empty)


if __name__ == "__main__":
    main()
