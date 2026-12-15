#!/usr/bin/env bash
#
# Açılış Zili — uygulama kullanıcısının crontab'ını tamamlar (9 Ekim).
#
# update.sh her sürümde YENİ sürümün kopyasıyla çağırıyor; eksik satırı
# ekliyor, var olanlara dokunmuyor. bootstrap.sh crontab'ı ilk kurulumda
# baştan yazıyordu (`crontab -`, eskisini siler) ve tek satırlıktı: ikinci
# bir iş eklemek ya sunucuya elle girmek ya da bootstrap'ı yeniden koşmak
# demekti. Artık satırların listesi burada ve dağıtım onu kendisi uyguluyor.
#
# `bash` öneki: depoda exec biti güvenilir değil (bkz. bootstrap.sh).

set -euo pipefail

APP_ROOT=/srv/acilis-zili
LINES=(
	"30 10 * * 1-5 /bin/bash $APP_ROOT/current/deploy/cron-daily.sh"
	"*/5 * * * * /bin/bash $APP_ROOT/current/deploy/cron-alerts.sh"
	"20 16 * * * /bin/bash $APP_ROOT/current/deploy/cron-bilanco.sh"
	"0 7-11 * * 0 /bin/bash $APP_ROOT/current/deploy/cron-weekly-mail.sh"
	# Pazar özetinin telafisi: pazar bütçeye takılanlar (20 Ekim — gerekçe
	# app/api/cron/haftalik-posta/route.ts). Alarm taraması ön seansla
	# (08:00 UTC'den sonra) başlamadan önce.
	"0 7 * * 1 /bin/bash $APP_ROOT/current/deploy/cron-weekly-mail.sh"
	"35 5,11,17 * * * /bin/bash $APP_ROOT/current/deploy/cron-news.sh"
	# Telegram kanalı (24 Ekim) 4 Aralık 2026'da KALKTI (sahibinin kararı:
	# "Telegram'ı kaldıralım, çok yük veren şeyleri kaldır"). Beş dakikada
	# bir, 7/24 koşuyor ve her koşuda Neon'a 5-7 sorgu atıyordu: işlem
	# biriminin beş dakikalık uyku eşiğine hiç ulaşılmıyor, aylık işlem
	# kotası ayın 4'ünde bitti (docs/deploy-vps.md → "Neon Kotası Doldu").
	# Eski satırı aşağıdaki RETIRED ve "betiği olmayan satır" adımı siler.
	# Olasılıklar (25 Ekim — gerekçe deploy/cron-olasiliklar.sh). Saatte
	# bir çağrılır, uç günde bir yazar (seçim gecesi ve Fed saatinde sık).
	"7 * * * * /bin/bash $APP_ROOT/current/deploy/cron-olasiliklar.sh"
	# Risk Masası kuralları (25 Ekim — gerekçe deploy/cron-risk.sh).
	# Kapanıştan sonra ve ertesi sabah FRED gelince; ikisi aynı seansı
	# değerlendirir, uç kural + seans başına tek uyarı yazar.
	"40 21 * * 1-5 /bin/bash $APP_ROOT/current/deploy/cron-risk.sh"
	"15 11 * * 2-6 /bin/bash $APP_ROOT/current/deploy/cron-risk.sh"
	# Günün Grafiği yedeği (8 Kasım — gerekçe deploy/cron-grafik.sh). Rutin
	# düşerse ya da geç kalırsa son seansın grafiğini şablonla yazar; kayıt
	# varsa dokunmaz. Akşam kapanıştan sonra, sabah hafta sonu dahil telafi.
	"30 22 * * 1-5 /bin/bash $APP_ROOT/current/deploy/cron-grafik.sh"
	"45 11 * * * /bin/bash $APP_ROOT/current/deploy/cron-grafik.sh"
	# Cuma portföy özeti push'u (11 Kasım — gerekçe deploy/cron-portfoy-ozeti.sh).
	# CRON_TZ burada çalışmadığı için (aşağıda) yaz/kış saatini uç çözer:
	# satırlar her iki durumu ve yarım günü kapsar, erken koşu "not-due"
	# deyip döner, okur başına hafta anahtarı tekrarı engeller.
	"7 5,7 * * 2-6 /bin/bash $APP_ROOT/current/deploy/cron-portfoy-ozeti.sh"
	"37 18 * * 1-5 /bin/bash $APP_ROOT/current/deploy/cron-portfoy-ozeti.sh"
	# Portföyde hisse bölünmesi düzeltmesi (24 Kasım — gerekçe
	# deploy/cron-bolunme.sh). Ex günü açılıştan sonra (14:45 UTC her
	# mevsimde ≥ 09:30 ET) ve her sabah telafi; uç idempotent.
	"45 14 * * 1-5 /bin/bash $APP_ROOT/current/deploy/cron-bolunme.sh"
	"20 11 * * * /bin/bash $APP_ROOT/current/deploy/cron-bolunme.sh"
	# Veritabanı yedeği (4 Aralık 2026 — gerekçe deploy/db-backup.sh). Ana
	# veritabanı yerel Postgres; gece 03:17 UTC (TR 06:17, ABD seansı ve
	# Avrupa sabahı dışı, cron-daily'den önce) yerel `pg_dump` + Neon'a
	# aktarım. Yerel veritabanı kurulmamışsa betik "atlandı" deyip çıkar.
	# Pazar 04:07: en yeni yedeğin geri yüklenebilirlik denetimi.
	"17 3 * * * /bin/bash $APP_ROOT/current/deploy/db-backup.sh"
	"7 4 * * 0 /bin/bash $APP_ROOT/current/deploy/db-backup.sh verify"
	# Ortak veri önbelleğinin budaması (20 Ekim — gerekçe update.sh). Next
	# diskteki kaydı hiç silmiyor; sürüm dizinleri budanırken önbellek de
	# gidiyordu, ortak dizinde biriken tarihli adresler (gün başlangıçlı
	# barlar, haber pencereleri) artık kendiliğinden gitmiyor. Kayıt her
	# tazelemede yeniden yazılıyor, yani mtime son yazım; 31 gün en uzun
	# `revalidate`in (30 gün: haber ve veri notu, TCMB arşivi) ötesi — daha
	# kısası taze notu silip fazladan Claude çağrısı yaptırır.
	"50 4 * * * /usr/bin/find $APP_ROOT/shared/fetch-cache -type f -mtime +31 -delete"
	# BÜYÜK KAYITLAR İKİ GÜNDE (6 Kasım — gerekçe deploy/disk-guard.sh): 31
	# günlük budama dizini 34 GB'a büyüttü ve derleme diski doldurdu. Yeri
	# dolduran büyük sağlayıcı yanıtları (100 KB üstü); Claude notları küçük
	# ve yukarıdaki 31 günlük kuralla kalıyor.
	"55 4 * * * /usr/bin/find $APP_ROOT/shared/fetch-cache -type f -size +100k -mtime +1 -delete"
	# Fiyat ısıtma (15 Aralık 2026 — gerekçe lib/quote-warm.ts). Her dakika;
	# betik ucu 14 saniye arayla dört kez çağırır, sıklığı seansa göre uç
	# seçer. Sayfalar fiyatı bellekten/veritabanından okur, sağlayıcıya giden
	# istek kullanıcı sayısından bağımsız.
	"* * * * * /bin/bash $APP_ROOT/current/deploy/cron-fiyatlar.sh"
	# Önbellek tablosu temizliği (15 Aralık 2026): 30 gündür tazelenmeyen
	# grafik barı satırları. Yedekten (03:17) sonra, budamalarla aynı saatte.
	"25 4 * * * /bin/bash $APP_ROOT/current/deploy/cron-temizlik.sh"
)
# EMEKLİ SATIRLAR — saati değişen iş eski satırıyla kalmasın. Ekleme
# yalnız eksik satırı yazıyordu; pazartesi özeti pazara taşınınca (17 Ekim)
# eski satır crontab'da kalır ve pazartesi de uç çağrılırdı (uç "not-sunday"
# deyip dönerdi ama günlükte gürültü). Buradakiler her sürümde silinir.
RETIRED=(
	"15 11-15 * * 1 /bin/bash $APP_ROOT/current/deploy/cron-weekly-mail.sh"
	"*/5 * * * * /bin/bash $APP_ROOT/current/deploy/cron-telegram.sh"
)

# BETİĞİ OLMAYAN SATIR SİLİNİR (4 Aralık 2026). Ekleme yalnız eksik satırı
# yazıyor, RETIRED ise satırın BİREBİR metnini istiyor: saati elle
# değiştirilmiş ya da listeye yazılmayı unutulmuş bir iş, betiği depodan
# silindikten sonra da crontab'da kalır ve her koşuda "No such file" ile
# düşerdi (Telegram kaldırılırken soruldu). Bu yüzden `current/deploy/`
# altındaki bir betiği çağıran satır, betik BU SÜRÜMÜN deploy/ dizininde
# yoksa silinir. Ölçüt bu dosyanın yanındaki dizin: update.sh yeni sürümün
# kopyasını çağırıyor, `current` henüz eski sürümü gösteriyor olabilir.
# Yalnız `$APP_ROOT/current/deploy/<ad>.sh` kalıbı: elle eklenmiş başka
# satırlara (budama, kullanıcının kendi işleri) dokunulmaz.
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

# SUNUCU UTC OLMALI. Ubuntu 24.04'ün cron'u (Debian vixie-cron) `CRON_TZ`yi
# DESTEKLEMİYOR — satır işe ortam değişkeni olarak geçiyor, çalışma saatini
# değiştirmiyor (crontab(5): "does not support per-user timezones"). Saati
# UTC tutan şey sunucunun kendi saat dilimi; biri onu İstanbul'a çevirirse
# günlük iş ABD açılışından önce koşar. Her sürümde denetlenir, update.sh bu
# çıktıyı basar (16 Ekim).
if [[ $(date +%z) != "+0000" ]]; then
	echo "UYARI: sunucu saat dilimi $(date +%Z) ($(date +%z)) — cron saatleri UTC değil. Düzelt: sudo timedatectl set-timezone Etc/UTC && sudo systemctl restart cron" >&2
	logger -t acilis-cron -p user.warning "sunucu saat dilimi UTC degil: $(date +%Z)"
fi

current=$(crontab -l 2>/dev/null || true)
next="$current"
# `CRON_TZ=UTC` cronie'de (ve başka dağıtımda) saati UTC'ye sabitler;
# Debian/Ubuntu cron'unda etkisiz, orada güvence yukarıdaki saat dilimi
# denetimi. Zararsız, kalıyor.
if ! grep -qxF "CRON_TZ=UTC" <<<"$next"; then
	next=$(printf 'CRON_TZ=UTC\n%s' "$next")
fi
for line in "${RETIRED[@]}"; do
	next=$(grep -vxF "$line" <<<"$next" || true)
done
orphans=()
while IFS= read -r line; do
	[[ "$line" =~ $APP_ROOT/current/deploy/([A-Za-z0-9_.-]+\.sh) ]] || continue
	[[ -f "$SCRIPT_DIR/${BASH_REMATCH[1]}" ]] || orphans+=("$line")
done <<<"$next"
for line in "${orphans[@]}"; do
	next=$(grep -vxF "$line" <<<"$next" || true)
	echo "crontab: betiği olmayan satır silindi: $line"
done
for line in "${LINES[@]}"; do
	grep -qxF "$line" <<<"$next" || next=$(printf '%s\n%s' "$next" "$line")
done

if [[ "$next" != "$current" ]]; then
	printf '%s\n' "$next" | sed '/^$/d' | crontab -
	echo "crontab güncellendi"
else
	echo "crontab güncel"
fi
