#!/usr/bin/env bash
#
# Açılış Zili — günlük veritabanı yedeği (4 Aralık 2026). Uygulama
# kullanıcısı olarak (cron-install.sh satırı) ya da elle:
#
#   bash /srv/acilis-zili/current/deploy/db-backup.sh            # yedek + Neon'a aktarım
#   bash /srv/acilis-zili/current/deploy/db-backup.sh verify     # haftalık geri yüklenebilirlik denetimi
#
# İş akışı: Database → backup-now (root olarak; dosyalar uygulama
# kullanıcısına verilir).
#
# 1. YEREL: `pg_dump -Fc` → shared/db-backups/acilis-<zaman>-gunluk.dump
#    (0600, dizin 0700). Önce geçici dosyaya, `pg_restore --list` geçerse
#    yerine taşınır: yarım dosya "son yedek" sayılmaz.
# 2. SAKLAMA: son 7 dosya VE toplam `BACKUP_MAX_MB` (varsayılan 3072) —
#    hangisi önce dolarsa; en az bir yedek her zaman kalır. Boş alan
#    `BACKUP_MIN_FREE_MB`in (varsayılan 2048) altındaysa yedek alınmaz,
#    uyarı (derleme ve Postgres'in kendisi diske muhtaç; disk-guard.sh
#    yedek dizinine ve Postgres veri dizinine DOKUNMAZ).
# 3. NEON'A AKTARIM: `pg_restore --clean --if-exists --single-transaction`
#    ile `NEON_BACKUP_URL`e. Neon'un işlem birimi yalnız bu birkaç dakika
#    uyanır; yazmak ingress, kotayı dolduran egress'e (okuma) sayılmaz.
#    TEK İŞLEM: aktarım yarıda düşerse Neon önceki hâlinde kalır.
#    İKİ KAPI:
#      - Neon'daki GEÇMİŞ VERİ birleştirilmeden (1 Ocak 2027,
#        db-merge-from-neon.sh → shared/db/neon-merged işareti) Neon'a HİÇ
#        yazılmaz: `--clean` dört aylık geçmişi boş yerel kopyayla ezerdi.
#      - Etkin veritabanı Neon'sa (arıza geçişi) aktarım atlanır.
#    Neon 402/erişilemezse yerel yedek yine alınmıştır; uyarı günde bir kez
#    `logger`a (journalctl -t acilis-db), betik 0 döner (cron gürültüsüz).
# 4. VERIFY (haftalık): en yeni yedeğin yaşı (< 26 sa), `pg_restore --list`
#    çıktısındaki TABLE DATA girdisi sayısı yerel `public` tablo sayısına
#    eşit mi. Tutmazsa uyarı + kod 1.

set -euo pipefail
if ! declare -F az_note >/dev/null; then
	# shellcheck source=deploy/db-common.sh
	. "$(dirname "${BASH_SOURCE[0]}")/db-common.sh"
fi

MODE=${1:-backup}
[[ "$MODE" == backup || "$MODE" == verify ]] || az_die "kullanım: db-backup.sh [backup|verify]"
BACKUP_KEEP=${BACKUP_KEEP:-7}
BACKUP_MAX_MB=${BACKUP_MAX_MB:-3072}
BACKUP_MIN_FREE_MB=${BACKUP_MIN_FREE_MB:-2048}

local_url=$(az_env_get DATABASE_URL_LOCAL)
if [[ -z "$local_url" ]]; then
	echo "yerel veritabanı kurulmamış (DATABASE_URL_LOCAL yok); yedek atlandı"
	exit 0
fi
mkdir -p "$AZ_BACKUP_DIR" "$AZ_STATE_DIR"

newest() { ls -1t "$AZ_BACKUP_DIR"/acilis-*.dump 2>/dev/null | head -n 1 || true; }

if [[ "$MODE" == verify ]]; then
	file=$(newest)
	[[ -n "$file" ]] || { az_warn "veritabanı yedeği yok ($AZ_BACKUP_DIR)"; exit 1; }
	age_h=$(( ( $(date +%s) - $(stat -c %Y "$file") ) / 3600 ))
	restore=$(az_pg_tool pg_restore 16) || az_die "pg_restore bulunamadı"
	entries=$("$restore" --list "$file" | grep -c ' TABLE DATA public ' || true)
	tables=$(az_sql "$local_url" "select count(*) from pg_tables where schemaname = 'public'")
	echo "en yeni yedek: $(basename "$file") · ${age_h} sa önce · $(du -h "$file" | cut -f1) · tablo verisi $entries / $tables"
	(( age_h < 26 )) || { az_warn "son veritabanı yedeği ${age_h} saat önce"; exit 1; }
	(( entries == tables )) || { az_warn "yedekteki tablo sayısı ($entries) yereldekinden ($tables) farklı"; exit 1; }
	echo "yedek geri yüklenebilir görünüyor"
	exit 0
fi

# ---- 1-2. Yerel yedek + saklama ----
prune() {
	local files total size f
	mapfile -t files < <(ls -1t "$AZ_BACKUP_DIR"/acilis-*.dump 2>/dev/null || true)
	(( ${#files[@]} > BACKUP_KEEP )) && for f in "${files[@]:BACKUP_KEEP}"; do rm -f "$f" && echo "silindi (sayı): $(basename "$f")"; done
	mapfile -t files < <(ls -1t "$AZ_BACKUP_DIR"/acilis-*.dump 2>/dev/null || true)
	total=0
	for f in "${files[@]}"; do total=$(( total + $(stat -c %s "$f") / 1048576 )); done
	while (( total > BACKUP_MAX_MB && ${#files[@]} > 1 )); do
		f=${files[-1]}
		size=$(( $(stat -c %s "$f") / 1048576 ))
		rm -f "$f" && echo "silindi (boyut tavanı ${BACKUP_MAX_MB} MB): $(basename "$f")"
		total=$(( total - size ))
		unset 'files[-1]'
	done
	rm -f "$AZ_BACKUP_DIR"/*.part 2>/dev/null || true
}

prune
free=$(df -Pm "$AZ_BACKUP_DIR" | awk 'NR == 2 { print $4 }')
if (( free < BACKUP_MIN_FREE_MB )); then
	az_warn "diskte ${free} MB boş (gereken ${BACKUP_MIN_FREE_MB}); veritabanı yedeği ALINMADI"
	exit 1
fi
file=$(az_backup_local "$local_url" gunluk) || az_die "yerel yedek alınamadı"
echo "yerel yedek: $(basename "$file") ($(du -h "$file" | cut -f1))"
prune

# ---- 3. Neon'a aktarım ----
neon_url=$(az_env_get NEON_BACKUP_URL)
if [[ -z "$neon_url" ]]; then
	echo "NEON_BACKUP_URL yok; Neon aktarımı atlandı"
	exit 0
fi
if [[ "$(az_url_kind "$(az_env_get DATABASE_URL)")" == neon ]]; then
	echo "etkin veritabanı Neon (arıza geçişi); Neon aktarımı atlandı"
	exit 0
fi
if [[ ! -e "$AZ_STATE_DIR/neon-merged" && "${NEON_BACKUP_FORCE:-0}" != 1 ]]; then
	echo "Neon'daki geçmiş veri henüz birleştirilmedi (1 Ocak 2027: merge-neon); Neon'a yazılmadı — yalnız yerel yedek"
	exit 0
fi
if ! err=$(az_sql "$neon_url" "select 1" 2>&1 >/dev/null); then
	kind=$(az_failure_kind "$err")
	az_warn_daily "neon-$kind" "Neon'a yedek yazılamadı ($kind); yerel yedek alındı: $(basename "$file")"
	exit 0
fi
major=$(az_server_major "$neon_url") || major=16
restore=$(az_pg_tool pg_restore 16) || az_die "pg_restore bulunamadı"
# Hedef veritabanı adı PG* ortamından (adres argv'ye düşmez).
# shellcheck disable=SC2016
if err=$(az_with_url "$neon_url" bash -c 'exec "$0" --clean --if-exists --no-owner --no-acl --single-transaction -d "$PGDATABASE" "$1"' "$restore" "$file" 2>&1); then
	echo "Neon'a aktarıldı (sunucu $major)"
	date -u +%Y-%m-%dT%H:%M:%SZ >"$AZ_STATE_DIR/neon-last-push"
else
	kind=$(az_failure_kind "$err")
	az_warn_daily "neon-push-$kind" "Neon'a yedek aktarımı düştü ($kind; işlem geri sarıldı, Neon önceki hâlinde): $(tail -n 3 <<<"$err" | az_scrub | tr '\n' ' ' | cut -c1-300)"
fi
exit 0
