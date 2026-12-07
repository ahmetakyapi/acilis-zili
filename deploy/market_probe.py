#!/usr/bin/env python3
"""Piyasa verisi ölçümü — salt okunur (7 Aralık 2026, 23x5 ikinci aşama).

NEDEN. ABD borsaları 6 Aralık 21:00 ET'den itibaren 23x5 (gece seansı
21:00–04:00 ET). Fiyat katmanının gece dalı (`isOvernightTrade`,
`snapshotToQuote`) VARSAYIMLA yazıldı; değiştirmeden önce Alpaca'nın gece
verisini nasıl verdiği ÖLÇÜLMELİ (`.claude/rules/veri-ve-onbellek.md`:
uydurma kesinlik yok). Alpaca anahtarları yalnız sunucuda; bu betik
`.github/workflows/market-probe.yml` ile stdin'den gelir ve sunucuda
uygulama kullanıcısı olarak koşar.

Ne ölçer (semboller argv'den, yoksa AAPL NVDA SPY TSLA):
  1. Anlık görüntü (`delayed_sip`, sitenin kullandığı): latestTrade zamanı,
     borsası, fiyatı; dailyBar / prevDailyBar / minuteBar tarihleri.
  2. Aynısı `iex` ile (gerçek zamanlı melez fiyatın kaynağı).
  3. Son 12 saatin 1 dakikalık barları `sip` ve `iex`: sayı, ilk/son bar,
     ET saatine göre dağılım (gece seansında bar var mı).
  4. Son gece seansının işlemleri (`sip`): borsa kodlarına göre sayım.

SIRLAR GÜNLÜĞE DÜŞMEZ: anahtarlar yalnız ortam dosyasından okunur, istek
başlığına konur, hiçbir yere basılmaz; çıktı yalnız piyasa verisidir
(Actions günlükleri herkese açık).
"""

from __future__ import annotations

import collections
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ENV_FILE = os.environ.get("AZ_ENV_FILE", "/etc/acilis-zili.env")
BASE = "https://data.alpaca.markets/v2/stocks"
ET = ZoneInfo("America/New_York")
UTC = dt.timezone.utc


def env_get(name: str, path: str | None = None) -> str:
    """Ortam dosyasından tek değer; dosya KAYNAK olarak okunmaz."""
    try:
        lines = open(path or ENV_FILE, encoding="utf-8").read().splitlines()
    except OSError:
        return ""
    for line in lines:
        m = re.match(rf"^\s*(?:export\s+)?{re.escape(name)}\s*=\s*(.*)$", line)
        if m:
            raw = m.group(1).strip()
            if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in "\"'":
                raw = raw[1:-1]
            return raw
    return ""


def et_label(iso: str | None) -> str:
    """RFC3339 zamanı → 'ISO (ET Pzt 00:31)' — gün adı gece seansında belirleyici."""
    if not iso:
        return "-"
    t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return f"{iso} (ET {t.astimezone(ET):%a %Y-%m-%d %H:%M})"


def et_bucket(iso: str) -> str:
    """Barın ET saatine göre seans adı — lib/market-hours.ts sınırları."""
    t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(ET)
    m = t.hour * 60 + t.minute
    if m >= 21 * 60 or m < 4 * 60:
        return "gece 21:00-04:00"
    if m < 9 * 60 + 30:
        return "pre 04:00-09:30"
    if m < 16 * 60:
        return "normal 09:30-16:00"
    if m < 20 * 60:
        return "after 16:00-20:00"
    return "ara 20:00-21:00"


class Client:
    def __init__(self, key: str, secret: str):
        self.headers = {"APCA-API-KEY-ID": key, "APCA-API-SECRET-KEY": secret, "Accept": "application/json"}

    def get(self, path: str, params: dict) -> tuple[int, dict]:
        url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
        req = urllib.request.Request(url, headers=self.headers)
        try:
            with urllib.request.urlopen(req, timeout=20) as res:
                return res.status, json.load(res)
        except urllib.error.HTTPError as e:
            body = e.read(300).decode("utf-8", "replace")
            return e.code, {"error": body}
        except (urllib.error.URLError, TimeoutError) as e:
            return 0, {"error": str(e)}


def snapshot_report(client: Client, symbols: list[str], feed: str) -> None:
    print(f"\n## Anlık görüntü · feed={feed}")
    code, data = client.get("/snapshots", {"symbols": ",".join(symbols), "feed": feed})
    if code != 200:
        print(f"  HTTP {code}: {data.get('error', '')[:200]}")
        return
    for sym in symbols:
        s = data.get(sym) or {}
        lt = s.get("latestTrade") or {}
        db, pdb, mb = s.get("dailyBar") or {}, s.get("prevDailyBar") or {}, s.get("minuteBar") or {}
        print(f"  {sym}")
        print(f"    latestTrade  {et_label(lt.get('t'))}  p={lt.get('p')} x={lt.get('x')} c={lt.get('c')}")
        print(f"    minuteBar    {et_label(mb.get('t'))}  c={mb.get('c')} v={mb.get('v')}")
        print(f"    dailyBar     {et_label(db.get('t'))}  o={db.get('o')} c={db.get('c')} v={db.get('v')}")
        print(f"    prevDailyBar {et_label(pdb.get('t'))}  c={pdb.get('c')}")


def bars_report(client: Client, symbol: str, feed: str, start: str, end: str) -> None:
    code, data = client.get(f"/{symbol}/bars", {
        "timeframe": "1Min", "start": start, "end": end, "feed": feed, "limit": 10000, "adjustment": "raw",
    })
    if code != 200:
        print(f"  {symbol} feed={feed}: HTTP {code}: {data.get('error', '')[:200]}")
        return
    bars = data.get("bars") or []
    buckets = collections.Counter(et_bucket(b["t"]) for b in bars)
    night = [b for b in bars if et_bucket(b["t"]).startswith("gece")]
    print(f"  {symbol} feed={feed}: {len(bars)} bar · {dict(buckets)}")
    if bars:
        print(f"    ilk {et_label(bars[0]['t'])}  son {et_label(bars[-1]['t'])}")
    if night:
        vol = sum(b.get("v", 0) for b in night)
        print(f"    gece: ilk {et_label(night[0]['t'])} c={night[0]['c']} · son {et_label(night[-1]['t'])} c={night[-1]['c']} · hacim {vol}")


def trades_report(client: Client, symbol: str, feed: str, start: str, end: str) -> None:
    code, data = client.get(f"/{symbol}/trades", {"start": start, "end": end, "feed": feed, "limit": 10000})
    if code != 200:
        print(f"  {symbol} feed={feed}: HTTP {code}: {data.get('error', '')[:200]}")
        return
    trades = data.get("trades") or []
    by_x = collections.Counter(t.get("x") for t in trades)
    more = " (sayfa dolu, devamı var)" if data.get("next_page_token") else ""
    print(f"  {symbol} feed={feed}: {len(trades)} işlem{more} · borsa: {dict(by_x.most_common())}")
    if trades:
        print(f"    ilk {et_label(trades[0]['t'])} p={trades[0]['p']} · son {et_label(trades[-1]['t'])} p={trades[-1]['p']}")


def main(argv: list[str]) -> int:
    symbols = [s.upper() for s in argv if re.fullmatch(r"[A-Za-z.]{1,10}", s)] or ["AAPL", "NVDA", "SPY", "TSLA"]
    key, secret = env_get("ALPACA_API_KEY_ID"), env_get("ALPACA_API_SECRET_KEY")
    if not key or not secret:
        print("HATA: Alpaca anahtarları ortam dosyasında yok", file=sys.stderr)
        return 1
    client = Client(key, secret)
    now = dt.datetime.now(UTC).replace(microsecond=0)
    print(f"Ölçüm: {now.isoformat()} (ET {now.astimezone(ET):%a %Y-%m-%d %H:%M}) · semboller {' '.join(symbols)}")

    for feed in ("delayed_sip", "iex"):
        snapshot_report(client, symbols, feed)

    # SIP ücretsiz katmanda son 15 dakikayı vermez: bitiş 16 dk önce.
    start = (now - dt.timedelta(hours=12)).isoformat().replace("+00:00", "Z")
    end = (now - dt.timedelta(minutes=16)).isoformat().replace("+00:00", "Z")
    print(f"\n## 1 dakikalık barlar · {start} → {end}")
    for sym in symbols:
        for feed in ("sip", "iex"):
            bars_report(client, sym, feed, start, end)

    # Son gece seansının açılışı: bugünün (ET) ya da dünün 21:00'i.
    et_now = now.astimezone(ET)
    open_day = et_now.date() if et_now.hour >= 21 else et_now.date() - dt.timedelta(days=1)
    night_open = dt.datetime.combine(open_day, dt.time(21, 0), ET).astimezone(UTC)
    night_start = night_open.isoformat().replace("+00:00", "Z")
    print(f"\n## Gece işlemleri · {night_start} → {end}")
    for sym in symbols[:2]:
        trades_report(client, sym, "sip", night_start, end)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
