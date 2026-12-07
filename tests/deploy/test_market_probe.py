"""deploy/market_probe.py — salt okunur Alpaca ölçümü (23x5, 7 Aralık 2026).

Ağa çıkan kısım burada koşmaz; sınananlar: ortam dosyası okuma (kaynak
olarak değil), seans kovaları (lib/market-hours.ts sınırları), anahtarsız
çıkış ve çıktıya anahtar basan satır olmaması.
"""

from pathlib import Path
import importlib.util
import re
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("market_probe", ROOT / "deploy" / "market_probe.py")
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)


class EnvGetTest(unittest.TestCase):
    def test_reads_quoted_and_export_lines(self):
        with tempfile.NamedTemporaryFile("w", delete=False) as f:
            f.write("export ALPACA_API_KEY_ID='abc'\nALPACA_API_SECRET_KEY=\"x y\"\nOTHER=1\n")
        self.assertEqual(probe.env_get("ALPACA_API_KEY_ID", f.name), "abc")
        self.assertEqual(probe.env_get("ALPACA_API_SECRET_KEY", f.name), "x y")
        self.assertEqual(probe.env_get("MISSING", f.name), "")

    def test_missing_file_is_empty(self):
        self.assertEqual(probe.env_get("X", "/nonexistent/env"), "")


class BucketTest(unittest.TestCase):
    def test_session_bounds(self):
        # Aralık: ET = UTC-5.
        cases = {
            "2026-12-07T02:00:00Z": "gece",    # Paz 21:00 ET
            "2026-12-07T08:59:00Z": "gece",    # Pzt 03:59 ET
            "2026-12-07T09:00:00Z": "pre",     # 04:00 ET
            "2026-12-07T14:30:00Z": "normal",  # 09:30 ET
            "2026-12-07T21:00:00Z": "after",   # 16:00 ET
            "2026-12-08T01:00:00Z": "ara",     # 20:00 ET
        }
        for iso, want in cases.items():
            self.assertTrue(probe.et_bucket(iso).startswith(want), iso)


class SafetyTest(unittest.TestCase):
    def test_no_keys_exits_nonzero(self):
        probe.ENV_FILE = "/nonexistent/env"
        self.assertEqual(probe.main([]), 1)

    def test_secrets_never_printed(self):
        src = (ROOT / "deploy" / "market_probe.py").read_text()
        printed = [line for line in src.splitlines() if "print(" in line]
        self.assertTrue(printed)
        for line in printed:
            self.assertIsNone(re.search(r"\b(key|secret|headers)\b", line), line)


if __name__ == "__main__":
    unittest.main()
