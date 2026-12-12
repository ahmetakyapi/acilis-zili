"""23/5 geçişleri için sunucunun ürettiği saatleri iki dilde karşılaştır."""
from contextlib import contextmanager
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import ProxyHandler, build_opener
from zoneinfo import ZoneInfo
import os
import socket
import subprocess
import time

ROOT = Path(__file__).resolve().parents[3]
LOCAL = "127.0.0.1"
HTTP = build_opener(ProxyHandler({}))
ROUTES = ["/", "/en", "/abd-borsasi-saatleri", "/en/abd-borsasi-saatleri", "/gomulu/geri-sayim"]
# Beklentiyi uygulamadaki saat hesabıyla üretme. Her satır UTC şimdi,
# UTC ilk geçiş, şeritte seçili evre, TR/EN rozet ve sayacın zil günü (ET).
CASES = [
    ("2026-12-12T04:30", "2026-12-14T02:00", None, "Piyasa Kapalı", "Market Closed", "2026-12-14"),
    ("2026-12-12T18:00", "2026-12-14T02:00", None, "Hafta Sonu", "Weekend", "2026-12-14"),
    ("2026-12-14T04:30", "2026-12-14T09:00", "overnight", "Gece Seansı", "Overnight Session", "2026-12-14"),
    ("2026-12-14T06:30", "2026-12-14T09:00", "overnight", "Gece Seansı", "Overnight Session", "2026-12-14"),
    ("2026-12-14T09:15", "2026-12-14T14:30", "pre", "Açılış Öncesi", "Pre-Market", "2026-12-14"),
    ("2026-12-14T16:30", "2026-12-14T21:00", "regular", "Piyasa Açık", "Market Open", "2026-12-14"),
    ("2026-12-15T01:30", "2026-12-15T02:00", "pause", "Borsa Arası", "Trading Break", "2026-12-15"),
    ("2026-12-24T19:30", "2026-12-24T22:00", "after", "Kapanış Sonrası", "After Hours", "2026-12-28"),
    ("2026-12-25T02:10", "2026-12-28T02:00", None, "Piyasa Kapalı", "Market Closed", "2026-12-28"),
    ("2026-12-25T17:00", "2026-12-28T02:00", None, "Resmî Tatil", "Market Holiday", "2026-12-28"),
    ("2027-06-07T01:30", "2027-06-07T08:00", "overnight", "Gece Seansı", "Overnight Session", "2027-06-07"),
]


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.current, self.copy, self.times = [], [], {}
        self.stamp = None

    def handle_starttag(self, tag, attrs):
        row = dict(attrs)
        if "data-current" in row and "data-key" in row:
            self.current.append(row["data-key"])
        if tag == "time":
            self.stamp = row.get("datetime")
            self.times.setdefault(self.stamp, [])

    def handle_data(self, data):
        if self.stamp:
            self.times[self.stamp].append(data)
        if len(data) < 160:
            self.copy.append(data)

    def handle_endtag(self, tag):
        if tag == "time":
            self.stamp = None


@contextmanager
def server(stamp):
    # Sahte sağlayıcı ve yerel adres dışında istek yok. Her açılışta
    # tarihli Next veri önbelleği yenilenir, örnekler sırayla çalışır.
    with socket.socket() as sock:
        sock.bind((LOCAL, 0))
        port = sock.getsockname()[1]
    env = dict(os.environ, RESEND_API_KEY="mock", EMAIL_FROM="mock@example.com",
               AUTH_TRUST_HOST="true", AUTH_SECRET="mock", ANTHROPIC_API_KEY="mock",
               DATABASE_URL="postgres://u:p@ep-x.mockdb.test/db", FINNHUB_API_KEY="mock",
               ALPACA_API_KEY_ID="mock", ALPACA_API_SECRET_KEY="mock", MOCK_NOW=stamp + ":00Z",
               NODE_OPTIONS="--require ./.claude/skills/olcum/sahte-saglayici.cjs")
    for name in ["MOCK_SAAT_BASLANGIC", "MOCK_ONBELLEK", "MOCK_DB_402"]:
        env.pop(name, None)
    command = ["node", "node_modules/next/dist/bin/next", "start", "--hostname", LOCAL, "-p", str(port)]
    child = subprocess.Popen(command, env=env, cwd=ROOT, stdout=subprocess.DEVNULL)
    try:
        for _ in range(500):
            if child.poll() is not None:
                raise RuntimeError("Yerel sunucu açılamadı")
            try:
                with socket.create_connection((LOCAL, port), timeout=1):
                    break
            except OSError:
                time.sleep(.1)
        else:
            raise TimeoutError("Yerel sunucu yanıt vermedi")
        yield f"http://{LOCAL}:{port}"
    finally:
        child.terminate()
        try:
            child.wait(timeout=10)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()


def check(base, route, at, active, tr, en, day):
    page = Page()
    with HTTP.open(base + route, timeout=150) as res:
        if res.url != base + route:
            return "Yönlendirme " + res.url
        page.feed(res.read().decode())
    if route.startswith("/gomulu"):
        if day not in page.times:
            return "Zil tarihi " + day
        if active not in ("pause", "overnight"):
            return
    if route.endswith("saatleri"):
        if page.current != ([active] if active else []):
            return f"Seçili evre {page.current}, beklenen {active}"
        zones = ["Europe/Istanbul", "America/New_York"]
    else:
        zones = ["America/New_York" if route == "/en" else "Europe/Istanbul"]
        label = en if route == "/en" else tr
        if label not in " ".join(page.copy):
            return "Eksik rozet " + label
    instant = datetime.fromisoformat(at + "+00:00")
    copy = " ".join(page.times.get(at + ":00.000Z", []))
    for zone in zones:
        expected = instant.astimezone(ZoneInfo(zone)).strftime("%H:%M")
        if expected not in copy:
            return f"{zone} için {at} UTC saatinde {expected} bekleniyordu, gelen {copy!r}"


if __name__ == "__main__":
    failures = 0
    for stamp, *expected in CASES:
        with server(stamp) as base:
            for route in ROUTES:
                issue = check(base, route, *expected)
                if issue:
                    print(stamp, route, issue, flush=True)
                    failures += 1
    print(len(CASES) * len(ROUTES), "yanıt,", failures, "uyuşmazlık")
    raise SystemExit(bool(failures))
