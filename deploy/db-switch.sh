#!/usr/bin/env bash
#
# Açılış Zili — etkin veritabanını değiştirir (4 Aralık 2026). ROOT olarak:
#
#   sudo bash db-switch.sh local
#   sudo bash db-switch.sh neon [--read-only]
#
# İş akışı: Database → switch-local / switch-neon (read_only girdisi).
#
# `DATABASE_URL`i iki saklı adres arasında çevirir — `DATABASE_URL_LOCAL`
# (yerel Postgres, postgres-setup.sh yazar) ve `NEON_BACKUP_URL` (eski ana
# veritabanı, şimdi günlük yedek hedefi) — ve uygulamayı mavi-yeşil yeniden
# başlatır (db-common.sh → az_restart_app). Yeni örnek veritabanını sağlıklı
# görmezse ortam ESKİ hâline döner; canlı örnek hiç kesilmez.
#
# NEON'A GEÇİŞ ARIZA İÇİNDİR (yerel Postgres ya da disk çöktü). Neon kopyası
# en çok bir günlük yedektir; orada yazılan her şey yerele dönüşte KAYBOLUR
# (ertesi gece yedek onu yeniden ezer). Bu yüzden `--read-only` önerilir:
# `DB_READ_ONLY=1` → uygulama yazma deyimlerini göndermeden reddeder
# (lib/db.ts), cron uçları atlar (lib/api-auth.ts → cronReadOnlySkip). Yerele
# dönüş bayrağı kaldırır. Neon 402 veriyorsa (kota) geçiş sağlık denetiminde
# düşer ve geri alınır — o durumda Neon'a geçmenin anlamı zaten yok.

set -euo pipefail
if ! declare -F az_note >/dev/null; then
	# shellcheck source=deploy/db-common.sh
	. "$(dirname "${BASH_SOURCE[0]}")/db-common.sh"
fi

TARGET=${1:-}
READ_ONLY=0
[[ "${2:-}" == "--read-only" || "${READ_ONLY_FLAG:-0}" == 1 ]] && READ_ONLY=1
[[ "$TARGET" == local || "$TARGET" == neon ]] || az_die "kullanım: db-switch.sh local|neon [--read-only]"
[[ $EUID -eq 0 ]] || az_die "root olarak çalıştır"

current=$(az_env_get DATABASE_URL)
local_url=$(az_env_get DATABASE_URL_LOCAL)
neon_url=$(az_env_get NEON_BACKUP_URL)
old_ro=$(az_env_get DB_READ_ONLY)
# Ana adres hâlâ Neon'sa ve yedek adresi yoksa onu yedek olarak sakla.
if [[ -z "$neon_url" && "$(az_url_kind "$current")" == neon ]]; then
	neon_url=$current
	az_env_set NEON_BACKUP_URL "$neon_url"
fi

if [[ "$TARGET" == local ]]; then
	[[ -n "$local_url" ]] || az_die "DATABASE_URL_LOCAL yok — önce setup"
	want=$local_url
	want_ro=""
else
	[[ -n "$neon_url" ]] || az_die "NEON_BACKUP_URL yok"
	want=$neon_url
	want_ro=$([[ $READ_ONLY == 1 ]] && echo 1 || echo "")
	az_note "Neon erişimi sınanıyor"
	if ! err=$(az_sql "$neon_url" "select 1" 2>&1 >/dev/null); then
		az_die "Neon'a ulaşılamıyor ($(az_failure_kind "$err")) — geçiş yapılmadı"
	fi
fi

if [[ "$current" == "$want" && "$old_ro" == "$want_ro" ]]; then
	az_note "zaten $TARGET$([[ -n "$want_ro" ]] && echo ' (salt okunur)'); değişiklik yok"
	exit 0
fi

az_note "DATABASE_URL: $(az_url_kind "$current") → $(az_url_kind "$want")$([[ -n "$want_ro" ]] && echo ' (salt okunur)')"
az_env_set DATABASE_URL "$want"
az_env_set DB_READ_ONLY "$want_ro"
if az_restart_app; then
	az_note "GEÇİŞ TAMAM: etkin veritabanı $TARGET"
	if [[ "$TARGET" == neon ]]; then
		echo "Dönüş: Database iş akışı → switch-local (ya da: sudo bash db-switch.sh local)"
		[[ -z "$want_ro" ]] && az_warn "Neon YAZILABİLİR açıldı: buradaki yazılar yerele dönüşte kaybolur ve gece yedeği Neon'u ezer"
	fi
	exit 0
fi
az_env_set DATABASE_URL "$current"
az_env_set DB_READ_ONLY "$old_ro"
az_die "yeni örnek sağlıklı değil; ortam eski hâline döndü (canlı örnek kesilmedi)"
