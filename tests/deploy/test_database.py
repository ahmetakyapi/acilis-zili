"""Yerel Postgres + Neon yedek düzeni (4 Aralık 2026) — betikler ve iş akışı.

Sunucuya dokunan adımlar (apt, systemctl, sudo -u postgres) burada koşmaz;
sınananlar:
  1. db_merge.py — birleştirme SQL'inin üretimi (saf): sıra, kimlik eşleme,
     doğal anahtar, şema farkı, kuru koşuda ROLLBACK.
  2. db-common.sh — ortam dosyası okuma/yazma (biçim bekçisi, sahip/izin),
     adresin PG* ortamına çözülmesi (parola argv'ye düşmüyor), hata metni
     temizliği ve sınıflaması.
  3. Statik: sözdizimi, kaynak bekçisi, adres basan satır yok; iş akışının
     modları betiklerle tutarlı; cron satırları.
Gerçek Postgres'le uçtan uca birleştirme (Neon benzeri ikinci veritabanı,
yeniden açılmış hesap) 4 Aralık'ta yerel bir kümede elle denendi; rapor ve
adımlar docs/deploy-vps.md'de.
"""

from pathlib import Path
import importlib.util
import os
import re
import subprocess
import tempfile
import textwrap
import unittest

ROOT = Path(__file__).resolve().parents[2]
DEPLOY = ROOT / "deploy"
COMMON = DEPLOY / "db-common.sh"
SCRIPTS = ["db-common.sh", "postgres-setup.sh", "db-switch.sh", "db-backup.sh", "db-status.sh", "db-admin.sh", "db-merge-from-neon.sh"]

spec = importlib.util.spec_from_file_location("db_merge", DEPLOY / "db_merge.py")
db_merge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(db_merge)


def col(name, type_="text", notnull=False, hasdefault=False, generated=False, identity="", default=None):
    return {"name": name, "type": type_, "notnull": notnull, "hasdefault": hasdefault, "generated": generated, "identity": identity, "default": default}


CATALOG = {
    "tables": {
        "users": {"columns": [col("id", "uuid", True, True), col("username", notnull=True), col("email", notnull=True), col("role", notnull=True, hasdefault=True)],
                  "uniques": [["id"], ["email"], ["username"]]},
        "watchlists": {"columns": [col("id", "uuid", True, True), col("user_id", "uuid", True), col("name", notnull=True)], "uniques": [["id"]]},
        "watchlist_items": {"columns": [col("id", "uuid", True, True), col("watchlist_id", "uuid", True), col("symbol", notnull=True)],
                            "uniques": [["id"], ["watchlist_id", "symbol"]]},
        "stories": {"columns": [col("id", "uuid", True, True), col("slug", notnull=True), col("locale", notnull=True), col("search", generated=True)],
                    "uniques": [["id"], ["slug", "locale"]]},
        "yeni_tablo": {"columns": [col("id", "uuid", True, True), col("zorunlu", notnull=True)], "uniques": [["id"]]},
        "sayac": {"columns": [col("id", "integer", True, True, default="nextval('sayac_id_seq'::regclass)")], "uniques": [["id"]]},
    },
    "source": {
        "users": ["id", "username", "email", "role"],
        "watchlists": ["id", "user_id", "name"],
        "watchlist_items": ["id", "watchlist_id", "symbol"],
        "stories": ["id", "slug", "locale", "search"],
        "yeni_tablo": ["id"],
        "sayac": ["id"],
        "eski_tablo": ["id"],
    },
    "fks": [
        {"table": "watchlists", "column": "user_id", "ref_table": "users", "ref_column": "id"},
        {"table": "watchlist_items", "column": "watchlist_id", "ref_table": "watchlists", "ref_column": "id"},
    ],
}


class MergeSqlTest(unittest.TestCase):
    def sql(self, apply=False):
        return db_merge.merge_sql(CATALOG, apply=apply)

    def test_parents_first(self):
        order = db_merge.topo_order(CATALOG["tables"], CATALOG["fks"])
        self.assertLess(order.index("users"), order.index("watchlists"))
        self.assertLess(order.index("watchlists"), order.index("watchlist_items"))

    def test_cycle_is_an_error(self):
        tables = {"a": {}, "b": {}}
        fks = [{"table": "a", "column": "b_id", "ref_table": "b", "ref_column": "id"}, {"table": "b", "column": "a_id", "ref_table": "a", "ref_column": "id"}]
        with self.assertRaises(ValueError):
            db_merge.topo_order(tables, fks)

    def test_dry_run_rolls_back_apply_commits(self):
        self.assertTrue(self.sql().rstrip().endswith("rollback;"))
        self.assertTrue(self.sql(apply=True).rstrip().endswith("commit;"))
        self.assertEqual(self.sql().count("begin;"), 1)

    def test_users_mapped_by_username_or_email_and_children_follow(self):
        text = self.sql()
        users_map = next(line for line in text.splitlines() if 'create temp table "map__users__id"' in line)
        self.assertIn('l1."email" = st."email"', users_map)
        self.assertIn('l2."username" = st."username"', users_map)
        # Liste sahibi yerel kimliğe eşlenir; öğe listesi listenin eşlemesinden.
        self.assertRegex(text, r'coalesce\(m\d+\.new_id, s\."user_id"\) as "user_id"')
        self.assertIn('left join pg_temp."map__users__id"', text)
        self.assertIn('left join pg_temp."map__watchlists__id"', text)

    def test_natural_key_merges_same_named_list(self):
        wl = next(line for line in self.sql().splitlines() if 'create temp table "map__watchlists__id"' in line)
        self.assertIn('l1."user_id" = st."user_id" and l1."name" = st."name"', wl)

    def test_local_wins_and_orphans_skipped(self):
        text = self.sql()
        insert = next(line for line in text.splitlines() if line.startswith('with ins as (insert into public."watchlist_items"'))
        self.assertIn("on conflict do nothing", insert)
        self.assertIn('not (exists (select 1 from public."watchlist_items" l where l."id" = st."id")', insert)
        self.assertIn('exists (select 1 from public."watchlists" p where p."id" = st."watchlist_id")', insert)

    def test_schema_drift(self):
        text = self.sql()
        # Hesaplanan sütun yazılmaz.
        stories = next(line for line in text.splitlines() if line.startswith('with ins as (insert into public."stories"'))
        self.assertNotIn('"search"', stories)
        # Yerelde zorunlu, Neon'da olmayan sütun → tablo atlanır, not düşülür.
        self.assertIn("atlandı: yerelde zorunlu sütun Neon''da yok (zorunlu)", text)
        self.assertNotIn('insert into public."yeni_tablo"', text)
        # Yalnız Neon'da olan tablo dokunulmaz.
        self.assertNotIn("eski_tablo", text)

    def test_deliberately_deleted_rows_stay_deleted(self):
        # 0050 yerelde BRK-B'yi sildi; Neon'un 4 Aralık hâli geri getirmesin.
        catalog = {"tables": {"symbols": {"columns": [col("symbol", notnull=True), col("name")], "uniques": [["symbol"]]}}, "source": {"symbols": ["symbol", "name"]}, "fks": []}
        stage = next(line for line in db_merge.merge_sql(catalog).splitlines() if 'create temp table "stage__symbols"' in line)
        self.assertIn("""where not (s."symbol" = 'BRK-B' and exists""", stage)
        self.assertNotIn(" where not (", next(line for line in self.sql().splitlines() if 'create temp table "stage__stories"' in line))

    def test_sequences_bumped(self):
        self.assertIn("select setval(pg_get_serial_sequence('public.\"sayac\"', 'id'), greatest((select max(\"id\") from public.\"sayac\"), 1));", self.sql())

    def test_identifiers_quoted(self):
        self.assertEqual(db_merge.ident('a"b'), '"a""b"')
        self.assertEqual(db_merge.literal("Neon'da"), "'Neon''da'")

    def test_catalog_sql_reads_both_schemas(self):
        self.assertIn("'neon_import'", db_merge.CATALOG_SQL)
        self.assertIn("indpred is null and i.indexprs is null", db_merge.CATALOG_SQL)


def bash(snippet: str, env=None) -> subprocess.CompletedProcess:
    return subprocess.run(["bash", "-c", f"set -euo pipefail; . {COMMON}; {snippet}"], capture_output=True, text=True, env={**os.environ, **(env or {})})


class CommonTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.env_file = Path(self.tmp.name) / "acilis.env"
        self.env_file.write_text('DATABASE_URL="postgresql://u:p@ep-x.neon.tech/db?sslmode=require"\nexport CRON_SECRET="gizli"\n')
        self.env_file.chmod(0o640)
        self.env = {"AZ_ENV_FILE": str(self.env_file), "AZ_STATE_DIR": self.tmp.name}

    def tearDown(self):
        self.tmp.cleanup()

    def test_env_get_set_roundtrip(self):
        res = bash("az_env_set DATABASE_URL_LOCAL 'postgresql://acilis:abc@127.0.0.1:5432/acilis_zili'; az_env_get DATABASE_URL_LOCAL", self.env)
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertEqual(res.stdout, "postgresql://acilis:abc@127.0.0.1:5432/acilis_zili")
        text = self.env_file.read_text()
        self.assertIn('CRON_SECRET="gizli"', text)
        self.assertEqual(self.env_file.stat().st_mode & 0o777, 0o640)
        # Boş değer satırı siler.
        self.assertEqual(bash("az_env_set DATABASE_URL_LOCAL ''", self.env).returncode, 0)
        self.assertNotIn("DATABASE_URL_LOCAL", self.env_file.read_text())

    def test_env_set_rejects_injection(self):
        for bad in ['a"b', "a\nB=c", "a$b", "a`b"]:
            res = bash('az_env_set X "$BAD"', {**self.env, "BAD": bad})
            self.assertNotEqual(res.returncode, 0, bad)
        self.assertNotIn("X=", self.env_file.read_text())

    def test_url_kind(self):
        res = bash("az_url_kind 'postgresql://u:p@ep-x.eu.aws.neon.tech/db'; az_url_kind 'postgresql://a:b@127.0.0.1:5432/x'; az_url_kind ''")
        self.assertEqual(res.stdout.split(), ["neon", "yerel", "yok"])

    def test_with_url_exports_pg_env_not_argv(self):
        res = bash("az_with_url 'postgresql://acilis:p%40ss@127.0.0.1:5432/acilis_zili?sslmode=disable' env")
        self.assertEqual(res.returncode, 0, res.stderr)
        lines = dict(line.split("=", 1) for line in res.stdout.splitlines() if line.startswith("PG"))
        self.assertEqual(lines["PGPASSWORD"], "p@ss")
        self.assertEqual(lines["PGHOST"], "127.0.0.1")
        self.assertEqual(lines["PGDATABASE"], "acilis_zili")
        self.assertEqual(lines["PGSSLMODE"], "disable")
        self.assertNotEqual(bash("az_with_url 'mysql://x' true").returncode, 0)

    def test_scrub_and_failure_kind(self):
        res = bash("""printf '%s\\n' 'connection to server at "ep-cool-1.eu.aws.neon.tech" (3.4.5.6), port 5432 failed: postgresql://u:p@h/db' | az_scrub""")
        self.assertNotIn("neon.tech", res.stdout)
        self.assertNotIn("3.4.5.6", res.stdout)
        self.assertNotIn("u:p@", res.stdout)
        kinds = bash("az_failure_kind 'ERROR: Your project has exceeded the data transfer quota. (HTTP 402)'; az_failure_kind 'could not connect to server'; az_failure_kind 'password authentication failed for user'")
        self.assertEqual(kinds.stdout.split(), ["quota", "network", "auth"])


class StaticTest(unittest.TestCase):
    def test_syntax_and_source_guard(self):
        for name in SCRIPTS:
            path = DEPLOY / name
            self.assertEqual(subprocess.run(["bash", "-n", str(path)]).returncode, 0, name)
            if name != "db-common.sh":
                text = path.read_text()
                self.assertIn('if ! declare -F az_note >/dev/null; then', text, name)
                self.assertRegex(text, r"set -[eu]+o pipefail", name)

    def test_no_script_prints_a_database_url(self):
        for name in SCRIPTS:
            for line in (DEPLOY / name).read_text().splitlines():
                if re.search(r"\b(echo|printf|az_note|az_warn)\b", line):
                    # Adresin yalnız SINIFI basılabilir.
                    line = re.sub(r'\$\(az_url_kind "[^"]*"\)', "", line)
                    line = re.sub(r'\[\[ -[nz] "\$\w+" \]\]', "", line)
                    # Adres yardımcıya ARGÜMAN olarak geçer (az_sql, az_with_url…), basılmaz.
                    line = re.sub(r'\baz_\w+ "\$\w+"', "", line)
                    self.assertNotRegex(line, r"\$\{?(local_url|neon_url|current|want|active|scratch_url|DATABASE_URL\w*|NEON_BACKUP_URL)\b(?!\))", f"{name}: {line.strip()}")

    def test_root_scripts_check_euid(self):
        for name in ["postgres-setup.sh", "db-switch.sh", "db-admin.sh", "db-merge-from-neon.sh"]:
            self.assertIn("[[ $EUID -eq 0 ]]", (DEPLOY / name).read_text(), name)

    def test_merge_installs_the_client_the_server_needs(self):
        # Neon 18'e geçti, setup 17 kurmuştu (1 Ocak 2027): sürüm sunucudan okunur, istemci dökümden önce kurulur.
        text = (DEPLOY / "db-merge-from-neon.sh").read_text(encoding="utf-8")
        self.assertLess(text.index("az_server_major"), text.index('az_ensure_pg_client "$major"'))
        self.assertLess(text.index('az_ensure_pg_client "$major"'), text.index('pg_dump_bin=$(az_pg_tool'))

    def test_merge_finds_its_python_when_piped_over_stdin(self):
        # İş akışı paketi `bash -s` ile koşturur; orada BASH_SOURCE yok (ilk kuru koşu bununla düştü).
        text = (DEPLOY / "db-merge-from-neon.sh").read_text(encoding="utf-8")
        block = text[text.index("# Paket stdin'den"):text.index('active=$(az_env_get DATABASE_URL)')]
        script = "{\nset -euo pipefail\naz_die() { echo \"$*\"; exit 9; }\nMERGE_PY_B64=c2VsYW0=\n" + block + 'cat "$MERGE_PY"; rm -f "$MERGE_PY"\n}\n'
        run = subprocess.run(["bash", "-s"], input=script, capture_output=True, text=True)
        self.assertEqual((run.returncode, run.stdout), (0, "selam"), run.stderr)

    def test_backup_never_overwrites_unmerged_neon(self):
        text = (DEPLOY / "db-backup.sh").read_text()
        gate = text.rindex('"$AZ_STATE_DIR/neon-merged"')
        restore = text.rindex("--clean --if-exists")
        self.assertLess(gate, restore)
        self.assertIn("--single-transaction", text)

    def test_disk_guard_never_touches_database(self):
        text = (DEPLOY / "disk-guard.sh").read_text()
        for line in text.splitlines():
            if "rm " in line or "-delete" in line:
                self.assertNotIn("postgresql", line)
                self.assertNotIn("db-backups", line)

    def test_cron_lines(self):
        text = (DEPLOY / "cron-install.sh").read_text()
        self.assertIn('"17 3 * * * /bin/bash $APP_ROOT/current/deploy/db-backup.sh"', text)
        self.assertIn('"7 4 * * 0 /bin/bash $APP_ROOT/current/deploy/db-backup.sh verify"', text)


class WorkflowTest(unittest.TestCase):
    """PyYAML'a dayanmadan (runner'da garanti değil): metinden okunur."""

    def setUp(self):
        self.text = (ROOT / ".github/workflows/database.yml").read_text()
        match = re.search(r"^        run: \|\n(.*)", self.text, re.S | re.M)
        self.run_block = textwrap.dedent(match.group(1))
        self.options = re.search(r"options: \[([^\]]+)\]", self.text).group(1).split(", ")

    def test_manual_only_and_serialized(self):
        on = re.search(r"^on:\n(.*?)^\S", self.text, re.S | re.M).group(1)
        self.assertRegex(on, r"^  workflow_dispatch:")
        self.assertNotRegex(on, r"(?m)^  (push|schedule|pull_request)")
        self.assertIn("concurrency:\n  group: deploy-vps\n  cancel-in-progress: false\n  queue: max", self.text)
        self.assertIn("permissions:\n  contents: read", self.text)

    def test_modes_match_case_arms(self):
        self.assertIn("status", self.options)
        for mode in self.options:
            self.assertRegex(self.run_block, rf"(?m)^\s+{re.escape(mode)}\)", mode)
        self.assertEqual(subprocess.run(["bash", "-n"], input=self.run_block, text=True).returncode, 0)

    def test_scripts_from_this_commit_wrapped_in_braces(self):
        self.assertIn("echo '{'", self.run_block)
        self.assertIn("printf '\\n}\\n'", self.run_block)
        self.assertNotIn("current/deploy", self.run_block)
        for name in SCRIPTS + ["db_merge.py"]:
            self.assertIn(f"deploy/{name}", self.run_block, name)

    def test_owner_identity_only_from_secrets(self):
        self.assertIn("OWNER_USERNAME: ${{ secrets.OWNER_USERNAME }}", self.text)
        self.assertIn("OWNER_EMAIL: ${{ secrets.OWNER_EMAIL }}", self.text)
        inputs = re.search(r"    inputs:\n(.*?)\n\S", self.text, re.S).group(1)
        self.assertNotRegex(inputs, r"(?m)^      email:")
        # Girdiler komut metnine doğrudan gömülmez (yalnız env üzerinden).
        self.assertNotIn("${{", self.run_block)


if __name__ == "__main__":
    unittest.main()
