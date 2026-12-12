---
paths:
  - ".github/**"
  - "tests/**"
  - "scripts/smoke.mjs"
  - "package.json"
---

# CI ve Test (12 Aralık 2026)

GitHub Actions dakikaları kıt: hesap kotasının %90'ı 12 Aralık'ta doldu,
sayaç ayın 1'inde sıfırlanıyor. Sahibinin bütün repolarında aynı kural
(sahibinin isteği: "testleri azaltsınlar", "yeni test işi eklense bile
tutarlı olsun").

- **Önce yerelde.** Push'tan önce `npm run build`, `npm run check` ve
  `deploy/`/iş akışı değiştiyse `python3 -m unittest discover -s tests/deploy`
  yerelde geçer. CI hatayı ilk bulan yer değil, son kontrol.
- **Push başına bir koşu, düzeltme commit commit gönderilmez.** Kırmızı
  koşunun düzeltmesi yerelde doğrulanır, tek push'la gider. Az ve büyük PR:
  iş küçük PR'lara bölünmez.
- **Tek PR iş akışı:** `.github/workflows/ci.yml`, tek iş. Şekil: kurulum
  (npm önbellekli) → lint → birim testleri → build → typecheck → duman
  testi. Taslak PR'da koşmaz; hazır olunca "Ready for review". `main`de
  kapı `.github/workflows/deploy.yml` → verify, aynı denetimler.
- **Yeni test** yalnız gerçek bir davranışı koruyorsa eklenir; hızlı olur,
  ağ ve veritabanı istemez. Var olan adıma girer (`tests/*.test.ts` →
  `npm test`); gerekiyorsa `ci.yml`'e ve `deploy.yml` → verify'a ADIM olarak
  eklenir. Yeni iş akışı, yeni iş, matrix açılmaz.
- Yalnız `docs/`, kökteki `.md` ve `.claude/` değişince ne CI ne yayın
  koşar (`paths-ignore`). `content/` hariç değil: uygulama okuyor.
- Her iş akışında `timeout-minutes` ve `concurrency` olur. Elle tetiklenen
  ve zamanlanmış işler (`links.yml`, `database.yml`, …) bu kuraldan önce
  de ayrı; yenisi gerekirse yalnız `workflow_dispatch`/`schedule` ile açılır.
