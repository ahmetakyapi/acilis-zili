import type { DayFlowSnapshot, FlowEvent } from "@/lib/day-flow";
import { minutesOfClock } from "@/lib/flow-axis";
import type { Locale } from "@/lib/i18n/config";
import { addEtDays } from "@/lib/market-hours";
import { clockOf } from "@/lib/session-clock";

/** Piyasa gününün tarihi NY'dir. Örneğin kışın 16:00 NY kapanışı
 *  İstanbul'da ertesi gün 00:00 olur. İki saat aynı anı anlatmalı.
 *  Tarihsiz ve tahmini kayıtları kesin bir saate dönüştürmeyiz. */
export function flowRowTime(
  event: Pick<FlowEvent, "timeEt" | "approx">,
  day: Pick<DayFlowSnapshot, "dateEt" | "offsets" | "tags">,
  locale: Locale,
) {
  if (!event.timeEt) return null;
  const minutes = minutesOfClock(event.timeEt);
  const inZone = (key: "primary" | "secondary") => {
    const wall = minutes + day.offsets[key];
    const shift = Math.floor(wall / 1440);
    const date = shift === 0 ? "" : new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
      timeZone: "UTC", day: "numeric", month: "short",
    }).format(new Date(addEtDays(day.dateEt, shift) + "T12:00:00Z"));
    const time = `${event.approx ? "~" : ""}${clockOf(wall)} ${day.tags[key]}`;
    return date ? `${date} · ${time}` : time;
  };
  return { primary: inZone("primary"), secondary: inZone("secondary") };
}

/** Takvim canlı olarak gün değiştirir. Önceki sayfa yüklemesinden kalmış
 *  bir önizlemeyi yeni günün sıradaki işlemi diye göstermeyelim. */
export function nextFlowPreview(day: DayFlowSnapshot, preview?: DayFlowSnapshot | null) {
  return !day.events.length && preview?.events.length && preview.dateEt > day.dateEt && preview.dateEt === day.nextDate
    ? preview : null;
}
