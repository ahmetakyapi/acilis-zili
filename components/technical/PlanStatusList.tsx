import type { ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { FoldToggle } from "@/components/ui/FoldToggle";
import { ChangePill, LogoTile } from "@/components/ui/primitives";
import { VerdictPill } from "@/components/ui/VerdictPill";
import { verdictLabel } from "@/lib/analysis";
import type { Dictionary, Locale } from "@/lib/i18n";
import { technicalHref } from "@/lib/technical";
import { groupByStatus, leadDistance, type PlanFacts, type PlanStatusKind } from "@/lib/technical-plan-status";
import { formatPercentPlain, formatPrice } from "@/lib/utils";
import { PlanMiniBand } from "./PlanState";
import styles from "./PlanStatusList.module.css";

/** Telefonda açık satır sayısı; kalanı yerinde açılan anahtarın arkasında
 *  (arayuz.md → "Uzun liste ilk 5–10 satır"). Gruplar duruma göre sıralı,
 *  katlanan kuyruk çoğunlukla "Alım Planı Yok". 6 → 8 (22 Aralık 2026):
 *  ~110 piksellik karo ~64 piksellik iki katlı satıra indi. Eşiğin
 *  tamamen ötesinde kalan grup başlığıyla birlikte katlanır. */
const PHONE_ROWS = 8;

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
  *
 * DEĞİŞTİ: DURUMA GÖRE GRUPLU, SATIR SATIR (22 Aralık 2026; sahibinin
 * sözü, panonun ekran görüntüsüyle: "Bu biraz karışık olmamış mı sence").
 * Yirmi eşit karo; her karoda logo, sembol, fiyat, değişim, görüş hapı,
 * renkleri açıklanmamış şerit, durum hapı ve uzaklık — sekiz şey eşit
 * ağırlıkta. Şimdi:
 *   · beş grup (`groupByStatus`), başlık durumu ve sayıyı BİR KEZ söyler,
 *     satırdaki durum hapı kalktı; "Stop Uyarısı" en üstte, kırmızı zeminde;
 *   · satır iki katlı ve her satırda aynı: logo | sembol + görüş, fiyat +
 *     değişim | şerit | tek sayı (`leadDistance`, etiketi yönüyle). Her
 *     metin tek satır, taşan kırpılır: satır yükseklikleri eşit (önceki
 *     karoda "Hedefin Üstünde %0,5" iki satıra kırılıyordu);
 *   · şeridin dili başlığın altında bir kez anlatılır (lejant: Stop · Alım
 *     Bölgesi · Hedef · Son Fiyat), satırdaki şerit etiketsiz kalır;
 *   · görüş hapının önünde "Görüş" künyesi (1 Ocak 2027: yalnız ekran okuyucuda) ve lejantta tek cümle: görüş
 *     Claude'un genel değerlendirmesi, grup fiyatın plana göre yeri. "TUT"
 *     hapının "Alım Bölgesinde" grubunda durması çelişki değil: rutinde TUT
 *     karışık görünümdür ve alım bölgesi "buraya gelirse" seviyesidir
 *     (docs/claude-rutinler.md → 5A, 5C). Görüşlerin kendisi değişmedi.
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
  /* Her grubun ilk satırının listedeki sırası (telefon katlaması için). */
  const groups = groupByStatus(items).map((group, index, all) => ({
    ...group,
    first: all.slice(0, index).reduce((sum, prev) => sum + prev.items.length, 0),
  }));
  const legend = t.planStatus.legend;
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
      {/* LEJANT: şeridin dört işareti, şeridin kendi çiziminin küçüğü
          (aynı tonlar); altında görüşle grubun farkı tek cümle. */}
      <div className={styles.legend}>
        <ul className={styles.keys}>
          <li><span className={styles.keyTick} data-kind="stop" aria-hidden />{legend.stop}</li>
          <li><span className={styles.keyZone} aria-hidden />{legend.zone}</li>
          <li><span className={styles.keyTick} data-kind="target" aria-hidden />{legend.target}</li>
          <li><span className={styles.keyDot} aria-hidden />{legend.price}</li>
        </ul>
        <p className={styles.note}>{legend.note}</p>
      </div>
      <FoldToggle
        id="plan-durumlari"
        phone
        hiddenCount={hidden}
        more={t.technical.foldMore.replace("{n}", String(hidden))}
        less={t.technical.foldLess}
      >
        <div className={styles.groups}>
          {groups.map(({ first, ...group }) => {
            return (
              <section
                key={group.key}
                className={styles.group}
                data-tone={group.tone}
                data-fold={first >= PHONE_ROWS || undefined}
                aria-labelledby={`plan-group-${group.key}`}
              >
                <header className={styles.groupHead}>
                  <h3 id={`plan-group-${group.key}`} className={styles.groupTitle}>
                    {group.key === "stop" ? (
                      <WarningCircle className={styles.groupIcon} weight="fill" aria-hidden />
                    ) : (
                      <span className={styles.groupDot} aria-hidden />
                    )}
                    {t.planStatus.group[group.key]}
                    <span className={`${styles.groupCount} numeral`}>{group.items.length}</span>
                  </h3>
                  <p className={styles.groupHint}>{t.planStatus.groupHint[group.key]}</p>
                </header>
                <ul className={styles.list} data-n={group.items.length <= 4 ? group.items.length : undefined}>
                  {group.items.map((item, index) => (
                    <PlanRow key={item.symbol} item={item} folded={first + index >= PHONE_ROWS} locale={locale} t={t} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </FoldToggle>
    </section>
  );
}

function PlanRow({ item, folded, locale, t }: { item: PlanStatusItem; folded: boolean; locale: Locale; t: Dictionary }) {
  const lead = leadDistance(item.facts);
  return (
    <li data-fold={folded || undefined}>
      <Link href={technicalHref(item.symbol)} prefetch={false} className={styles.row}>
        <LogoTile symbol={item.symbol} logoUrl={item.logoUrl} size="md" className={styles.logo} />
        <span className={styles.id}>
          <b>{item.symbol}</b>
          <span className={styles.view}>
            <span className={styles.viewLabel}>{t.planStatus.view}</span>
            <VerdictPill verdict={item.facts.verdict} label={verdictLabel(item.facts.verdict, t)} size="xs" />
          </span>
        </span>
        <span className={styles.quote}>
          <b className="numeral">{item.facts.price === null ? "—" : formatPrice(item.facts.price, locale, { currency: true })}</b>
          {item.changePct !== null && <ChangePill changePct={item.changePct} locale={locale} size="sm" />}
        </span>
        <PlanMiniBand facts={item.facts} className={styles.band} />
        <span className={styles.lead} data-tone={lead?.tone}>
          <span className={styles.leadLabel}>{lead ? t.planStatus.distance[lead.key] : t.planStatus.label[item.kind]}</span>
          <b className="numeral">{lead ? formatPercentPlain(lead.pct, locale, 1) : "—"}</b>
        </span>
        <span className="sr-only"> · {item.name} · {t.planStatus.label[item.kind]}</span>
      </Link>
    </li>
  );
}
