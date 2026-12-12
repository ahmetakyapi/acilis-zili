import styles from "../stock.module.css";
import depth from "./depth.module.css";
import { Panel, PanelHeader } from "@/components/ui/primitives";
import { getStatus, getSymbolNames } from "@/lib/data";
import { type Dictionary, type Locale } from "@/lib/i18n";
import { getDisplayQuote } from "@/lib/providers";
import { COMPLIANCE_THRESHOLD, screenCompliance } from "@/lib/compliance";
import { getKeyMetrics } from "@/lib/providers/finnhub";
import { cn, formatPercentPlain, NO_VALUE } from "@/lib/utils";

/**
 * Katılım taraması — faaliyet alanı + AAOIFI finansal eşikleri.
 * Sonuç bir fetva değil, ön elemedir; kartın altındaki not bunu söyler.
 */
export async function ComplianceCard({
  symbol,
  locale,
  t,
}: {
  symbol: string;
  locale: Locale;
  t: Dictionary;
}) {
  const status = await getStatus();
  const [metricsResult, quoteResult, meta] = await Promise.all([
    getKeyMetrics(symbol),
    getDisplayQuote(symbol, status),
    /* PARA BİRİMİ ŞART — MetricsCard'daki gerekçenin aynısı (500 satır
       yukarıda). Metrik ucu hisse başı değerleri ana borsanın parasında
       veriyor, fiyat dolar; kart ikisini bölüp SKHY'de %47.685 gibi
       imkânsız oranlar, PDD ve NTES'te yanlış "Geçemiyor" basıyordu.
       `getSymbolNames` istek içinde önbellekli, sayfa başı zaten çağırıyor. */
    getSymbolNames([symbol]),
  ]);

  const metrics = metricsResult.ok ? metricsResult.data : null;
  const price = quoteResult.ok ? quoteResult.data.price : null;
  const currency = meta[symbol]?.currency ?? null;

  const result = screenCompliance({
    symbol,
    price,
    currency,
    bookValuePerShare: metrics?.bookValuePerShare ?? null,
    debtToEquity: metrics?.debtToEquity ?? null,
    cashPerShare: metrics?.cashPerShare ?? null,
    /* Ölçülerin bu hisseye ait olduğunu sınamak için — gerekçe
       lib/compliance.ts → `ComplianceInputs.low52`. Gösterilmiyorlar. */
    low52: metrics?.low52 ?? null,
    high52: metrics?.high52 ?? null,
  });

  const verdictLabel =
    result.verdict === "pass"
      ? t.stock.compliancePass
      : result.verdict === "fail"
        ? t.stock.complianceFail
        : t.stock.complianceReview;

  const verdictClass =
    result.verdict === "pass"
      ? "bg-up-wash text-up"
      : result.verdict === "fail"
        ? "bg-down-wash text-down"
        : "bg-surface-elevated text-body";

  /* HİÇBİR ÖLÇÜT YOKSA TEK SAKİN SATIR (29 Kasım 2026, Görsel Tur 9;
     sahibinin telefon görüntüsü, canlı ANT). Yeni halka arzda kart iki ayrı
     "taranamadı / alınamadı" cümlesi ve gri "İnceleme Gerekir" rozeti
     basıyordu: ortada incelenecek bir sonuç yokken bir hüküm rozeti ve aynı
     eksikliği iki kez söyleyen iki paragraf. Faaliyet alanı da oranlar da
     bilinmiyorsa (yabancı para birimi dalı hariç; o başka bir neden) rozet
     basılmıyor, iki cümle tek cümleye iniyor; fetva katlaması yerinde.
     Ölçüm (sahte ANT, 390): kart ~200 → 171 piksel. */
  const nothingKnown = !result.businessKnown && !result.ratiosKnown && !(currency && currency !== "USD");

  const ratios: [string, number | null][] = [
    [t.stock.complianceDebt, result.debtRatio],
    [t.stock.complianceCash, result.cashRatio],
  ];

  return (
    /* `flex-1` orta sütunun ARTAN YERİNİ bu kart yutuyor; gerekçe sütunun
       kendi yorumunda. `flex flex-col` olmadan `flex-1` yalnızca dış
       yüksekliği büyütürdü — içerik üstte kalsın diye gövde de esneyebilir
       durumda. */
    <Panel className={styles.compliancePanel}>
      {/* HÜKÜM BAŞLIĞIN YANINDA. Rozet gövdenin ilk satırıydı ve kendi
          satırını tümüyle işgal ediyordu: 28 piksel rozet + 14 piksel
          aralık, üstünde de başlığın 16 piksellik alt dolgusu. Yani kartın
          tek cümlelik cevabı, başlıktan 58 piksel aşağıda başlıyordu.
          Başlığın `action` yuvası tam bunun için var ve komşu Analist
          kartında aynı rol aynı yerde duruyor (orada da rozet başlığın
          sağında). Ölçek de oraya uyduruldu: `text-tiny`, `py-0.5`.
          Dar ekranda `flex-wrap` rozeti kendiliğinden alt satıra indiriyor,
          başlık kesilmiyor. Ölçüldü: kart 264 → 214 piksel. */}
      <PanelHeader
        title={t.stock.compliance}
        className="pb-1.5"
        action={
          nothingKnown ? undefined : <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-0.5 text-tiny font-semibold",
              verdictClass,
            )}
          >
            {verdictLabel}
          </span>
        }
      />
      <div className={styles.complianceBody}>
        {nothingKnown ? (
          <p className="mt-2.5 text-xs leading-relaxed text-muted">{t.stock.complianceNoData}</p>
        ) : (
        <>
        {result.businessReasonKey && (
          <p className="mt-2.5 text-xs leading-relaxed text-body">
            {t.stock.complianceReasons[result.businessReasonKey]}
          </p>
        )}

        {/* FAALİYET ALANI TARANAMADIYSA BUNU SÖYLE. Alt sektör yalnızca
            endeks tohumundan geliyor ve tohumda olmayan sembolde A kriteri
            hiç çalışmıyor. Eskiden bu sessizdi: kart üç ölçütten ikisine
            bakıp "Ön Elemeyi Geçiyor" diyordu ve tam da taramanın var olma
            sebebi olan kategorilerde yanılıyordu (DKNG bahis, SOFI faizli
            kredi — ikisi de geçiyor görünüyordu). Artık hüküm "İnceleme
            Gerekir" ve eksiğin ne olduğu burada yazılı. */}
        {!result.businessKnown && (
          <p className="mt-2.5 text-xs leading-relaxed text-body">
            {t.stock.complianceNoSector}
          </p>
        )}

        {result.ratiosKnown ? (
          <dl className={styles.complianceRatios}>
            {ratios.map(([label, value]) => {
              const over = value !== null && value >= COMPLIANCE_THRESHOLD;
              const width =
                value === null
                  ? 0
                  : Math.min((value / COMPLIANCE_THRESHOLD) * 100, 100);
              return (
                /* `dt` VE `dd` GRUBUN DOĞRUDAN ÇOCUĞU (14 Ekim). İkisi bir
                   ara `div`in içindeydi; `dl > div > div > dt` geçersiz bir
                   tanım listesi ve axe hisse sayfasında "definition-list" +
                   dört "dlitem" ihlali veriyordu (ekran okuyucu terimi
                   değeriyle eşleyemiyor). Çubuk ve ölçek ikinci `dd`:
                   aynı terimin ikinci tanımı, yani "eşiğe ne kadar yakın".
                   Görünüm aynı — ara kutunun 7 piksellik aralığı değerin
                   üst boşluğu oldu (stock.module.css → `.complianceValue`). */
                <div key={label} className={styles.complianceRatio}>
                  <dt className="text-tiny leading-tight text-muted">
                    {label}
                  </dt>
                  <dd
                    className={cn(
                      "numeral text-xs font-semibold",
                      styles.complianceValue,
                      over ? "text-down" : "text-strong",
                    )}
                  >
                    {/* Yüzde işareti sözlüğe değil biçimlendiriciye ait:
                        elden yazılan "%" iki dilde de sonda kalıyordu
                        ("12,3%"), oysa Türkçede önde yazılır. */}
                    {value !== null
                      ? formatPercentPlain(value, locale, 1)
                      : NO_VALUE}
                  </dd>
                  {/* Eşiğe ne kadar yakın — çubuk %33'te dolar */}
                  <dd>
                    <div className={styles.complianceTrack}>
                      <div
                        data-motion-draw="line"
                        className={cn("h-full", over ? "bg-down" : "bg-up")}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <div className={styles.complianceScale}><span className="numeral">0</span><span>{t.stock.complianceLimit} <b className="numeral">{formatPercentPlain(COMPLIANCE_THRESHOLD, locale, 0)}</b></span></div>
                  </dd>
                </div>
              );
            })}
              {/* Yüzde işareti biçimlendiriciye ait — kartın 18 satır
                  yukarısındaki kural bunu açıkça yazıyor ve oranların
                  kendisi ona uyuyor. Sınır satırı atlanmıştı: elden yazılan
                  "%" iki dilde de önde kalıyordu, oysa İngilizcede sonda
                  yazılır ("33%"). `digits: 0` şart — varsayılan 1 olduğu için
                  argümansız çağrı "%33,0" basardı. */}
          </dl>
        ) : currency && currency !== "USD" ? (
          /* Oranlar bilerek hesaplanmadı: pay ana borsanın parasında, payda
             dolar. Kur uydurulmuyor; gerekçe lib/compliance.ts → `currency`. */
          <p className="mt-3 text-xs text-muted">
            {t.stock.complianceForeignCurrency}{" "}
            <span className="numeral font-semibold text-body">({currency})</span>
          </p>
        ) : (
          <p className="mt-3 text-xs text-muted">{t.stock.complianceUnknown}</p>
        )}
        </>
        )}

        {/* İKİ UYARI KATLANDI — kart artık ÜÇ KOLONUN BOYUNU BELİRLİYOR.
            Ölçüldü: şerit 580 piksel ve bu boyu orta sütun kuruyor; sol
            (metrikler) ve sağ (analist) kartların içeriği 310-340'ta bitip
            altlarında ~240 piksel boş kalıyordu. Kartın 315 pikselinin 120'si
            bu iki paragraftı.

            EN ÖNEMLİ CÜMLE AÇIKTA: "Bu bir fetva değildir" katlanan yerin
            değil, tetikleyicinin kendisi. Katlanan şey o cümlenin
            AÇIKLAMASI ve taranamayan ölçüt — ikisi de sayfada duruyor, bir
            tık ötede. Uyarıyı tümüyle gizlemek dini uyum ekranında kabul
            edilebilir olmazdı.

            `<details>` KALIYOR, istemci durumu değil: katlama JS gelmeden de
            çalışıyor — emsali components/today/BriefBody.tsx. */}
        {/* 10 Kasım: katlama sayfanın ORTAK katlama dilinde (`depth.how`:
            mavi etiket + sonda ok; "Nasıl Okunur" ile aynı). Önce kendi
            biçimi vardı (soluk metin, başta dönen "›"): aynı sayfada üçüncü
            bir katlama görünümü. Dokunma alanı `.how`ın kuralından
            (dokunmatikte 44). */}
        <details className={depth.how}>
          <summary>{t.stock.complianceNotFatwa}</summary>
          <p>{t.stock.complianceDisclaimer}</p>
          <p>{t.stock.complianceMissing}</p>
        </details>
      </div>
    </Panel>
  );
}
