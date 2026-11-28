/* Sahte oturum (28 Kasım 2026) — oturumlu sayfaları (/bildirimler,
   /ayarlar, /favoriler…) sahte sağlayıcıyla ölçmek için. Gerçek giriş
   akışından geçer (CSRF + Credentials): üye `sahte-saglayici/tablolar.cjs`
   → `users` (`deniz_yatirim` / `olcum-parola`), çerezi sunucunun kendisi
   üretir. Çerezi Node'da `next-auth/jwt` → `encode` ile basmak denendi:
   sunucu "no matching decryption secret" dedi (aynı AUTH_SECRET, aynı tuz;
   neden bulunamadı) — giriş akışı bu yüzden.

   Kullanım: node .claude/skills/olcum/oturum.mjs http://localhost:3141 [üye]  → çerez değeri
   İkinci üye `bos_kutu` boş durumu açar (bildirimsiz, listesiz).
   Betikte:  context.addCookies([{ name: OTURUM_CEREZI, value: await oturumCerezi(base), url: base }]) */

export const OTURUM_CEREZI = "authjs.session-token";

const cookiesOf = (response) =>
  (response.headers.getSetCookie?.() ?? []).map((line) => line.split(";")[0]).filter(Boolean);

export async function oturumCerezi(base = "http://localhost:3110", username = "deniz_yatirim") {
  const csrf = await fetch(`${base}/api/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const jar = cookiesOf(csrf);
  const body = new URLSearchParams({ username, password: "olcum-parola", csrfToken, callbackUrl: `${base}/` });
  const login = await fetch(`${base}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: jar.join("; ") },
    body,
  });
  const token = cookiesOf(login).find((c) => c.startsWith(`${OTURUM_CEREZI}=`));
  if (!token) throw new Error(`oturum açılamadı (HTTP ${login.status}); sunucu sahte sağlayıcıyla mı koşuyor?`);
  return token.slice(OTURUM_CEREZI.length + 1);
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(await oturumCerezi(process.argv[2], process.argv[3]));
