#!/usr/bin/env bash
#
# Açılış Zili — veritabanı betiklerinin ortak işlevleri (4 Aralık 2026).
#
# NEDEN. 4 Aralık'ta Neon'un ücretsiz planındaki aylık ağ aktarımı (egress,
# 5 GB) doldu; her istek HTTP 402 döndü, site veritabanısız kaldı. Neon'dan
# veri okumak 1 Ocak 2027 00:00 UTC'ye dek imkânsız. Sahibin onayladığı karar:
# ana veritabanı VPS'te yerel Postgres, Neon günde bir kez yedek hedefi;
# arıza olursa elle Neon'a geçiş (salt okunur önerilir). Geçmiş veri 1 Ocak'ta
# birleştirilir (db-merge-from-neon.sh). Ayrıntı docs/deploy-vps.md →
# "Veritabanı: VPS Postgres + Neon Yedek".
#
# Bu dosya kendi başına bir şey yapmaz; postgres-setup.sh, db-switch.sh,
# db-backup.sh, db-merge-from-neon.sh ve db-status.sh onu okur. İş akışı
# (.github/workflows/database.yml) betiği BU COMMIT'ten stdin ile gönderir
# ve bu dosyayı önüne ekler (update.sh gecikme dersi — CLAUDE.md "update.sh
# düzeltmesi bir deploy GECİKMELİ çalışır"); sunucuda elle koşulduğunda
# betik yanındaki kopyayı okur.
#
# SIRLAR. Veritabanı adresleri (parola içerir) hiçbir zaman komut satırına
# ya da çıktıya yazılmaz: `az_with_url` adresi PG* ortam değişkenlerine
# çözüp yalnız o alt kabuğa verir (`ps` görmez); günlüğe yalnız ana
# bilgisayar sınıfı ("yerel", "neon") düşer.

AZ_APP_ROOT=${AZ_APP_ROOT:-/srv/acilis-zili}
AZ_ENV_FILE=${AZ_ENV_FILE:-/etc/acilis-zili.env}
AZ_APP_USER=${AZ_APP_USER:-acilis}
AZ_BACKUP_DIR=${AZ_BACKUP_DIR:-$AZ_APP_ROOT/shared/db-backups}
AZ_STATE_DIR=${AZ_STATE_DIR:-$AZ_APP_ROOT/shared/db}
AZ_ACTIVE_PORT_FILE=$AZ_APP_ROOT/shared/active-port
# Yerel veritabanının sabit adları. Rol adı uygulama kullanıcısıyla aynı:
# sunucuda `sudo -u acilis psql` parolasız (peer) bağlanır.
AZ_DB_NAME=${AZ_DB_NAME:-acilis_zili}
AZ_DB_ROLE=${AZ_DB_ROLE:-acilis}

az_note() { printf '==> %s\n' "$*"; }
az_warn() {
	printf 'UYARI: %s\n' "$*" >&2
	command -v logger >/dev/null 2>&1 && logger -t acilis-db -p user.warning -- "$*" || true
}
az_die() {
	printf 'HATA: %s\n' "$*" >&2
	command -v logger >/dev/null 2>&1 && logger -t acilis-db -p user.err -- "$*" || true
	exit 1
}

# Ortam dosyasından tek değer (tırnaklar soyulur). Dosyayı KAYNAK olarak
# okumaz: içindeki başka satırlar bu kabuğa sızmasın.
az_env_get() {
	local name=$1
	[[ -r "$AZ_ENV_FILE" ]] || return 0
	python3 - "$AZ_ENV_FILE" "$name" <<'PY'
import re, sys
path, name = sys.argv[1], sys.argv[2]
value = ""
for line in open(path, encoding="utf-8"):
    m = re.match(rf"^\s*(?:export\s+)?{re.escape(name)}\s*=\s*(.*)$", line.rstrip("\n"))
    if m:
        raw = m.group(1).strip()
        if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in "\"'":
            raw = raw[1:-1]
        value = raw
print(value, end="")
PY
}

# Ortam dosyasına değer yazar ya da siler (boş değer = sil). ROOT ister.
# Atomik: geçici dosya + rename; sahip ve izin korunur (root:acilis 0640).
# Değerde tırnak, ters bölü, $, ters tırnak ya da satır sonu olamaz —
# set-app-env.py'nin kuralı: systemd EnvironmentFile'da çift tırnak içinde
# duruyor ve satır sonu yeni değişken enjekte etmenin tek yolu.
az_env_set() {
	local name=$1 value=${2-}
	[[ "$name" =~ ^[A-Z][A-Z0-9_]*$ ]] || az_die "geçersiz değişken adı: $name"
	AZ_SET_VALUE="$value" python3 - "$AZ_ENV_FILE" "$name" <<'PY'
import os, re, sys, tempfile
path, name = sys.argv[1], sys.argv[2]
value = os.environ["AZ_SET_VALUE"]
if re.search(r'["\\$`\r\n]', value):
    sys.exit("geçersiz değer biçimi")
st = os.stat(path)
pat = re.compile(rf"^\s*(?:export\s+)?{re.escape(name)}\s*=")
out, done = [], False
for line in open(path, encoding="utf-8").read().splitlines():
    if pat.match(line):
        if value and not done:
            out.append(f'{name}="{value}"')
        done = True
        continue
    out.append(line)
if value and not done:
    out.append(f'{name}="{value}"')
fd, tmp = tempfile.mkstemp(prefix=".acilis-env-", dir=os.path.dirname(path))
with os.fdopen(fd, "w", encoding="utf-8") as f:
    os.fchmod(f.fileno(), st.st_mode & 0o777)
    try:
        os.fchown(f.fileno(), st.st_uid, st.st_gid)
    except PermissionError:
        pass
    f.write("\n".join(out) + "\n")
os.replace(tmp, path)
PY
}

# Adresin sınıfı — günlüğe adres değil bu yazılır.
az_url_kind() {
	local url=${1-}
	[[ -z "$url" ]] && { echo "yok"; return; }
	python3 - "$url" <<'PY'
import sys
from urllib.parse import urlsplit
try:
    host = (urlsplit(sys.argv[1]).hostname or "").lower()
except Exception:
    host = ""
if host == "neon.tech" or host.endswith(".neon.tech"):
    print("neon")
elif host in ("127.0.0.1", "localhost", "::1", ""):
    print("yerel")
else:
    print("başka")
PY
}

# `az_with_url <adres> <komut…>`: komutu adresin PG* ortam değişkenleriyle
# koşturur (parola argv'ye düşmez). Sorgu parametreleri: sslmode,
# channel_binding, options, connect_timeout.
az_with_url() {
	local url=$1
	shift
	local lines
	# Önce çözümle, sonra dışa aktar: süreç ikamesinde Python'un hatası
	# kaybolurdu (geçersiz adresle komut adressiz koşardı).
	lines=$(python3 - "$url" <<'PY'
import sys
from urllib.parse import urlsplit, unquote, parse_qs
u = urlsplit(sys.argv[1])
if u.scheme not in ("postgres", "postgresql"):
    sys.exit("veritabanı adresi postgres:// değil")
env = {}
if u.hostname: env["PGHOST"] = u.hostname
if u.port: env["PGPORT"] = str(u.port)
if u.username: env["PGUSER"] = unquote(u.username)
if u.password: env["PGPASSWORD"] = unquote(u.password)
db = u.path.lstrip("/")
if db: env["PGDATABASE"] = unquote(db)
q = parse_qs(u.query)
for key, var in (("sslmode", "PGSSLMODE"), ("channel_binding", "PGCHANNELBINDING"), ("options", "PGOPTIONS"), ("connect_timeout", "PGCONNECT_TIMEOUT")):
    if key in q: env[var] = q[key][-1]
env.setdefault("PGCONNECT_TIMEOUT", "15")
env["PGAPPNAME"] = "acilis-zili-betik"
for k, v in env.items():
    if "\n" in v or "\r" in v:
        sys.exit("adreste satır sonu")
    sys.stdout.write(f"{k}={v}\n")
PY
	) || return 1
	(
		while IFS= read -r kv; do [[ -n "$kv" ]] && export "${kv?}"; done <<<"$lines"
		"$@"
	)
}

# Tek değer döndüren sorgu: `az_sql <adres> "<sql>"`.
az_sql() {
	az_with_url "$1" psql -X -A -t -q -v ON_ERROR_STOP=1 -c "$2"
}

# Sunucu ana sürümü (16, 17 …); erişilemezse boş + çıkış kodu.
az_server_major() {
	local num
	num=$(az_sql "$1" "show server_version_num" 2>/dev/null) || return 1
	echo $((num / 10000))
}

# İstemci aracı seçimi: sunucu sürümüne EŞİT ya da yeni en küçük kurulu
# pg_dump/pg_restore (pg_dump eski sunucuyu döker, yeni sunucuyu dökmez).
az_pg_tool() {
	local tool=$1 want=$2 dir major
	for dir in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -t/ -k5 -n); do
		major=$(basename "$(dirname "$dir")")
		[[ "$major" =~ ^[0-9]+$ ]] || continue
		if (( major >= want )) && [[ -x "$dir/$tool" ]]; then
			echo "$dir/$tool"
			return 0
		fi
	done
	return 1
}

# İstemci yoksa PGDG'den (resmî PostgreSQL deposu) kurar. ROOT ister.
# 1 Ocak 2027: Neon sunucusu 18'e geçmişti, setup yalnız 17'yi kurmuştu;
# sürüm tahmin edilmez, sunucuya sorulup gereken istemci o an kurulur.
az_ensure_pg_client() {
	local major=$1
	[[ "$major" =~ ^[0-9]+$ ]] || return 1
	az_pg_tool pg_dump "$major" >/dev/null && return 0
	az_note "postgresql-client-$major (PGDG) kuruluyor"
	[[ -x /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh ]] || return 1
	/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y >/dev/null </dev/null || return 1
	DEBIAN_FRONTEND=noninteractive apt-get install -y -q --no-install-recommends "postgresql-client-$major" >/dev/null </dev/null || return 1
	az_pg_tool pg_dump "$major" >/dev/null
}

# Erişim hatasının sınıfı (psql/pg_dump stderr metninden): quota | auth | network | other.
az_failure_kind() {
	local text=${1-}
	if grep -qiE '402|exceeded the .{0,40}(quota|limit)|data transfer quota|quota exceeded|compute time' <<<"$text"; then echo quota
	elif grep -qiE 'password authentication failed|no pg_hba|role .* does not exist' <<<"$text"; then echo auth
	elif grep -qiE 'could not connect|could not translate host|timeout expired|Connection refused|Network is unreachable|server closed the connection' <<<"$text"; then echo network
	else echo other
	fi
}

# Hata metninden adres, ana bilgisayar ve IP'yi siler (Neon uç noktası adı)
# — Actions günlüğü herkese açık.
az_scrub() {
	sed -E 's#postgres(ql)?://[^[:space:]]+#<adres>#g; s#"[^"]*"#"…"#g; s#[A-Za-z0-9.-]+\.neon\.tech#<neon>#g; s#[0-9]{1,3}(\.[0-9]{1,3}){3}#<ip>#g'
}

# Günde bir kez günlüğe uyarı (anahtar başına damga dosyası).
az_warn_daily() {
	local key=$1 msg=$2 stamp
	stamp="$AZ_STATE_DIR/.warned-$key-$(date -u +%Y%m%d)"
	if [[ -w "$AZ_STATE_DIR" && ! -e "$stamp" ]]; then
		rm -f "$AZ_STATE_DIR/.warned-$key-"* 2>/dev/null || true
		: >"$stamp"
		az_warn "$msg"
	else
		printf 'UYARI: %s\n' "$msg" >&2
	fi
}

# Canlı port (mavi-yeşil) ya da boş (eski tek birim).
az_live_port() {
	local p
	[[ -f /etc/systemd/system/acilis-zili@.service && -r "$AZ_ACTIVE_PORT_FILE" ]] || return 0
	p=$(tr -dc '0-9' <"$AZ_ACTIVE_PORT_FILE")
	[[ "$p" == 3000 || "$p" == 3001 ]] && echo "$p"
}

# Sağlık: önce süreç ayakta mı (`/api/health/live`, yoksa `/`), sonra
# veritabanı yanıt veriyor mu (`/api/health` → database.ok). 60 sn.
az_app_healthy() {
	local port=$1 i body
	for i in $(seq 1 30); do
		if curl -sf -o /dev/null --max-time 5 "http://127.0.0.1:$port/api/health/live" || curl -sf -o /dev/null --max-time 5 "http://127.0.0.1:$port/"; then
			break
		fi
		sleep 2
		[[ $i -eq 30 ]] && return 1
	done
	for i in $(seq 1 15); do
		body=$(curl -s --max-time 10 "http://127.0.0.1:$port/api/health" || true)
		if python3 -c 'import json,sys; d=json.loads(sys.argv[1]); sys.exit(0 if d.get("database",{}).get("ok") else 1)' "$body" 2>/dev/null; then
			echo "veritabanı yanıt veriyor (port $port)"
			return 0
		fi
		sleep 2
	done
	return 1
}

# Uygulamayı YENİ ORTAMLA yeniden başlatır — update.sh'ın mavi-yeşil kalıbı:
# boştaki portta aynı sürüm başlar, sağlık (veritabanı dahil) geçerse canlı
# port çevrilir ve eski örnek durur. Geçmezse yeni örnek durur; eski örnek
# ESKİ ortamla hizmete devam eder (kesinti yok) ve 1 döner. ROOT ister.
az_restart_app() {
	local live idle
	live=$(az_live_port)
	if [[ -n "$live" ]]; then
		idle=$([[ "$live" == 3000 ]] && echo 3001 || echo 3000)
		az_note "uygulama yeniden başlıyor (mavi-yeşil: canlı $live, yeni $idle)"
		systemctl restart "acilis-zili@$idle"
		if az_app_healthy "$idle"; then
			printf '%s\n' "$idle" >"$AZ_ACTIVE_PORT_FILE.tmp"
			chown "$AZ_APP_USER:$AZ_APP_USER" "$AZ_ACTIVE_PORT_FILE.tmp" 2>/dev/null || true
			mv -f "$AZ_ACTIVE_PORT_FILE.tmp" "$AZ_ACTIVE_PORT_FILE"
			systemctl enable "acilis-zili@$idle" >/dev/null 2>&1 || true
			sleep 5
			systemctl stop "acilis-zili@$live" || az_warn "eski örnek ($live) durdurulamadı"
			systemctl disable "acilis-zili@$live" >/dev/null 2>&1 || true
			return 0
		fi
		echo "YENİ ÖRNEK ($idle) SAĞLIKLI DEĞİL — son 30 satır:" >&2
		journalctl -u "acilis-zili@$idle" -n 30 --no-pager >&2 || true
		systemctl stop "acilis-zili@$idle" || true
		return 1
	fi
	az_note "uygulama yeniden başlıyor (tek birim; birkaç saniyelik kesinti)"
	systemctl restart acilis-zili
	az_app_healthy 3000
}

# `az_as_app <komut…>`: uygulama kullanıcısı olarak, ortam dosyası yüklü,
# canlı sürüm dizininde. Komut tek dize (bash -c).
az_as_app() {
	sudo -u "$AZ_APP_USER" -H bash -c "set -euo pipefail; set -a; . '$AZ_ENV_FILE'; set +a; cd '$AZ_APP_ROOT/current'; $1" </dev/null
}

# Yerel yedek: pg_dump -Fc → geçici dosya → doğrulama (pg_restore --list)
# → yerine taşı. Dosya yolunu basar. Uygulama kullanıcısı ya da root.
az_backup_local() {
	local url=$1 tag=${2:-gunluk} stamp tmp out dump list
	mkdir -p "$AZ_BACKUP_DIR"
	chmod 700 "$AZ_BACKUP_DIR" 2>/dev/null || true
	dump=$(az_pg_tool pg_dump 16) || az_die "pg_dump bulunamadı"
	list=$(az_pg_tool pg_restore 16) || az_die "pg_restore bulunamadı"
	stamp=$(date -u +%Y%m%d-%H%M%S)
	out="$AZ_BACKUP_DIR/acilis-$stamp-$tag.dump"
	tmp="$out.part"
	az_with_url "$url" "$dump" -Fc --no-owner --no-acl -f "$tmp" || { rm -f "$tmp"; return 1; }
	"$list" --list "$tmp" >/dev/null || { rm -f "$tmp"; return 1; }
	chmod 600 "$tmp"
	mv -f "$tmp" "$out"
	echo "$out"
}
