import type { ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { ChangePill, LogoTile } from "@/components/ui/primitives";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { verdictLabel } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import { technicalHref } from "@/lib/technical";
import { leadDistance, type PlanFacts, type PlanStatusKind } from "@/lib/technical-plan-status";
import { formatPercentPlain, formatPrice } from "@/lib/utils";
import { PlanMiniBand, PlanStatusPill } from "./PlanState";
import styles from "./PlanStatusList.module.css";

/** Telefonda açık karo sayısı; kalanı yerinde açılan anahtarın arkasında
 *  (arayuz.md → "Uzun liste ilk 5–10 satır"). Liste duruma göre sıralı,
 *  katlanan kuyruk çoğunlukla "Alım Yok". 10 → 6 (21 Aralık 2026): satır
 *  44 pikselden ~110 piksellik karoya büyüdü. */
const PHONE_ROWS = 6;

export type PlanStatusItem = {
  symbol: string;
  name: string;
  logoUrl: string | null;
  kind: PlanStatusKind;
  /** Kartla AYNI durum hesabı (`planFacts`): fiyat, görüş, seviyeler. */
  facts: PlanFacts;
  /** Günlük değişim; kotasyon yokken fotoğraftaki (kartla aynı kural). */
  changePct: number | null;
};

/**
 * AÇILIŞIN ASIL İÇERİĞİ — her hisse, logosu ve planının durumu (19 Aralık
 * 2026, Mobil Tur 3).
 *
 * Sahibinin sözü (telefon ekran görüntüsüyle): "Buranın da ilk açılırken ne
 * yaptığı anlaşılmıyor, şirketler gözükmüyor." 390'da ilk ekran başlık,
 * iki katlı künye ("Son Yayın", "Alım Bölgesine Uzaklık") ve dört sayılık
 * görüş dağılımıydı; ilk şirket y≈550'de, kartın içinde başlıyordu ve
 * "hangisi şimdi alım bölgesinde" sorusu ancak on beş kartı tek tek
 * okuyarak cevaplanıyordu. Şimdi kapağın görseli bu liste: logo + sembol +
 * durum etiketi, ŞİMDİ OKUNACAK OLAN ÖNCE (`sortByStatus`), satır analize
 * gider. Etiket kartın etiketiyle aynı fonksiyondan (`planFacts`).
 * Dağılım sayıları (AL/TUT/SAT) hemen alttaki süzgecin üstünde zaten
 * yazılı; kapakta ikinci kez durmuyor.
 *
 * DEĞİŞTİ: KAPAĞIN ALTINDA TAM GENİŞLİK PANO (21 Aralık 2026; sahibinin
 * sözü, 1440 ekran görüntüsüyle: "ustte teknik analiz ve saginda aciklamasi
 * olsun planlarin durumu altinda olsun fiyati gunluk degisimi al tut hedef
 * gibi durumlari yazsin cok daha gorsel ele alalim bu hali cok zayif").
 * Liste kapağın sağ yarısında iki sütundu ve her satır yalnız logo, sembol
 * ve hap taşıyordu; sol yarının altı boştu. Artık kapak tek satırlık bant
 * (`DirectoryHeader compact`), bu pano onun alt satırında tam genişlikte:
 * her hisse bir karo — kimlik ve görüş (`VerdictPill`), fiyat ve günlük
 * değişim (`ChangePill`), stop–bölge–hedef mini şeridi üstünde fiyatın yeri
 * (`PlanMiniBand`, kartın şeridiyle aynı geometri) ve durum etiketiyle en
 * anlamlı uzaklık (`leadDistance`). Veri kartlarla aynı: aynı fiyat, aynı
 * `planFacts`; yeni istek yok. Izgara `auto-fill`, telefonda tek sütun.
 */
export function PlanStatusList({ items, aside, notice, locale, t }: {
  items: readonly PlanStatusItem[];
  /** Başlığın sağındaki künye (yayın saati, sıradaki yayın). */
  aside?: ReactNode;
  /** Veri bildirimi (gecikme, seans dışı) — başlığın altında tek satır. */
  notice?: ReactNode;
  locale: Locale;
  t: Dictionary;
}) {
  const hidden = Math.max(0, items.length - PHONE_ROWS);
  return (
    <section className={styles.host} aria-labelledby="plan-status-title">
      <div className={styles.head}>
        <h2 id="plan-status-title" className={styles.title}>
          {t.planStatus.listTitle}
          <span className={styles.count}>{t.planStatus.boardCount.replace("{n}", String(items.length))}</span>
        </h2>
        {aside}
      </div>
      {notice}
      <FoldToggle
        id="plan-durumlari"
        phone
        hiddenCount={hidden}
        more={t.technical.foldMore.replace("{n}", String(hidden))}
        less={t.technical.foldLess}
      >
        <ul className={styles.list}>
          {items.map((item, index) => {
            const lead = leadDistance(item.facts);
            return (
              <li key={item.symbol} data-fold={index >= PHONE_ROWS || undefined}>
                <Link href={technicalHref(item.symbol)} prefetch={false} className={styles.tile}>
                  <LogoTile symbol={item.symbol} logoUrl={item.logoUrl} size="md" className={styles.logo} />
                  <span className={styles.id}>
                    <b>{item.symbol}</b>
                    <VerdictPill verdict={item.facts.verdict} label={verdictLabel(item.facts.verdict, t)} size="xs" />
                  </span>
                  <span className={styles.quote}>
                    <b className="numeral">{formatPrice(item.facts.price, locale, { currency: true })}</b>
                    {item.changePct !== null && <ChangePill changePct={item.changePct} locale={locale} size="sm" />}
                  </span>
                  <PlanMiniBand facts={item.facts} className={styles.band} />
                  <span className={styles.foot}>
                    <PlanStatusPill kind={item.kind} t={t} />
                    {lead && (
                      <span className={styles.lead} data-tone={lead.tone}>
                        <span>{t.planStatus.distance[lead.key]}</span>
                        <b className="numeral">{formatPercentPlain(lead.pct, locale, 1)}</b>
                      </span>
                    )}
                  </span>
                  <span className="sr-only"> · {item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </FoldToggle>
    </section>
  );
}
