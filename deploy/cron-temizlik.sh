#!/usr/bin/env bash
#
# Açılış Zili — önbellek tablolarının gece temizliği (15 Aralık 2026).
#
# `/api/cron/temizlik` ucunu `CRON_SECRET` ile çağırır; uç 30 gündür
# tazelenmeyen `candles_cache` satırlarını siler (gerekçe lib/quote-warm.ts).
# Üye verisine dokunmaz.
#
#   25 4 * * * /bin/bash /srv/acilis-zili/current/deploy/cron-temizlik.sh

set -uo pipefail

ENV_FILE=/etc/acilis-zili.env
APP_PORT=$( { tr -dc '0-9' </srv/acilis-zili/shared/active-port; } 2>/dev/null || true)
APP_PORT=${APP_PORT:-3000}
ENDPOINT=http://127.0.0.1:${APP_PORT}/api/cron/temizlik

[[ -r "$ENV_FILE" ]] || { logger -t acilis-temizlik -p user.err "ortam dosyasi okunamadi: $ENV_FILE"; exit 1; }

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

[[ -n "${CRON_SECRET:-}" ]] || { logger -t acilis-temizlik -p user.err "CRON_SECRET tanimli degil"; exit 1; }

# Sır argv'de değil, stdin'den — gerekçe deploy/cron-daily.sh.
response=$(curl -sS --max-time 90 --retry 2 --retry-delay 30 --retry-connrefused -w '\n%{http_code}' \
	-H @- \
	"$ENDPOINT" <<<"Authorization: Bearer ${CRON_SECRET}" 2>&1)

status=${response##*$'\n'}
body=${response%$'\n'*}

if [[ "$status" != "200" ]]; then
	logger -t acilis-temizlik -p user.err "basarisiz (http ${status}): ${body:0:400}"
	exit 1
fi
logger -t acilis-temizlik -p user.info "tamam: ${body:0:200}"
