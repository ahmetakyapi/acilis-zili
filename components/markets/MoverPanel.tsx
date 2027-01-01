import type { CSSProperties } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";
import { RollingFigure } from "@/components/themes/RollingFigure";
import { LogoTile, PanelLink } from "@/components/ui/primitives";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn, directionOf, directionText, formatPercent } from "@/lib/utils";
import { approxPoints, type Row } from "./index-shared";
import styles from "./MarketsOverview.module.css";

/* ---- En çok artan / düşen: LİDER + DÖRT SATIR ----

   28 Kasım 2026: iki yarılı kart panosu logo karolarına döndü ("logolar
   gözükmeye devam etsin… tekrar eden şeylerden uzaklaşalım").

   Değişti (1 Ocak 2027; sahibinin sözü, bu bölümün telefon görüntüsüyle:
   "ekranlar çok karışık duruyor… hiç premium bir hissiyat yok; google, apple
   design systemleri gibi"). Karolar 390'da bir bento'ydu: iki sütunluk kart
   sola yaslı ve içi boş, küçükler ortalı, on çubuk on ayrı hatta başlıyor;
   altında çubukların nasıl okunacağını anlatan iki satırlık künye. Şimdi tek
   beyaz panelde iki sakin liste: birinci satır LİDER (logo 48, yüzde 28,
   altında tam genişlikte çizilen şerit), altında dört satır TEK ızgarada
   (logo · sembol ve ad · şerit · yüzde); sütunların sol ve sağ kenarı her
   satırda aynı. Ölçek notu ("Çubuklar iki listede aynı yüzde ölçeğini
   kullanır · Tam Şerit") kalktı: sayı her şeridin yanında yazılı, açıklama
   isteyen çizim sadeleşti. Ortak ölçek (6 Kasım) duruyor. Şirket sayısı
   künyesi de kalktı; aynı sayı hemen üstteki Piyasa Genişliği'nde. Yüzdenin
   SEANSI (veri dürüstlüğü) başlığın altında kalır. */

export function MoverPanel({
  title,
  rows,
  showContribution,
  contributionLabel,
  locale,
  t,
  meta,
  scaleMax,
}: {
  title: string;
  rows: Row[];
  showContribution: boolean;
  contributionLabel: string;
  locale: Locale;
  t: Dictionary;
  /** Yüzdelerin seansı ve varsa bayatlık uyarısı. */
  meta?: string;
  scaleMax: number;
}) {
  if (rows.length === 0) return null;

  return (
    <section className={styles.mover} aria-label={title}>
      <div className={styles.moverHead}>
        <h2 className="text-lead font-semibold">{title}</h2>
        {/* KARŞILAŞTIRMAYA GİDEN YOL. Ekran gezinmede görünmüyor ve siteye
            girenin çoğu varlığını bilmiyordu; "günün en çok artan beşi"
            karşılaştırmanın en doğal başlangıcı. Liste o anki sıralamadan
            türer. 1 Ocak 2027: görünen etiket kısa ("Karşılaştır");
            hangi liste olduğu ekran okuyucuda, kaç şirket gittiği `title`da. */}
        {rows.length >= 2 && (
          <PanelLink
            className={styles.moverCompare}
            href={`/karsilastir?semboller=${rows.slice(0, 4).map((row) => row.member.symbol).join(",")}`}
          >
            <span title={rows.length < 4 ? undefined : t.compare.compareFirstFour}>{t.markets.moversCompare}<span className="sr-only">: {title}</span></span>
          </PanelLink>
        )}
        {meta && <p className={cn("numeral", styles.moverMeta)}>{meta}</p>}
      </div>
      <ol className={styles.moverList}>
        {rows.map((row, index) => {
          const lead = index === 0;
          const changePct = row.quote?.changePct ?? 0;
          const width = scaleMax > 0 ? (Math.abs(changePct) / scaleMax) * 100 : 0;
          const figure = formatPercent(row.quote?.changePct, locale);
          /* RENK SATIRIN KENDİ DEĞERİNDEN, PANELİN ADINDAN DEĞİL.
             Düşüşle geçen bir günde "Günün En Çok Artanları" listesindeki
             beş satırın hepsi eksi olabiliyor ve eksi yüzdeler YEŞİL
             basılıyordu. Panelin adı bir sıralama yönü, satırın rengi bir olgu. */
          const tone = directionOf(row.quote?.changePct);
          const points = showContribution && row.contribution !== null
            ? `${contributionLabel} ${approxPoints(row.contribution, locale)}`
            : null;
          return (
            <li key={row.member.symbol} data-draw style={{ "--i": index } as CSSProperties}>
              {/* prefetch={false}: liste satırı; görünür alana giren her
                  bağlantıyı önden ısıtmak sunucu isteği demek. */}
              <Link
                href={`/hisse/${row.member.symbol}`}
                prefetch={false}
                className={styles.moverRow}
                data-lead={lead || undefined}
                data-cc={row.member.symbol}
                aria-label={`${row.member.symbol} · ${row.member.name} · ${figure}${points ? ` · ${points}` : ""}`}
              >
                <LogoTile symbol={row.member.symbol} logoUrl={row.logoUrl} size="lg" className={styles.moverLogo} />
                <span className={styles.moverText}>
                  <span className={styles.moverSymbol}>{row.member.symbol}</span>
                  {/* Dow'da puan katkısı adın yerini geniş ekranda alır;
                      telefonda ad kalır (katkı tabloda). */}
                  <span className={styles.moverName} data-swap={points ? "" : undefined}>{row.member.name}</span>
                  {points && <span className={cn("numeral", styles.moverName, styles.moverPoints)}>{points}</span>}
                </span>
                <span className={cn("numeral", styles.moverPct, directionText(tone))}>
                  {lead ? <RollingFigure value={figure} /> : figure}
                </span>
                {/* İki liste aynı ölçeği paylaşır (iki listenin ortak en büyük
                    mutlak yüzdesi); ortak değer çubuğu, çizim kapısı satırda. */}
                <span className={cn("value-lane", styles.moverLane)} aria-hidden>
                  <i
                    className="value-bar bar-fill"
                    data-tone={tone}
                    style={{ left: 0, width: `${Math.min(100, width).toFixed(2)}%` }}
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
