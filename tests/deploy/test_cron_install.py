"""deploy/cron-install.sh — crontab'ı tamamlayan ve emekli satırları silen betik.

4 Aralık 2026: Telegram göndericisi kaldırılınca betiği silinen işin satırı
crontab'da kalıyordu (ekleme yalnız eksik satırı yazar, RETIRED birebir
metin ister). Betik artık `current/deploy/<ad>.sh` çağıran ve betiği bu
sürümde olmayan satırı da siliyor. `crontab`, `logger` ve `date` PATH'in
başına konan sahte betiklerle taklit ediliyor; crontab bir dosyada.
"""

from pathlib import Path
import os
import shutil
import subprocess
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[2] / "deploy"
APP = "/srv/acilis-zili/current/deploy"


class CronInstallTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        # Betiğin "bu sürümün deploy/ dizini": depodaki deploy/ kopyası.
        self.deploy = base / "release" / "deploy"
        shutil.copytree(SOURCE, self.deploy)
        self.bin = base / "bin"
        self.bin.mkdir()
        self.tab = base / "crontab.txt"
        crontab = self.bin / "crontab"
        crontab.write_text(
            "#!/usr/bin/env bash\n"
            f'if [[ "$1" == "-l" ]]; then [[ -f {self.tab} ]] && cat {self.tab} || exit 1; '
            f'elif [[ "$1" == "-" ]]; then cat > {self.tab}; fi\n'
        )
        for name, body in (("logger", "exit 0"), ("date", 'if [[ "$1" == "+%z" ]]; then echo +0000; else /bin/date "$@"; fi')):
            path = self.bin / name
            path.write_text(f"#!/usr/bin/env bash\n{body}\n")
            path.chmod(0o755)
        crontab.chmod(0o755)

    def tearDown(self):
        self.tmp.cleanup()

    def run_install(self) -> subprocess.CompletedProcess:
        env = {**os.environ, "PATH": f"{self.bin}:{os.environ['PATH']}"}
        return subprocess.run(
            ["bash", str(self.deploy / "cron-install.sh")], capture_output=True, text=True, env=env, check=True
        )

    def lines(self) -> list[str]:
        return self.tab.read_text().splitlines()

    def test_removed_telegram_line_is_deleted(self):
        self.tab.write_text(
            "CRON_TZ=UTC\n"
            f"*/5 * * * * /bin/bash {APP}/cron-telegram.sh\n"
            f"*/5 * * * * /bin/bash {APP}/cron-alerts.sh\n"
        )
        self.run_install()
        text = self.tab.read_text()
        self.assertNotIn("cron-telegram.sh", text)
        self.assertIn(f"*/5 * * * * /bin/bash {APP}/cron-alerts.sh", self.lines())

    def test_orphan_with_edited_schedule_is_deleted(self):
        # Saati elle değişmiş, RETIRED'da birebir olmayan satır.
        self.tab.write_text(f"CRON_TZ=UTC\n3 * * * * /bin/bash {APP}/cron-yok-artik.sh\n")
        result = self.run_install()
        self.assertNotIn("cron-yok-artik.sh", self.tab.read_text())
        self.assertIn("betiği olmayan satır silindi", result.stdout)

    def test_foreign_lines_are_kept(self):
        own = "0 3 * * * /usr/local/bin/yedek.sh"
        self.tab.write_text(f"CRON_TZ=UTC\n{own}\n")
        self.run_install()
        self.assertIn(own, self.lines())

    def test_every_listed_script_exists(self):
        # Listede olup betiği olmayan satır her sürümde eklenip silinirdi.
        self.tab.write_text("CRON_TZ=UTC\n")
        self.run_install()
        for line in self.lines():
            if f"{APP}/" in line:
                name = line.split(f"{APP}/")[1].split()[0]
                self.assertTrue((self.deploy / name).is_file(), name)

    def test_idempotent(self):
        self.tab.write_text("")
        self.run_install()
        first = self.tab.read_text()
        result = self.run_install()
        self.assertEqual(first, self.tab.read_text())
        self.assertIn("crontab güncel", result.stdout)


if __name__ == "__main__":
    unittest.main()
