# İnceleme Talimatı

<!-- Kod incelemesi (/code-review, Code Review, `kod-inceleyici` ajanı) bunu
okur. Kısa kalır; kurallar CLAUDE.md ve .claude/rules/ içinde. -->

Bu depoda hata demek şunlardan biri; her biri Önemli'dir:

- **Yanlış ya da bayat sayı gerçekmiş gibi görünür**: yüzde başka seansa
  dayanır, gece fiyatı kapanış sanılır, ADS oranı ters çevrilir, model girdide
  olmayan bir sayı yazar (`lib/ai-grounding.ts` atlanır).
- **Bir üye başkasının portföyünü, notunu ya da hesabını görür**: sahiplik
  denetimi olmayan uç ya da Server Action, önbellek anahtarında kullanıcı yok.
- **Üyeye yön veren metin tavsiye çizgisini geçer** (al/sat = SPK'ya göre
  yatırım danışmanlığı; `lib/advice-guard.ts`). Sahip istisnası üyeye sızar.
- **Sır herkese açık depoya girer** ya da istemciye taşınır.
- **Bir betik canlı veritabanına (VPS Postgres) ya da Neon yedeğine yazar**: seed/migration doğrulamada koşar, veri
  değiştiren migration sorulmadan girer.

Kurallar:

- Davranış hakkındaki her iddia dosya ve satırla kanıtlanır.
- Hata bir desenin parçasıysa söyle (aynı uç ailesi, aynı bileşen tipi);
  bütün örnekleri düzeltilsin.
- Saat ya da seans mantığı değişince `tests/trading-phase.test.ts`ın gece,
  ara, tatil ve yaz saati örneklerine bak. İstem değişince önbellek anahtar
  sürümü arttı mı (`tests/claude-prompt-rules.test.ts`).
- Kod içi karar yorumu silinmiş ya da gerekçesiz değişmişse bulgu.
- Kilit dosyaları, `drizzle/meta`, üretilmiş görseller ve CI'ın denetlediği
  şeyi (tip, lint, birim testi) atla.
- Üslup ve adlandırma Ufak Not'tur; en çok beş. İnceleme tek turdur;
  sahibi yeniden isterse yalnız değişene bak.
