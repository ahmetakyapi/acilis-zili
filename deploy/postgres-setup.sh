#!/usr/bin/env bash
#
# Açılış Zili — VPS'te yerel Postgres kurulumu ve geçiş (4 Aralık 2026).
# ROOT olarak, idempotent:
#
#   sudo bash /srv/acilis-zili/current/deploy/postgres-setup.sh
#
# İş akışı: GitHub Actions → "Database" → mode=setup (betik bu commit'ten
# stdin ile, db-common.sh önünde).
#
# NEDEN (docs/deploy-vps.md → "Veritabanı: VPS Postgres + Neon Yedek"):
# Neon'un aylık ağ aktarımı kotası (5 GB) 4 Aralık'ta doldu, veri 1 Ocak
# 2027'ye dek okunamıyor. Sahibin kararı: "1 Ocak'a kadar geçmiş veri
# olmasın; şimdilik yeni yazılar ve bugünkü yazılar buradan (VPS) okunsun;
# 1 Ocak'ta geçmiş veriyi buraya alalım." Bu betik BOŞ yerel veritabanını
# kullanıma hazır kurar ve siteyi ona çevirir:
#
#   1. Postgres 16 (Ubuntu 24.04 deposu) + Neon'un daha yeni sunucusunu
#      dökebilmek için PGDG'den postgresql-client-17 (başarısızsa uyarı;
#      yalnız 1 Ocak birleştirmesi ister).
#   2. Ayar: yalnız 127.0.0.1, bellek orantılı `shared_buffers`, küçük
#      `max_connections` (mavi-yeşil iki süreç × havuz 6 + betikler).
#   3. Rol + veritabanı; parola `openssl rand` ile, `/etc/acilis-zili.env`e
#      `DATABASE_URL_LOCAL` olarak (dosya root:acilis 0640). Rol ve adres
#      zaten varsa DOKUNULMAZ (yeniden koşmak parolayı değiştirmez).
#   4. Drizzle migration'larının hepsi yerelde (`drizzle-kit migrate`,
#      `pg` paketiyle) + tohum (`db/seed/index.ts`: tatiller, takvim,
#      semboller, makro seri tanımları, açılış yazısı — idempotent; boş
#      veritabanında `stories`e tek tohum yazısı girer, kullanıcı verisine
#      dokunmaz).
#   5. GEÇİŞ: `DATABASE_URL` yerele çevrilir, eski Neon adresi
#      `NEON_BACKUP_URL` olarak saklanır, uygulama mavi-yeşil yeniden
#      başlar ve `/api/health` veritabanını sağlıklı görmeden geçiş
#      tamamlanmaz; görmezse ortam geri alınır (eski örnek hiç kesilmedi).
#
# Ayrı "taşıma" adımı YOK: Neon'daki veri 1 Ocak'ta db-merge-from-neon.sh
# ile birleştirilir. Hesaplar boş başlar; sahip yeniden kayıt olur, sonra
# mode=promote-admin.

set -euo pipefail
if ! declare -F az_note >/dev/null; then
	# shellcheck source=deploy/db-common.sh
	. "$(dirname "${BASH_SOURCE[0]}")/db-common.sh"
fi

PG_MAJOR=${PG_MAJOR:-16}
PG_CLIENT_EXTRA=${PG_CLIENT_EXTRA:-17}
SWITCH=${SWITCH:-1}

[[ $EUID -eq 0 ]] || az_die "root olarak çalıştır"
[[ -f "$AZ_ENV_FILE" ]] || az_die "$AZ_ENV_FILE yok (bootstrap.sh)"
[[ -d "$AZ_APP_ROOT/current/node_modules/pg" ]] || az_die "canlı sürümde 'pg' paketi yok — önce bu commit'i deploy et (main'e push), sonra setup"

# ---- 1. Paketler ----
if ! command -v "/usr/lib/postgresql/$PG_MAJOR/bin/postgres" >/dev/null 2>&1; then
	az_note "postgresql-$PG_MAJOR kuruluyor"
	DEBIAN_FRONTEND=noninteractive apt-get update -q </dev/null
	DEBIAN_FRONTEND=noninteractive apt-get install -y -q "postgresql-$PG_MAJOR" postgresql-contrib openssl </dev/null
else
	az_note "postgresql-$PG_MAJOR kurulu"
fi
# Neon'un sunucusu 17 olabilir; pg_dump 16 daha yeni sunucuyu dökmez.
# PGDG deposunu postgresql-common'ın kendi betiği ekler (resmî PostgreSQL
# deposu). Başarısızlık kurulumu durdurmaz: yalnız birleştirme ister.
if [[ -n "$PG_CLIENT_EXTRA" && ! -x "/usr/lib/postgresql/$PG_CLIENT_EXTRA/bin/pg_dump" ]]; then
	az_note "postgresql-client-$PG_CLIENT_EXTRA (PGDG) kuruluyor — Neon dökümü için"
	if [[ -x /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh ]] &&
		/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y >/dev/null </dev/null &&
		DEBIAN_FRONTEND=noninteractive apt-get install -y -q "postgresql-client-$PG_CLIENT_EXTRA" >/dev/null </dev/null; then
		az_note "postgresql-client-$PG_CLIENT_EXTRA kuruldu"
	else
		az_warn "postgresql-client-$PG_CLIENT_EXTRA kurulamadı; Neon 17 ise 1 Ocak birleştirmesinden önce elle kur"
	fi
fi

# ---- 2. Ayar ----
conf_dir="/etc/postgresql/$PG_MAJOR/main/conf.d"
[[ -d "$conf_dir" ]] || az_die "$conf_dir yok — küme oluşmamış (pg_lsclusters)"
mem_mb=$(awk '/^MemTotal:/ { print int($2 / 1024) }' /proc/meminfo)
# Bellek: shared_buffers RAM'in 1/8'i (128-1024 MB), önbellek tahmini
# yarısı. Node süreçleri (iki örnek × ~400 MB) ve derleme (~1,5 GB) aynı
# makinede: Postgres'e ayrılan pay bilerek küçük.
sb=$(( mem_mb / 8 )); (( sb < 128 )) && sb=128; (( sb > 1024 )) && sb=1024
ecs=$(( mem_mb / 2 )); (( ecs < 256 )) && ecs=256
conf="$conf_dir/acilis-zili.conf"
conf_text=$(cat <<EOF
# Açılış Zili — deploy/postgres-setup.sh yazar (4 Aralık 2026); elle düzenleme yeniden koşunca ezilir.
listen_addresses = '127.0.0.1'
port = 5432
max_connections = 40
shared_buffers = ${sb}MB
effective_cache_size = ${ecs}MB
work_mem = 8MB
maintenance_work_mem = 64MB
idle_in_transaction_session_timeout = '60s'
# Yavaş sorgu günlüğü: 1 sn üstü (journald değil, postgresql günlüğü).
log_min_duration_statement = 1000
timezone = 'UTC'
EOF
)
if [[ ! -f "$conf" ]] || [[ "$(cat "$conf")" != "$conf_text" ]]; then
	printf '%s\n' "$conf_text" >"$conf"
	az_note "ayar yazıldı (shared_buffers ${sb}MB, RAM ${mem_mb}MB); Postgres yeniden başlıyor"
	systemctl restart "postgresql@$PG_MAJOR-main"
fi
systemctl enable --now "postgresql@$PG_MAJOR-main" >/dev/null 2>&1 || systemctl enable --now postgresql >/dev/null
for _ in $(seq 1 15); do pg_isready -q -h 127.0.0.1 -p 5432 && break; sleep 1; done
pg_isready -q -h 127.0.0.1 -p 5432 || az_die "Postgres 127.0.0.1:5432'de yanıt vermiyor"

# ---- 3. Rol + veritabanı + adres ----
psql_su() { sudo -u postgres psql -X -A -t -q -v ON_ERROR_STOP=1 "$@"; }
local_url=$(az_env_get DATABASE_URL_LOCAL)
role_exists=$(psql_su -c "select 1 from pg_roles where rolname = '$AZ_DB_ROLE'")
if [[ -z "$local_url" || -z "$role_exists" ]]; then
	password=$(openssl rand -hex 24)
	if [[ -z "$role_exists" ]]; then
		printf 'create role "%s" login nosuperuser nocreatedb nocreaterole password '\''%s'\'';\n' "$AZ_DB_ROLE" "$password" | psql_su
		az_note "rol oluşturuldu: $AZ_DB_ROLE"
	else
		printf 'alter role "%s" password '\''%s'\'';\n' "$AZ_DB_ROLE" "$password" | psql_su
		az_note "rolün parolası yenilendi (ortam dosyasında adres yoktu)"
	fi
	local_url="postgresql://$AZ_DB_ROLE:$password@127.0.0.1:5432/$AZ_DB_NAME"
	az_env_set DATABASE_URL_LOCAL "$local_url"
	unset password
	az_note "DATABASE_URL_LOCAL yazıldı ($AZ_ENV_FILE)"
fi
if [[ -z "$(psql_su -c "select 1 from pg_database where datname = '$AZ_DB_NAME'")" ]]; then
	sudo -u postgres createdb -O "$AZ_DB_ROLE" -E UTF8 -T template0 "$AZ_DB_NAME"
	az_note "veritabanı oluşturuldu: $AZ_DB_NAME"
fi
chown root:"$AZ_APP_USER" "$AZ_ENV_FILE"
chmod 640 "$AZ_ENV_FILE"
az_sql "$local_url" "select 1" >/dev/null || az_die "uygulama rolü yerel veritabanına bağlanamadı"
mkdir -p "$AZ_BACKUP_DIR" "$AZ_STATE_DIR"
chown "$AZ_APP_USER:$AZ_APP_USER" "$AZ_BACKUP_DIR" "$AZ_STATE_DIR"
chmod 700 "$AZ_BACKUP_DIR" "$AZ_STATE_DIR"

# ---- 4. Migration + tohum ----
az_note "migration'lar (yerel)"
az_as_app 'export DATABASE_URL="$DATABASE_URL_LOCAL"; npx --no-install drizzle-kit migrate'
applied=$(az_sql "$local_url" "select count(*) from drizzle.__drizzle_migrations")
journal=$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["entries"]))' "$AZ_APP_ROOT/current/drizzle/meta/_journal.json")
[[ "$applied" == "$journal" ]] || az_die "migration kaydı $applied, depoda $journal — tutmuyor"
az_note "migration kaydı depoyla aynı ($applied)"
az_note "tohum (yerel)"
az_as_app 'export DATABASE_URL="$DATABASE_URL_LOCAL"; npx --no-install tsx db/seed/index.ts'
for table in symbols market_holidays economic_events; do
	n=$(az_sql "$local_url" "select count(*) from $table")
	(( n > 0 )) || az_die "tohumdan sonra $table boş"
	echo "  $table: $n"
done

# ---- 5. Geçiş ----
[[ "$SWITCH" == 1 ]] || { az_note "SWITCH=0: geçiş atlandı"; exit 0; }
current_url=$(az_env_get DATABASE_URL)
if [[ "$current_url" == "$local_url" ]]; then
	az_note "DATABASE_URL zaten yerel; geçiş gerekmiyor"
	exit 0
fi
if [[ "$(az_url_kind "$current_url")" == neon && -z "$(az_env_get NEON_BACKUP_URL)" ]]; then
	az_env_set NEON_BACKUP_URL "$current_url"
	az_note "eski Neon adresi NEON_BACKUP_URL olarak saklandı"
fi
az_env_set DATABASE_URL "$local_url"
az_env_set DB_READ_ONLY ""
if az_restart_app; then
	az_note "GEÇİŞ TAMAM: site yerel Postgres'ten okuyor"
	echo "Geri dönüş (arıza): Database iş akışı → switch-neon (salt okunur önerilir)"
	echo "Sıradaki: sahip yeniden kayıt olur → Database → promote-admin"
else
	az_env_set DATABASE_URL "$current_url"
	az_die "yeni örnek sağlıklı değil; DATABASE_URL eski hâline döndü (canlı örnek kesilmedi)"
fi
