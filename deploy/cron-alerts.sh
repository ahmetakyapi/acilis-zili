#!/usr/bin/env bash
#
# Açılış Zili — fiyat alarmı taraması (9 Ekim).
#
# `/api/cron/alarmlar` ucunu `CRON_SECRET` ile çağırır; uç hedefi geçen
# alarmları işaretleyip abone cihazlara bildirim gönderiyor (lib/alert-sweep.ts).
#
# Crontab girdisi `deploy/cron-install.sh` ile yazılıyor:
#
#   */5 * * * * /bin/bash /srv/acilis-zili/current/deploy/cron-alerts.sh
#
# HER BEŞ DAKİKADA, HER GÜN — bilinçli. Seansın saatleri (ön seans 04:00 ET,
# kapanış sonrası 20:00 ET'ye kadar) yaz saatiyle UTC'de kayıyor ve tatiller
# takvimde; bunu crontab'a yazmak ikinci bir seans saati tutmak olurdu. Uç
# piyasa kapalıyken veritabanına bile gitmeden dönüyor (lib/market-hours.ts
# tek kaynak). Yerel bir curl, beş dakikada bir: maliyeti yok.
# 4 ARALIK 2026 DÜZELTMESİ: "veritabanına bile gitmeden" doğru DEĞİLDİ —
# 8 Kasım'da gelen bildirim tekrar turu (lib/alert-state.ts →
# loadNotifyRetries) piyasa kapalıyken de her koşuda iki sorgu atıyordu:
# günde 576 sorgu, Neon işlem birimi hiç uyumadı ve aylık kota ayın 4'ünde
# bitti. Artık boş tekrar listesi ve bekleyen alarm listesi süreç notunda
# (yazınca düşer); boşta koşu SIFIR sorgu (docs/deploy-vps.md → "Neon
# Kotası Doldu").
#
# Günlük kaydı SESSİZ: her koşumda satır yazmak journald'ı günde 288 satırla
# doldururdu. Yalnızca hata ve tetiklenen alarm yazılıyor.

set -uo pipefail

ENV_FILE=/etc/acilis-zili.env
# Canlı port (11 Kasım, mavi-yeşil): uygulama 3000 ya da 3001'de; hangisi
# olduğunu deploy/update.sh bu dosyaya yazıyor. Dosya yoksa eski tek birim.
APP_PORT=$( { tr -dc '0-9' </srv/acilis-zili/shared/active-port; } 2>/dev/null || true)
APP_PORT=${APP_PORT:-3000}
ENDPOINT=http://127.0.0.1:${APP_PORT}/api/cron/alarmlar

[[ -r "$ENV_FILE" ]] || { logger -t acilis-alarm -p user.err "ortam dosyasi okunamadi: $ENV_FILE"; exit 1; }

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

[[ -n "${CRON_SECRET:-}" ]] || { logger -t acilis-alarm -p user.err "CRON_SECRET tanimli degil"; exit 1; }

# Sır argv'de değil, stdin'den — gerekçe deploy/cron-daily.sh.
response=$(curl -sS --max-time 90 -w '\n%{http_code}' \
	-H @- \
	"$ENDPOINT" <<<"Authorization: Bearer ${CRON_SECRET}" 2>&1)

status=${response##*$'\n'}
body=${response%$'\n'*}

if [[ "$status" != "200" ]]; then
	logger -t acilis-alarm -p user.err "basarisiz (http ${status}): ${body:0:400}"
	exit 1
fi
# VERİTABANI YOK (4 Aralık 2026 — Neon kotası doldu, her sorgu 402): uç
# kesiciyi görüp hiçbir şey denemeden `"skipped":"db-unavailable"` döner.
# Eskiden 503 dönüyor ve bu betik beş dakikada bir hata satırı yazıyordu
# (saatte 12); şimdi saatte BİR uyarı (00–04. dakika koşusu). Neden ve ne
# yapılacağı: docs/deploy-vps.md → "Neon Kotası Doldu".
if [[ "$body" == *'"skipped":"db-unavailable"'* ]]; then
	[[ $(date -u +%M) < 05 ]] && logger -t acilis-alarm -p user.warning "veritabani yok, tarama atlandi: ${body:0:200}"
	exit 0
fi
# Bayat paket = alarmlar DEĞERLENDİRİLMİYOR (sağlayıcı düşük ya da anahtar
# süresi dolmuş). "Tetik yok"tan ayırt edilebilsin diye uyarı düzeyinde
# yazılıyor; kesinti boyunca saatte ~12 satır — istenen sinyal bu.
if [[ "$body" == *'"skipped":"stale"'* ]]; then
	logger -t acilis-alarm -p user.warning "atlandi (bayat kotasyon): ${body:0:400}"
fi
if [[ "$body" == *'"triggered":'[1-9]* ]]; then
	logger -t acilis-alarm -p user.info "tetiklendi: ${body:0:400}"
fi
# Süre tavanına takılıp sonraki taramaya kalan tetik (20 Ekim — gerekçe
# app/api/cron/alarmlar/route.ts). Tek tük olur; sürekliyse yavaş bir push
# ucu ya da posta servisi taramayı tıkıyor.
if [[ "$body" == *'"deferred":'[1-9]* ]]; then
	logger -t acilis-alarm -p user.warning "sure tavani, tetikler sonraki taramaya kaldi: ${body:0:400}"
fi
