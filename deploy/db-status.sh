#!/usr/bin/env bash
#
# Açılış Zili — veritabanı durumu, SALT OKUNUR (4 Aralık 2026). Uygulama
# kullanıcısı olarak:
#
#   bash /srv/acilis-zili/current/deploy/db-status.sh
#
# İş akışı: Database → status. Hangi veritabanı etkin, salt okunur kip,
# yerel Postgres servisi ve boyutu, son yedeğin yaşı, disk, Neon erişimi
# (tek `select 1`; 402 ise "kota") ve 1 Ocak birleştirmesinin işareti.
# Adres basılmaz, yalnız sınıfı ("yerel", "neon"). Her zaman 0 döner: durum
# raporu bir bulgu, iş akışının hatası değil (migrate.yml check dersi).

set -uo pipefail
if ! declare -F az_note >/dev/null; then
	# shellcheck source=deploy/db-common.sh
	. "$(dirname "${BASH_SOURCE[0]}")/db-common.sh"
fi

active=$(az_env_get DATABASE_URL)
local_url=$(az_env_get DATABASE_URL_LOCAL)
neon_url=$(az_env_get NEON_BACKUP_URL)
[[ -z "$neon_url" && "$(az_url_kind "$active")" == neon ]] && neon_url=$active

echo "etkin veritabanı : $(az_url_kind "$active")$([[ -n "$(az_env_get DB_READ_ONLY)" ]] && echo ' · SALT OKUNUR (DB_READ_ONLY)')"
echo "yerel adres      : $([[ -n "$local_url" ]] && echo tanımlı || echo 'yok (setup koşulmadı)')"
echo "neon yedek adresi: $([[ -n "$neon_url" ]] && echo tanımlı || echo yok)"
echo "postgresql       : $(systemctl is-active postgresql@16-main 2>/dev/null || systemctl is-active postgresql 2>/dev/null || echo yok)"

if [[ -n "$local_url" ]]; then
	if out=$(az_sql "$local_url" "select pg_size_pretty(pg_database_size(current_database())) || ' · ' || (select count(*) from pg_stat_activity where datname = current_database()) || ' bağlantı · sürüm ' || current_setting('server_version')" 2>/dev/null); then
		echo "yerel veritabanı : $out"
		for table in users stories news daily_briefs quotes_cache; do
			n=$(az_sql "$local_url" "select count(*) from $table" 2>/dev/null || echo '?')
			printf '  %-16s %s satır\n' "$table" "$n"
		done
		echo "  migration kaydı  $(az_sql "$local_url" "select count(*) from drizzle.__drizzle_migrations" 2>/dev/null || echo '?')"
	else
		echo "yerel veritabanı : BAĞLANILAMIYOR"
	fi
fi

last=$(ls -1t "$AZ_BACKUP_DIR"/acilis-*.dump 2>/dev/null | head -n 1 || true)
if [[ -n "$last" ]]; then
	age_h=$(( ( $(date +%s) - $(stat -c %Y "$last") ) / 3600 ))
	echo "son yedek        : ${age_h} sa önce · $(du -h "$last" | cut -f1) · toplam $(du -sh "$AZ_BACKUP_DIR" | cut -f1) ($(ls -1 "$AZ_BACKUP_DIR"/acilis-*.dump | wc -l) dosya)"
else
	echo "son yedek        : yok"
fi
echo "neon'a son aktarım: $(cat "$AZ_STATE_DIR/neon-last-push" 2>/dev/null || echo yok)"
echo "geçmiş birleşti  : $([[ -e "$AZ_STATE_DIR/neon-merged" ]] && cat "$AZ_STATE_DIR/neon-merged" || echo 'hayır (1 Ocak 2027: merge-neon)')"
echo "disk boş         : $(df -Pm "$AZ_APP_ROOT" | awk 'NR == 2 { print $4 " MB" }') (uygulama) · $(df -Pm /var/lib/postgresql 2>/dev/null | awk 'NR == 2 { print $4 " MB" }') (postgres)"

if [[ -n "$neon_url" ]]; then
	if err=$(az_sql "$neon_url" "select 1" 2>&1 >/dev/null); then
		echo "neon erişimi     : açık (sunucu $(az_server_major "$neon_url" 2>/dev/null || echo '?'))"
	else
		echo "neon erişimi     : KAPALI ($(az_failure_kind "$err"))"
	fi
fi
exit 0
