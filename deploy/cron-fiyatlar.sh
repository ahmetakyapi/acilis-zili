#!/usr/bin/env bash
#
# Açılış Zili — fiyat ısıtma (15 Aralık 2026; gerekçe lib/quote-warm.ts).
#
# `/api/cron/fiyatlar` ucunu `CRON_SECRET` ile dakikada DÖRT kez (14 saniye
# arayla) çağırır. cron dakikadan sık koşamıyor; normal seansta kotasyon
# ömrü 15 saniye. Sıklık kararı ucun kendisinde (`warmDue`): seans dışında
# erken çağrı `not-due` deyip sağlayıcıya ve veritabanına gitmeden döner.
#
# Crontab girdisi `deploy/cron-install.sh` ile yazılıyor:
#
#   * * * * * /bin/bash /srv/acilis-zili/current/deploy/cron-fiyatlar.sh
#
# Günlük kaydı SESSİZ (günde 5.760 çağrı): yalnız hata ve sağlayıcıdan dönen
# hata yazılır.

set -uo pipefail

ENV_FILE=/etc/acilis-zili.env

[[ -r "$ENV_FILE" ]] || { logger -t acilis-fiyat -p user.err "ortam dosyasi okunamadi: $ENV_FILE"; exit 1; }

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

[[ -n "${CRON_SECRET:-}" ]] || { logger -t acilis-fiyat -p user.err "CRON_SECRET tanimli degil"; exit 1; }

for turn in 0 1 2 3; do
	(( turn > 0 )) && sleep 14
	# Canlı port (mavi-yeşil) her turda yeniden okunur: geçişte yeni sürece gider.
	APP_PORT=$( { tr -dc '0-9' </srv/acilis-zili/shared/active-port; } 2>/dev/null || true)
	APP_PORT=${APP_PORT:-3000}
	# Sır argv'de değil, stdin'den — gerekçe deploy/cron-daily.sh.
	response=$(curl -sS --max-time 12 -w '\n%{http_code}' \
		-H @- \
		"http://127.0.0.1:${APP_PORT}/api/cron/fiyatlar" <<<"Authorization: Bearer ${CRON_SECRET}" 2>&1)
	status=${response##*$'\n'}
	body=${response%$'\n'*}
	if [[ "$status" != "200" ]]; then
		logger -t acilis-fiyat -p user.err "basarisiz (http ${status}): ${body:0:300}"
		continue
	fi
	if [[ "$body" == *'"error":'* ]]; then
		logger -t acilis-fiyat -p user.warning "saglayici hatasi: ${body:0:300}"
	fi
done
exit 0
