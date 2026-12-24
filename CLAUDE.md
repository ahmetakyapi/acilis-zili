# Açılış Zili — Claude Code Notları

**Proje:** ABD borsasını Türk yatırımcıya Türkiye saatiyle anlatan iki dilli
(TR birincil, `/en` önekli EN) site — https://aciliszili.com. Next.js 16
(App Router) + React 19, Drizzle + Neon Postgres, NextAuth v5, Tailwind v4.
Tek VPS'te çalışır (`deploy/`). Yazılı içeriği claude.ai rutinleri üretir;
sitenin kendi Claude çağrıları ayrı ve sınırlıdır (`.claude/rules/site-ici-claude.md`).

**Bu dosyanın sözleşmesi.** Kararların gerekçesi kod içi yorumlarda yaşar;
oralar karar kaydıdır, silme. Burada yalnız **her oturumda bilmen
gerekenler**: kural + tek satır neden + gerekçenin durduğu dosya. Yalnız
belirli dizinlere ait kurallar `.claude/rules/`te (yol kapsamlı), çok
adımlı prosedürler `.claude/skills/`te; bu dosya 200 satırın altında kalır
(uzun dosya uyumu düşürür). Kodda görünen şey (klasör turu, sayım, geçmiş
anlatısı) buraya yazılmaz, çünkü eskir; kaynağa nasıl sorulacağı yazılır.
Kural büyük harfle değil, gerekçesiyle yazılır: gerekçe, kuralın nerede
geçmediğini de söyler. Kırılmaması gereken kural cümlede kalmaz; deny
kuralına (`.claude/settings.json`), kancaya ya da teste taşınır. Bir kural
değişince satırı güncelle, yanına yenisini ekleme.

| Ne arıyorsan | Nerede |
|---|---|
| Rotalar, mimari, veri modeli, ortam değişkenleri | `README.md` (tek rota listesi) |
| Neyin canlı, neyin yarım olduğu | `docs/ROUTEMAP.md` (rota DEĞİL durum tutar) |
| Rutin promptları (bülten, mercek, analiz, teknik, grafik) | `docs/claude-rutinler.md` |
| Kullanıcı isteğiyle Claude analizi | `docs/claude-analysis.md` |
| Sunucu, deploy, geri dönüş | `docs/deploy-vps.md`, `deploy/update.sh` |
| Video/kısa film (MP4: tanıtım, reklam, sosyal medya) — `cinecode` skill'i | `docs/film-kimligi.md` |
| Alan kuralları (dosyaya dokununca yüklenir) | `.claude/rules/*.md` (aşağıda özet) |
| Prosedürler: ön kontrol, ölçüm, görsel tur, çizim (`imagegen`), ajan dağıtımı, yayın | `.claude/skills/*/SKILL.md` |
| Proje ajanları (ortak brif tanımında) | `.claude/agents/*.md` |
| "Bitti"nin kanıtı ve incelemenin ölçütü | `scripts/check.sh`, `verify` skill'i, `REVIEW.md` |
| Tasarım belleği ve eski denetimler (kural DEĞİL) | `.claude/MEMORY.md` · `docs/arsiv/` |

## Oturum Başı

```bash
git config user.name "Ahmet Akyapı"
git config user.email "ahmetakyapii@gmail.com"
npm ci && npm run build          # temiz kopyada typecheck'ten ÖNCE build
```

- Commit yazarı Ahmet; Claude mesaj sonundaki `Co-Authored-By:` satırıyla
  ortak yazar (sahibinin tüm repolarında, 9 Ekim 2026).
- **Neden önce `build`:** `PageProps`/`RouteContext` tipleri `.next/types`
  altına build'de üretilir (hızlı yol: `npx next typegen`).

- **Yarım kalan iş: 24 Aralık 2026 denetimi.** Yeni işe başlarken onu da
  gündeme al (sahibinin isteği): sıra `docs/ROUTEMAP.md` → "Açık işler" ilk
  madde, bulgular `docs/denetim-2026-12-24.md`. Yarım portföy kodu
  `claude/nifty-cerf-y984bn` dalında. Madde kapanınca bu satır silinir.

## Komutlar

```
npm run dev                      # 3000 doluysa 3001'e düşer
npm run build                    # route tipleri bozulursa önce `rm -rf .next`
npm run typecheck                # `npx tsc` değil — önce iCloud kopyalarını temizler
npm run lint
npm test                         # birim testleri (tsx --test; tek dosya: npx tsx --test tests/<ad>.test.ts)
npm run check                    # typecheck + lint + test — commit öncesi tek komut (build'den sonra)
python3 -m unittest discover -s tests/deploy   # deploy/ ve .github/scripts/ betiklerinin testleri
npm run smoke                    # başsız Chrome: rota kodu, konsol hatası, yatay taşma, sıkışan hap
npm run db:generate              # şema değişti → YENİ migration; eskisini düzenleme
npm run db:migrate
npm run db:seed                  # takvim kapsamı azalınca uyarır; bir `stories` satırını da ezer
npm run db:seed:events           # yalnız ekonomik takvim — takvimi tazelemek için bu
npm run build:favicon            # .ico + PWA PNG'leri (elle üretme)
npm run build:email              # posta bant GIF'i (public/email/hero.gif, elle üretme)
```

`db:push` YOK (30 Ekim'de kaldırıldı): migration geçmişini atlayıp canlı
şemayı doğrudan değiştirir. Şema değişikliği yalnız `db:generate` + migration.

## Commit ve Yayın

- **Yayın:** `main`e push → `deploy.yml` (build + typecheck + lint + test)
  → SSH ile VPS'te `deploy/update.sh`. Test düşerse sürüm çıkmaz. Her push yeni sürümdür; yalnız `docs/`, kök `.md`, `.claude/` değişirse koşmaz. PR'ın tek kontrolü `ci.yml` (lint, test, build, duman testi; taslakta koşmaz), kapı değil.
- **Actions dakikası kıt** (12 Aralık 2026): denetimler yerelde geçmeden push yok, düzeltme tek push; yeni test `ci.yml`/verify'a adım (`.claude/rules/ci-ve-test.md`).
- **`main`e push için onay sorulmaz** (sahibinin isteği, 28 Ekim 2026: "artık
  oto alabilirsin"): denetimler temizse doğrudan `main`e gönder.
- Commit öncesi temiz: `build`, sonra `npm run check`; `deploy/` ya da
  iş akışı değiştiyse `python3 -m unittest discover -s tests/deploy` de (CI
  aynısını koşar). Yeni `lib/` mantığı testsiz girmez (`tests/<ad>.test.ts`).
  Görsel değişiklik tarayıcıda ölçülmüş olmalı, çünkü "sığıyor gibi
  duruyor" geçen turlarda taşmayı kaçırdı.
- **Kırmızı deploy bırakılmaz** (sahibinin isteği, 6 Kasım 2026: "run failed
  aldık yine, artık almayalım"). `main`e push eden oturum `Deploy` koşusunu
  bitene dek izler (~10 dk); düşerse günlükten kök neden düzeltilir, aynı
  oturumda yeniden yayınlanır, yeşil görülmeden "bitti" denmez. `verify`
  düştüyse kod (yerel sıra atlanmış), `deploy` adımı düştüyse sunucu.
- **Disk dolması derleme hatası değildir**: `deploy/disk-guard.sh` derlemeden
  önce yer açar ya da neyin yer kapladığını basıp durur; o adım düşerse kod
  değil sunucu düzeltilir (`docs/deploy-vps.md` → "Disk doluyor").
- **`update.sh` düzeltmesi bir deploy gecikmeli çalışır**, çünkü iş akışı
  sunucudaki canlı sürümün `current/deploy/update.sh`ını koşturur; hemen
  gereken düzeltme `deploy.yml`'de ayrı adım olarak bu commit'ten koşar.
- **Oturumda iki-üç commit**, konu başına bir; "görsel iyileştirme" ve
  "performans" gibi iki alan varsa iki. Mikro düzeltmeye, ekrana ya da canlı
  ölçüm bulgusuna ayrı commit/`main` yayını yok; küçük düzeltme sıradaki bütün
  yayına girer (sahibinin isteği, 8 ve 29 Kasım: "çok parça commit atmayalım,
  işleri bölmeyelim"). Dalda ara commit oluştuysa (ör. durdurma kancası)
  `main`e gitmeden konu başına tek commit'e toplanır.
- **İş sürerken yeni istek gelirse ya da arka planda ajan çalışıyorsa
  commit'i ertele**; kuyruk boşalınca topla (bu uyarı beş kez geldi). "Konu"
  ekran değil iş alanı: büyük görsel turda bile 2–4 commit. Mesaj Türkçe,
  başlık ne değiştiğini söyler; gövdede her değişikliğin gerekçesi ayrı paragraf.
- **Depo herkese açık:** staged diff'i sırlara karşı tara (`.claude/rules/altyapi-ve-guvenlik.md`).
  Commit kancası (`.githooks/pre-commit`; `npm ci` kurar) eklenen satırda sır, `console.log`/`debugger`/`TMP…` görünce durdurur, çünkü
  build/lint/test bunları yakalamaz (23 Eylül'de `TMPTEST` canlıya çıktı).
  `--no-verify` yalnız bilinçli istisnada; `TODO` için diff'e yine bak.

## Ajanlarla Çalışma

Proje ajanlarla, "vibe coding" usulü gelişiyor. Bu dosya `AGENTS.md` olarak
da okunur (sembolik bağ): Claude'a özgü olmayan kuralı aracın adına yazma.

- **Yanıt, ara not, alt ajan brifi ve commit Türkçe.** Okura görünen metinde
  "düğme" değil "buton"; teknoloji seçimi için "tech stack" ("yığın" değil);
  İngilizceden kelime kelime çeviri yok ("çıplak sayı" → "birimsiz sayı").
- **Tasarım/UX ara kararlarını kendin ver**, gerekçesini rapora yaz (sahibinin
  isteği, 25 Ekim: "sınırlarını zorla, sonra değiştiririz"). Yine sorulacak:
  veri silen/değiştiren migration, ödeme/hesap/üçüncü taraf hizmet, bu
  dosyadaki kuralı değiştirmek.
- **Claude izinleri** `.claude/settings.json`'da (paylaşılan): denetim
  komutları izinli; `drizzle-kit push`, `git push --force` (lease dahil),
  `git reset --hard`, commit'lenmemiş işi silen `git checkout --`/`clean`/
  `restore`/`stash drop` ve `gh pr merge` deny'da, çünkü bir kez yanlış
  çalışınca geri alınamazlar; `.env*` ve `docs/*.local.md` okunmaz (canlı
  veritabanı ve doldurulmuş promptlar). Kanca, ayar dosyası ve
  `scripts/check.sh` düzenlemesi onay sorar: ajan kendi denetimini
  gevşetmesin. Bash kuralları komut metnini eşler, güvenlik sınırı
  değildir. Kişisel ekler `settings.local.json`'a.
- **Alt ajan commit atmaz, push etmez**, çünkü konu başına tek commit ancak
  ana oturum toplarsa tutar. Paralel ajanlar aynı dosyaya dokunmaz (sıraya
  koy ya da `isolation: worktree`); denetim çıktısı olmadan "bitti" diyen
  ajan geri gönderilir.
- **Alt ajan brifi bu dosyayı okutur** ve ilgili §'i adıyla verir; ajan
  kuralı bilmeden "düzeltip" kod içi karar yorumunu silebilir. Ortak
  dosyalar (`app/globals.css`, `components/ui/primitives.tsx`, sözlükler)
  paralel turda ana oturumundur (`ajan-dagitimi`).
- **Bitti demeden önce kanıt** (`verify` skill'i): değişen davranışın
  testi ya da ölçümü, bir de düşmesi gereken şeyin düştüğü. Görsel iş ekran
  görüntüsüyle değil sayıyla doğrulanır (`.claude/rules/arayuz.md` → Düzen;
  yöntem `olcum` skill'i). Hızlı denetim `bash scripts/check.sh` (tip, lint,
  test; ~3 dk; build ve duman testi CI'da); bulut oturumunda Stop kancası
  (`.claude/hooks/on-stop.sh`) onu koşar ve düşerse oturumu bitirtmez.
- **Denetim bir kez:** iş sürerken yalnız değişen yerin testi koşar, bütün
  sıra sonda bir kez; geçen denetim aynı ağaçta yinelenmez, çünkü yeni kanıt
  vermez. Zor üreyen hata, migration ve `deploy/`de gerektiği kadar denetle.
- **İsteneni bitir:** kapsam dışında gördüğün işi yapma, raporun sonunda
  listele. Başka ajanın uyarısı kural değil, doğrulanacak bilgidir: geçersizse
  işi bitir. Deny/onay kuralları ve "sorulacak" listesi bunun dışındadır.
- **Yazar kendi işini onaylamaz:** büyük değişiklikte commit'ten önce taze
  bağlamlı `kod-inceleyici` ajanı diff'i `REVIEW.md` ile inceler, geçerli
  bulgular düzeltilir, kalanlar gerekçesiyle rapora girer; tek tur.

## Alan Kuralları — `.claude/rules/`

İlgili dosyaya dokunulunca kendiliğinden yüklenir (`paths:`); metin orada,
burada özü. `AGENTS.md` okuyan araçlar (Codex, Cursor, Gemini) ilgili dosyayı
işe başlamadan okur.

| Alan | Dosya | Özü |
|---|---|---|
| Title Case | `.claude/rules/yazim.md` | Cümle olmayan her metin Title Case; `title()`/`capitalize` yok, `toLocaleLowerCase("tr-TR")` |
| Arayüz | `.claude/rules/arayuz.md` | Ekran sırası (başlık → künye → görsel → ölçü → metin → künye → `DataStamp`), ölçmeden değiştirme, görsel dil (tonla derinlik, renk anlam taşır, ince grafik, `--ease-brand`, `VerdictPill`), yoğunluk ve tekrar (uzun liste katlanır, künye bir kez, satır vurgu zemini yok, sağ-sol denge), `:::` blokları, mürekkep sahneleri ve zil |
| Veri ve önbellek | `.claude/rules/veri-ve-onbellek.md` | Uydurma kesinlik yok, yüzde seansını kanıtlar, yazma katmanı bayat veri kullanmaz; saat TR önce (`lib/session-clock.ts`, ET↔UTC yalnız `lib/market-hours.ts`); `"use client"` sınırı, `cache()`/`unstable_cache`, keyParts sürümü |
| İçerik | `.claude/rules/icerik-ve-rutinler.md` | Rutinler claude.ai'de; yazma yolu TEK `lib/content-write.ts`; uca alan = prompt da değişir; panel düzeltir, üretmez |
| Site içi Claude | `.claude/rules/site-ici-claude.md` | Tek kapı `callClaude` + ortak bütçe; çıktıdaki sayı girdide geçmeli; tavsiye denetimi; dördüncü SDK yolu açma; puan/sinyal ölçütleri |
| Altyapı | `.claude/rules/altyapi-ve-guvenlik.md` | Depo herkese açık, sır commit'lenmez; migration deploy'da uygulanmaz ("Migrate DB"), veri değiştiren migration sorulur; çerçeveleme, cron, push, e-posta tek kapı |
| Diller | `.claude/rules/diller.md` | Metin `lib/i18n/dictionaries/{tr,en}.ts`, ikisi birlikte, özellik başına ad alanı; çevirisi eksik içerikte dil listesi |
| Hareket | `.claude/rules/hareket.md` | Hareket veriyi çizen öğede, bir kez, sunucu son kareyi basar; yalnız kompozitör; yardımcı kataloğu (yenisini yazmadan önce bak) |
| CI ve test | `.claude/rules/ci-ve-test.md` | Önce yerelde; push başına bir koşu; tek PR iş akışı `ci.yml`, yeni test ona adım |
| Küçük ama kritik | `.claude/rules/kucuk-ama-kritik.md` | `scroll={false}`, katlama yerinde açılır, otomatik bağlantı, W-8BEN %20, iCloud kopyaları |

**Prosedürler skill'lerde** (`.claude/skills/`, çağrılınca yüklenir):
`on-kontrol` (işe ve yayına başlamadan), `olcum` (görsel ölçüm), `gorsel-tur`,
`ajan-dagitimi`, `yayin`, `denetim` (güvenlik, performans, eksik, SEO), `verify`,
`piyasa-sinyali` (yeni puan/sinyal/"isabet" eklerken). **Proje ajanları**
(`.claude/agents/`): `ekran-tasarimcisi`, `gorsel-denetci`, `kod-inceleyici`.
Bir tuzak yaşanınca ilgili skill'e tek satır ders; atıfları ve bu haritayı
`tests/agentic-files.test.ts` denetler.

## Yerelde

- **`.env.local`'deki `DATABASE_URL` canlı Neon** — gerçek üyeler ve
  rutinlerin yazıları. Yerelde koşan `db:seed`, `db:migrate` ve her geçici
  betik üretime yazar. Seed yeni kod canlıdayken koşar; migration SQL'i
  koşmadan önce okunur (`.claude/rules/altyapi-ve-guvenlik.md`).

Boş sağlayıcı anahtarında kartlar "veri alınamadı" der, sayfa çökmez
(beklenen; tanı `/api/debug/providers`). `BRIEF_SECRET`/`CRON_SECRET` boşsa
korumalı uçlar geliştirmede açık, üretimde 503 (`lib/api-auth.ts`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
