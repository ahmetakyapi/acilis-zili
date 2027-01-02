---
name: verify
description: Bir değişikliğin gerçekten çalıştığını commit'ten önce kanıtlar — taze klondan kurar, denetimleri ve değişen yeri çalıştırır, düşmesi gereken bir şeyi dener, çıktıyı gösterir. "Bitti" demeden, commit'ten önce ve "çalışıyor mu", "doğrula" dendiğinde kullan. Ayrıntılı yöntem başka skill'lerde; bu giriş noktasıdır.
---

# Doğrula — Bitti Demeden Önce Kanıt

Rapor bir iddiadır; kanıt çıktıdır. Bu skill hangi kanıtın nereden geleceğini
söyler, yöntemi kopyalamaz.

## 1. Taze Kopyada Kur

```bash
npm ci
npm run build          # .next/types typecheck'ten önce gerekir
bash scripts/check.sh  # tip + lint + birim testleri (+ deploy betikleri değiştiyse python testleri)
```

Bu sıra işin sonunda bir kez koşar; iş sürerken § 2'deki dar test yeter. Aynı
ağaçta geçmiş adımı yineleme, eldeki çıktıyı raporla.

Veritabanı gerekmez: boş sağlayıcı anahtarında kartlar "veri alınamadı" der,
sayfa çökmez. `.env.local` gerçek veriye bağlanabilir; doğrulama için okunmaz, seed ya da
migration koşulmaz (`.claude/rules/altyapi-ve-guvenlik.md`).

## 2. Değişen Yeri Çalıştır

| Değişiklik | Kanıt |
|---|---|
| `lib/` mantığı | `npx tsx --test tests/<ad>.test.ts`; yeni mantık yeni testle |
| Ekran, düzen, hareket | `olcum` skill'i (sahte verili geçici rota, 390/1440, iki tema, sayıyla) |
| Rota, hidrasyon, taşma | `npm run smoke` (başsız Chrome) |
| Site içi Claude | sayı denetimi testi (`tests/claude-prompt-rules.test.ts` ve ilgili test); çıktıdaki sayı girdide |
| `deploy/`, iş akışı | `python3 -m unittest discover -s tests/deploy` |
| İşe/yayına başlarken | `on-kontrol` skill'i (kırmızı koşu, migration, rutin, dal artığı) |

## 3. Düşmesi Gereken Şeyi Dene

Her değişiklikte bir olumsuz durum: yetkisiz istek 401/403 dönüyor mu,
girdide olmayan sayı basılmıyor mu, boş veri "–" duvarı yerine sessizleşiyor
mu, 390'da yatay taşma 0 mı. Geçmesi gereken geçti, düşmesi gereken düştü —
ikisi de çıktıyla.

## 4. Raporla

Komut + çıktının son satırları (ya da ölçüm tablosu / görüntü yolu). Koşulamayan
adım "koşulamadı: neden" diye yazılır, geçti sayılmaz.
