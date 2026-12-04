#!/usr/bin/env bash
#
# Açılış Zili — sahibin hesabı (4 Aralık 2026). ROOT olarak:
#
#   sudo OWNER_USERNAME=… OWNER_EMAIL=… bash db-admin.sh create       # hesabı yönetici olarak aç
#   sudo OWNER_USERNAME=… OWNER_EMAIL=… bash db-admin.sh reset-link   # yeni tek kullanımlık bağlantı
#   sudo OWNER_USERNAME=… bash db-admin.sh promote                    # var olan hesabı yönetici yap
#
# İş akışı: Database → create-admin / owner-reset-link / promote-admin.
# Ad ve adres GitHub SECRET'larından (`OWNER_USERNAME`, `OWNER_EMAIL`) gelir,
# stdin ile — depo ve Actions günlükleri herkese açık, girdi olarak verilmez.
#
# NEDEN. Ana veritabanı boş bir yerel Postgres'e taşındı (db-common.sh başı);
# üyeler 1 Ocak 2027 birleştirmesine dek yok. Sahip hesabının açılmasını
# istedi. `create` kayıt eyleminin AYNI deyimini ve özetini kullanır
# (scripts/create-admin.mts → lib/account-create.ts); parola rastgele ve
# HİÇBİR YERE yazılmaz. Sahip parolasını "Şifremi Unuttum" ile belirler; e-posta
# anahtarı yoksa o akış sayfada yok — o durumda sitenin sıfırlama
# mekanizmasıyla tek kullanımlık, 30 dakikalık bağlantı YALNIZ
# shared/db/owner-reset-link.txt dosyasına (0600, uygulama kullanıcısı)
# yazılır; günlüğe değil. Okumak: `sudo cat` (SSH), sonra sil.
#
# Hesap zaten varsa `create` dokunmaz (kod 3). `promote` scripts/make-admin.mts
# (tek satır; kullanıcı yoksa hata). Rol oturum belirtecine girişte yazılır:
# yükseltilen hesap çıkıp yeniden girmeli.

set -euo pipefail
if ! declare -F az_note >/dev/null; then
	# shellcheck source=deploy/db-common.sh
	. "$(dirname "${BASH_SOURCE[0]}")/db-common.sh"
fi

MODE=${1:-}
[[ "$MODE" == create || "$MODE" == reset-link || "$MODE" == promote ]] || az_die "kullanım: db-admin.sh create|reset-link|promote"
[[ $EUID -eq 0 ]] || az_die "root olarak çalıştır"
[[ -n "${OWNER_USERNAME:-}" ]] || az_die "OWNER_USERNAME yok (GitHub secret)"
# Kayıt formunun kuralı (app/actions/auth.ts → usernameSchema), küçültülmüş hâliyle.
user_key=$(printf '%s' "$OWNER_USERNAME" | tr '[:upper:]' '[:lower:]')
[[ "$user_key" =~ ^[a-z0-9_]{3,20}$ ]] || az_die "OWNER_USERNAME biçimi geçersiz (3-20, a-z 0-9 _)"
if [[ "$MODE" != promote ]]; then
	[[ -n "${OWNER_EMAIL:-}" ]] || az_die "OWNER_EMAIL yok (GitHub secret)"
	[[ "$OWNER_EMAIL" =~ ^[^[:space:]@\"\'\`\$\\]+@[^[:space:]@\"\'\`\$\\]+\.[A-Za-z]{2,}$ ]] || az_die "OWNER_EMAIL biçimi geçersiz"
fi
[[ "$(az_url_kind "$(az_env_get DATABASE_URL)")" != neon || "$MODE" == promote ]] || az_warn "etkin veritabanı Neon — hesap Neon'a yazılır"

mkdir -p "$AZ_STATE_DIR"
chown "$AZ_APP_USER:$AZ_APP_USER" "$AZ_STATE_DIR"
chmod 700 "$AZ_STATE_DIR"
reset_file="$AZ_STATE_DIR/owner-reset-link.txt"
q_user=$(printf '%q' "$OWNER_USERNAME")
q_mail=$(printf '%q' "${OWNER_EMAIL:-}")
q_file=$(printf '%q' "$reset_file")

case "$MODE" in
create)
	az_as_app "OWNER_USERNAME=$q_user OWNER_EMAIL=$q_mail OWNER_RESET_FILE=$q_file npx --no-install tsx scripts/create-admin.mts"
	;;
reset-link)
	az_as_app "OWNER_RESET_ONLY=1 OWNER_USERNAME=$q_user OWNER_EMAIL=$q_mail OWNER_RESET_FILE=$q_file npx --no-install tsx scripts/create-admin.mts"
	;;
promote)
	az_as_app "npx --no-install tsx scripts/make-admin.mts $q_user"
	;;
esac
if [[ "$MODE" != promote && -f "$reset_file" ]]; then
	echo "Bağlantı dosyası: $reset_file (0600) — okumak için sunucuda: sudo cat $reset_file && sudo rm $reset_file"
fi
