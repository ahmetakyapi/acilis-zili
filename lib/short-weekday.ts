/** İlk üç harf Türkçede iki günü karıştırıyor: Pazartesi "Paz", Cumartesi "Cum". */
const TR_CLASH: Record<string, string> = { Pazartesi: "Pzt", Cumartesi: "Cmt" };

export function shortWeekday(long: string): string {
  return TR_CLASH[long] ?? long.slice(0, 3);
}
