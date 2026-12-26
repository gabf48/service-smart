#!/usr/bin/env python3
"""
Apply Supabase migrations to a remote project via the Management API.

Used by .github/workflows/3-run-migrations-production.yml because the
SUPABASE_DB_URL_PRODUCTION secret does not hold a usable connection
string, while SUPABASE_ACCESS_TOKEN (personal access token) can run SQL
through POST /v1/projects/{ref}/database/query without any DB password.

Modes:
  --dry-run   List local migrations not yet applied remotely (default)
  --apply     Apply pending migrations in order, recording each version
              in supabase_migrations.schema_migrations
  --list      Show local vs remote migration status

Env:
  SUPABASE_ACCESS_TOKEN  Required. Personal access token (sbp_...).
  SUPABASE_PROJECT_REF   Optional. Defaults to the production ref.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

API_BASE = "https://api.supabase.com/v1"
# Default when SUPABASE_PROJECT_REF env is unset/empty. This is the Supabase
# project the app actually connects to (NEXT_PUBLIC_SUPABASE_URL in .env /
# the NEXT_PUBLIC_SUPABASE_URL deploy secret):
# https://mccnpqfxzxbshsozebzu.supabase.co
DEFAULT_PROJECT_REF = "mccnpqfxzxbshsozebzu"
MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "supabase" / "migrations"

token = os.environ.get("SUPABASE_ACCESS_TOKEN", "")
project_ref = os.environ.get("SUPABASE_PROJECT_REF") or DEFAULT_PROJECT_REF
if not os.environ.get("SUPABASE_PROJECT_REF"):
    print(f"Note: SUPABASE_PROJECT_REF env is empty — applying to default project {DEFAULT_PROJECT_REF}.")


def run_query(sql: str):
    """Execute SQL via Management API; return parsed JSON body."""
    payload = json.dumps({"query": sql}).encode()
    req = urllib.request.Request(
        f"{API_BASE}/projects/{project_ref}/database/query",
        data=payload,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = resp.read().decode()
            return json.loads(body) if body.strip() else []
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        raise RuntimeError(f"HTTP {e.code}: {detail[:500]}") from e


def check_token() -> None:
    # Structural diagnostic only (never print the value): the Management
    # API requires a personal access token (sbp_...), not a project JWT.
    print(
        "Token diagnostic: "
        f"length={len(token)} starts_sbp={token.startswith('sbp_')} "
        f"starts_eyJ={token.startswith('eyJ')}"
    )
    req = urllib.request.Request(
        f"{API_BASE}/projects/{project_ref}",
        headers={"Authorization": f"Bearer {token}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        raise RuntimeError(
            f"Management API check failed (HTTP {e.code}): {detail[:300]}\n"
            "SUPABASE_ACCESS_TOKEN must be a personal access token (sbp_...) from "
            "Supabase Dashboard -> Account Settings -> Access Tokens."
        ) from e
    print(f"Connected to project {data.get('id')} ({data.get('name')}), status: {data.get('status')}")


def local_migrations():
    files = sorted(MIGRATIONS_DIR.glob("*.sql"))
    result = []
    for f in files:
        m = re.match(r"^(\d+)_(.+)\.sql$", f.name)
        if not m:
            print(f"Skipping malformed migration filename: {f.name}", file=sys.stderr)
            continue
        result.append({"version": m.group(1), "name": m.group(2), "path": f})
    return result


def applied_versions() -> set:
    try:
        rows = run_query(
            "select version from supabase_migrations.schema_migrations order by version asc;"
        )
    except RuntimeError as e:
        # History table does not exist yet on a project that was never pushed to.
        if "schema_migrations" in str(e) or "does not exist" in str(e):
            return set()
        raise
    return {str(r["version"]) for r in rows}


def ensure_history_table() -> None:
    run_query(
        "create schema if not exists supabase_migrations;"
        "create table if not exists supabase_migrations.schema_migrations "
        "(version text not null primary key, statements text[], name text);"
    )


INIT_TABLES = ["contact_requests", "posts", "profiles", "reviews", "user_history"]
INIT_VERSION = "20260225195520"


def init_schema_present() -> bool:
    """True when the init migration's tables already exist (created outside
    migration tracking, as on the production project). init_schema.sql is
    not fully idempotent (e.g. ADD PRIMARY KEY on existing tables), so a
    pre-existing schema is handled by recording the version only."""
    names = ", ".join(f"'{t}'" for t in INIT_TABLES)
    rows = run_query(
        "select table_name from information_schema.tables "
        f"where table_schema = 'public' and table_name in ({names});"
    )
    found = {str(r["table_name"]) for r in rows}
    return found >= set(INIT_TABLES)


def record_applied(version: str, name: str) -> None:
    assert re.fullmatch(r"[A-Za-z0-9_]+", version)
    assert re.fullmatch(r"[A-Za-z0-9_]+", name)
    run_query(
        "insert into supabase_migrations.schema_migrations (version, statements, name) "
        f"values ('{version}', '{{}}', '{name}') on conflict (version) do nothing;"
    )


def main() -> int:
    if not token:
        print("Missing SUPABASE_ACCESS_TOKEN env var.", file=sys.stderr)
        return 1

    mode = sys.argv[1] if len(sys.argv) > 1 else "--dry-run"
    if mode not in ("--dry-run", "--apply", "--list"):
        print(f"Usage: {sys.argv[0]} [--dry-run|--apply|--list]", file=sys.stderr)
        return 1

    try:
        check_token()
        applied = applied_versions()
    except RuntimeError as e:
        print(f"Error: {e}", file=sys.stderr)
        return 1
    locals_ = local_migrations()
    pending = [m for m in locals_ if m["version"] not in applied]

    if mode == "--list":
        print(f"{'VERSION':<18} {'NAME':<45} STATUS")
        for m in locals_:
            status = "applied" if m["version"] in applied else "LOCAL ONLY"
            print(f"{m['version']:<18} {m['name']:<45} {status}")
        return 0

    if not pending:
        print("No pending migrations. Remote is up to date.")
        return 0

    print(f"Pending migrations ({len(pending)}):")
    for m in pending:
        print(f"  {m['version']}_{m['name']}.sql")

    if mode == "--dry-run":
        print("Dry-run only, nothing applied.")
        return 0

    ensure_history_table()

    # Baseline: if the init schema already exists on this project, record
    # the init version as applied instead of executing its SQL.
    init_pending = [m for m in pending if m["version"] == INIT_VERSION]
    if init_pending and init_schema_present():
        m = init_pending[0]
        print(f"Init schema already present on project; recording {m['version']} as applied (baseline).")
        record_applied(m["version"], m["name"])
        pending = [x for x in pending if x["version"] != INIT_VERSION]

    for m in pending:
        sql = m["path"].read_text()
        print(f"Applying {m['path'].name} ...", flush=True)
        try:
            run_query(sql)
        except RuntimeError as e:
            print(f"FAILED {m['path'].name}: {e}", file=sys.stderr)
            print("Stopping. Already-applied migrations stay recorded; rerunning retries the rest.",
                  file=sys.stderr)
            return 1
        record_applied(m["version"], m["name"])
        print(f"  recorded version {m['version']}")
    print("All pending migrations applied.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
