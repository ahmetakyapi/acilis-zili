"use client";

import { useState, type ReactNode } from "react";
import { LocaleLink as Link } from "@/components/layout/LocaleLink";

/*
 * "YENİ" İŞARETİ İLK ÇİZİMDE KİLİTLİ (16 Ekim). /bildirimler açılınca
 * `MarkInboxRead` kutuyu okundu sayıyor ve eylemin `refresh()`i sayfayı
 * yeniden çiziyor: bütün öğeler okunmuş geliyor, "Yeni" rozetleri ve zemin
 * tonu açılıştan birkaç yüz milisaniye sonra sönüyordu — okuyucu hangisinin
 * yeni olduğunu göremiyordu. React aynı anahtarlı istemci bileşeninin
 * durumunu sunucu yenilemesinde koruyor; ilk değer kilit. Başlıktaki zil
 * yine sıfıra iner (o düzende, burada değil).
 */

export function InboxItemLink({
  href,
  isNew,
  className,
  children,
}: {
  href: string;
  isNew: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [fresh] = useState(isNew);
  return (
    <Link href={href} className={className} data-new={fresh || undefined}>
      {children}
    </Link>
  );
}

/**
 * Kapaktaki özet de aynı kilitte (25 Aralık): satırlar "Okunmamış" noktasını
 * korurken cümle yarım saniye sonra "hepsi okunmuş" diyordu. Sayfa açıkken
 * yeni bildirim gelirse (`unread` yine sıfırdan büyük) cümle tazelenir.
 */
export function InboxSummary({ unread, text }: { unread: number; text: string }) {
  const [shown, setShown] = useState(text);
  if (unread > 0 && shown !== text) setShown(text);
  return <>{shown}</>;
}

/* NOKTA, ROZET DEĞİL (28 Kasım, Görsel Tur 5). Her yeni satırın başlığında
   dolu mavi "Yeni" hapı vardı; üç yeni bildirimde üç hap, satırın en güçlü
   öğesi oluyordu. Yenilik artık satırın sol kenarında ince bir nokta ve
   kalın başlık; ekran okuyucuya "Okunmamış" kelimesi. Konumu
   çağıranın sınıfı verir. */
export function InboxNewDot({ isNew, label, className }: { isNew: boolean; label: string; className?: string }) {
  const [fresh] = useState(isNew);
  if (!fresh) return null;
  return (
    <span className={className}>
      <span className="sr-only">{label}</span>
    </span>
  );
}
