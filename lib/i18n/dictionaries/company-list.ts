/**
 * `companyList` ad alanı: Şirketler sayfasının telefon açılışı ve liste
 * satırı (19 Aralık 2026, mobil tur 3; gerekçe app/(app)/sirketler/page.tsx →
 * "TELEFON AÇILIŞI" ve components/companies/CompanyTable.module.css →
 * "TELEFON LİSTESİ"). Ayrı dosyada: paralel paketler sözlüğün ortasına
 * anahtar serpiştirmesin. Cümleyi kuran saf fonksiyon lib/company-list.ts.
 */

export const companyListTr = {
  /* Açılış cümlesi. {n}: şirket sayısı, {group}: sektör, {order}: sıralama. */
  ledeAll: "Takip edilen {n} şirket, {order}",
  ledeGroup: "{group} sektöründe {n} şirket, {order}",
  ledeSearch: "Aramayla eşleşen {n} şirket, {order}",
  /* Tek şirket: Türkçede aynı kalıp; İngilizcede tekil isim. */
  ledeAllOne: "Takip edilen {n} şirket, {order}",
  ledeGroupOne: "{group} sektöründe {n} şirket, {order}",
  ledeSearchOne: "Aramayla eşleşen {n} şirket, {order}",
  order: {
    capDesc: "piyasa değerine göre",
    capAsc: "piyasa değeri küçükten büyüğe",
    changeDesc: "bugün en çok yükselenler önde",
    changeAsc: "bugün en çok düşenler önde",
    weekDesc: "haftalık en çok yükselenler önde",
    weekAsc: "haftalık en çok düşenler önde",
    priceDesc: "fiyatı en yüksekten",
    priceAsc: "fiyatı en düşükten",
    volumeDesc: "hacmi en yüksekten",
    volumeAsc: "hacmi en düşükten",
  },
  /* Telefonda sektör seçici. */
  sectorButton: "Sektör",
  sectorMenu: "Sektör Seç",
};

export const companyListEn: typeof companyListTr = {
  ledeAll: "{n} tracked companies, {order}",
  ledeGroup: "{n} companies in {group}, {order}",
  ledeSearch: "{n} companies match your search, {order}",
  ledeAllOne: "{n} tracked company, {order}",
  ledeGroupOne: "{n} company in {group}, {order}",
  ledeSearchOne: "{n} company matches your search, {order}",
  order: {
    capDesc: "by market cap",
    capAsc: "smallest market cap first",
    changeDesc: "today's biggest gainers first",
    changeAsc: "today's biggest losers first",
    weekDesc: "biggest weekly gainers first",
    weekAsc: "biggest weekly losers first",
    priceDesc: "highest price first",
    priceAsc: "lowest price first",
    volumeDesc: "highest volume first",
    volumeAsc: "lowest volume first",
  },
  sectorButton: "Sector",
  sectorMenu: "Choose Sector",
};
