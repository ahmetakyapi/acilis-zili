import { Fragment } from "react";

/**
 * Sembol dizisi: geniş ekranda "A · B", telefonda yalnız aralık. Telefonda
 * satır sarınca nokta sonda ya da başta asılı kalıyordu ("SFTBY · GEV ·",
 * 440; "· SOFI", 360; 22 Aralık 2026). Aralık gerçek boşluk: kopyalanan
 * metin ve ekran okuyucu sembolleri bitiştirmez.
 */
export function SymbolRun({ symbols }: { symbols: readonly string[] }) {
  return symbols.map((symbol, index) => (
    <Fragment key={symbol}>
      {index > 0 && (
        <>
          <span className="max-sm:hidden">{" · "}</span>
          <span className="sm:hidden">{"\u00a0\u00a0 "}</span>
        </>
      )}
      <span className="whitespace-nowrap">{symbol}</span>
    </Fragment>
  ));
}
