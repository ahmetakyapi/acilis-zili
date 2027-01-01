#!/usr/bin/env bash
#
# Açılış Zili — Neon'daki geçmiş veriyi yerel veritabanına birleştirir
# (4 Aralık 2026; koşma günü 1 Ocak 2027 ve sonrası). ROOT olarak:
#
#   sudo bash db-merge-from-neon.sh            # KURU KOŞU: gerçek sayılar, yazmaz
#   sudo bash db-merge-from-neon.sh apply      # yazar
#
# İş akışı: Database → merge-neon (apply girdisi). db_merge.py yanında olmalı
# (iş akışı `MERGE_PY_B64` ile gönderir).
#
# NEDEN. Neon'un aylık ağ aktarımı kotası 4 Aralık'ta doldu (sıfırlanma 1 Ocak
# 2027 00:00 UTC); site o gün boş bir yerel Postgres'e geçti. Sahibin kararı:
# "1 Ocak'ta geçmiş veriyi buraya alalım." O arada yerelde yeni yazılar,
# yeniden açılmış hesaplar birikti; geçmiş onların YANINA gelir, üstüne değil.
#
# ADIMLAR
#   1. Neon'a erişim (402 ise net mesajla durur — kota sıfırlanmamış).
#   2. Döküm: Neon sunucu sürümüne uygun pg_dump ile `public` + `drizzle`,
#      sahipsiz/yetkisiz düz SQL. Dosya shared/db/merge/ altında (0700) ve
#      12 saat yeniden kullanılır: kuru koşu + apply Neon'dan İKİ KEZ okumaz
#      (egress kotası; Neon'a artık kimse yazmıyor, döküm bayatlamaz).
#   3. Geçici veritabanı `az_neon_import`a yüklenir, `public` şeması
#      `neon_import` adını alır, o şema ana veritabanına taşınır (Neon'un
#      tabloları yerelinkilerle ad çakışmadan yan yana).
#   4. Otomatik yerel yedek (`acilis-<zaman>-birlesme-oncesi.dump`).
#   5. Katalog (tablolar, benzersiz anahtarlar, yabancı anahtarlar) şemadan
#      okunur, birleştirme SQL'i db_merge.py üretir: yerel kazanır, kullanıcı
#      kullanıcı adı/e-postayla eşlenir ve ona bağlı her satır YEREL kimliğe
#      bağlanır, diziler güncellenir. Tek işlem; kuru koşuda ROLLBACK.
#      Tablo başına önce/sonra satır raporu basılır.
#   6. apply başarılıysa: shared/db/neon-merged işareti (günlük yedek ancak
#      bundan sonra Neon'a yazar — db-backup.sh), geçici şema/veritabanı ve
#      döküm silinir, uygulama yeniden başlar (süreç içi notlar boşalsın).

set -euo pipefail
if ! declare -F az_note >/dev/null; then
	# shellcheck source=deploy/db-common.sh
	. "$(dirname "${BASH_SOURCE[0]}")/db-common.sh"
fi

MODE=${1:-dry-run}
[[ "$MODE" == dry-run || "$MODE" == apply ]] || az_die "kullanım: db-merge-from-neon.sh [apply]"
[[ $EUID -eq 0 ]] || az_die "root olarak çalıştır"
SCRATCH_DB=az_neon_import
WORK="$AZ_STATE_DIR/merge"

# Paket stdin'den koşarken BASH_SOURCE tanımsız (`set -u` altında betiği
# düşürür); yola yalnız dosyadan koşarken bakılır (1 Ocak 2027, ilk kuru koşu).
if [[ -n "${MERGE_PY_B64:-}" ]]; then
	MERGE_PY=$(mktemp --suffix=.py)
	base64 -d <<<"$MERGE_PY_B64" >"$MERGE_PY"
elif [[ -z "${MERGE_PY:-}" ]]; then
	MERGE_PY="$(dirname "${BASH_SOURCE[0]}")/db_merge.py"
fi
[[ -r "$MERGE_PY" ]] || az_die "db_merge.py bulunamadı"

active=$(az_env_get DATABASE_URL)
local_url=$(az_env_get DATABASE_URL_LOCAL)
neon_url=$(az_env_get NEON_BACKUP_URL)
[[ -n "$local_url" ]] || az_die "DATABASE_URL_LOCAL yok — önce setup"
[[ -n "$neon_url" ]] || az_die "NEON_BACKUP_URL yok"
[[ "$active" == "$local_url" ]] || az_die "etkin veritabanı yerel değil; birleştirme yalnız yerel etkinken (switch-local)"

with_db() { python3 -c 'import sys; from urllib.parse import urlsplit, urlunsplit; u = urlsplit(sys.argv[1]); print(urlunsplit(u._replace(path="/" + sys.argv[2])))' "$1" "$2"; }
scratch_url=$(with_db "$local_url" "$SCRATCH_DB")

mkdir -p "$WORK"
chmod 700 "$AZ_STATE_DIR" "$WORK"
dump="$WORK/neon.sql"

# ---- 1-2. Neon'dan döküm ----
if [[ -s "$dump" && -z "$(find "$dump" -mmin +720)" && "${NEON_REDUMP:-0}" != 1 ]]; then
	az_note "son 12 saatteki Neon dökümü yeniden kullanılıyor ($(du -h "$dump" | cut -f1))"
else
	az_note "Neon erişimi sınanıyor"
	if ! err=$(az_sql "$neon_url" "select 1" 2>&1 >/dev/null); then
		kind=$(az_failure_kind "$err")
		[[ "$kind" == quota ]] && { echo "Neon hâlâ kotada (402) — aylık aktarım sıfırlanmamış (1 Ocak 2027 00:00 UTC). Birleştirme yapılmadı." >&2; exit 2; }
		az_die "Neon'a ulaşılamıyor ($kind)"
	fi
	major=$(az_server_major "$neon_url") || az_die "Neon sürümü okunamadı"
	az_ensure_pg_client "$major" || az_die "Neon $major için pg_dump kurulamadı: sudo apt-get install postgresql-client-$major (PGDG)"
	pg_dump_bin=$(az_pg_tool pg_dump "$major") || az_die "Neon $major için pg_dump yok"
	az_note "Neon dökülüyor (sunucu $major, $(basename "$(dirname "$(dirname "$pg_dump_bin")")") istemcisi)"
	az_with_url "$neon_url" "$pg_dump_bin" --no-owner --no-acl -n public -n drizzle -f "$dump.part" || { rm -f "$dump.part"; az_die "Neon dökümü düştü"; }
	# pg_dump 17'nin başlığındaki `SET transaction_timeout` 16 sunucuda yok.
	sed -i '1,80{/^SET transaction_timeout = /d}' "$dump.part"
	mv -f "$dump.part" "$dump"
	chmod 600 "$dump"
	az_note "döküm: $(du -h "$dump" | cut -f1)"
fi

# ---- 3. Geçici veritabanı → neon_import şeması ----
az_note "geçici veritabanına yükleniyor ($SCRATCH_DB)"
sudo -u postgres dropdb --if-exists "$SCRATCH_DB"
sudo -u postgres createdb -O "$AZ_DB_ROLE" -E UTF8 -T template0 "$SCRATCH_DB"
# `-n public` dökümü `CREATE SCHEMA public` içerir; boş veritabanının
# hazır `public`i onu düşürürdü (denendi, 4 Aralık).
az_sql "$scratch_url" "drop schema public cascade" >/dev/null
az_with_url "$scratch_url" psql -X -q -v ON_ERROR_STOP=1 -f "$dump" >/dev/null
az_sql "$scratch_url" "alter schema public rename to neon_import" >/dev/null
import_dump="$WORK/neon_import.dump"
local_dump_bin=$(az_pg_tool pg_dump 16) || az_die "pg_dump yok"
local_restore_bin=$(az_pg_tool pg_restore 16) || az_die "pg_restore yok"
az_with_url "$scratch_url" "$local_dump_bin" -Fc --no-owner --no-acl -n neon_import -f "$import_dump"
az_sql "$local_url" "drop schema if exists neon_import cascade" >/dev/null
# shellcheck disable=SC2016
az_with_url "$local_url" bash -c 'exec "$0" --no-owner --no-acl -d "$PGDATABASE" "$1"' "$local_restore_bin" "$import_dump"
sudo -u postgres dropdb --if-exists "$SCRATCH_DB"
rm -f "$import_dump"

# ---- 4. Otomatik yedek ----
az_note "birleştirme öncesi yerel yedek"
before=$(az_backup_local "$local_url" birlesme-oncesi) || az_die "yedek alınamadı; birleştirme yapılmadı"
chown "$AZ_APP_USER:$AZ_APP_USER" "$before" 2>/dev/null || true
echo "  $(basename "$before")"

# ---- 5. Birleştirme ----
catalog="$WORK/catalog.json"
az_sql "$local_url" "$(python3 "$MERGE_PY" catalog-sql)" >"$catalog"
python3 "$MERGE_PY" "$MODE" <"$catalog" >"$WORK/merge.sql"
az_note "birleştirme ($([[ "$MODE" == apply ]] && echo YAZIYOR || echo 'kuru koşu: sonunda ROLLBACK'))"
az_with_url "$local_url" psql -X -v ON_ERROR_STOP=1 -P pager=off -f "$WORK/merge.sql"

if [[ "$MODE" != apply ]]; then
	az_sql "$local_url" "drop schema if exists neon_import cascade" >/dev/null
	echo
	echo "KURU KOŞU — hiçbir şey yazılmadı. Döküm 12 saat saklanıyor; yazmak için: merge-neon apply=1"
	exit 0
fi

# ---- 6. Bitiş ----
date -u +%Y-%m-%dT%H:%M:%SZ >"$AZ_STATE_DIR/neon-merged"
chown "$AZ_APP_USER:$AZ_APP_USER" "$AZ_STATE_DIR/neon-merged" 2>/dev/null || true
az_sql "$local_url" "drop schema if exists neon_import cascade" >/dev/null
rm -f "$dump" "$catalog" "$WORK/merge.sql"
az_note "BİRLEŞTİRME TAMAM; günlük yedek bundan sonra Neon'a da yazar"
az_restart_app || az_warn "yeniden başlatma sağlıklı bitmedi; canlı örnek eski süreçte (veri yazıldı)"
