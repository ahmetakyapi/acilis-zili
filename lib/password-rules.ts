/**
 * Şifre kurulurken reddedilen bariz zayıflar — saf, testleri
 * `tests/password-rules.test.ts`.
 *
 * İKİ AYRI SEBEP, İKİ AYRI CÜMLE: okura neyi değiştireceğini söyleyebilmek
 * için sonuç boolean değil sebep.
 *   - "identity": kullanıcı adını ya da e-postanın yerel kısmını içeriyor.
 *   - "common": herkesin denediği dizi (25 Aralık). Kural eskiden yalnız
 *     kimliğe bakıyordu ve en sık denenen şifreler geçiyordu.
 *
 * Milyonluk sızıntı listesi yine TAŞINMIYOR: kural biçime bakar (tek
 * karakterin yinelenmesi, kısa parçanın yinelenmesi, ardışık dizi, klavye
 * sırası) artı kısa bir sözcük listesi. Yalnız KURULURKEN çalışır; mevcut
 * üyelerin girişine dokunmaz.
 */
export type WeakPasswordReason = "identity" | "common";

/** Sonundaki kısa rakam/noktalama eki atılınca kalan kök bunlardan biriyse zayıf. */
const COMMON_WORDS = new Set([
  "password", "passw0rd", "p@ssw0rd", "parola", "sifre", "sifrem", "letmein", "welcome",
  "admin", "administrator", "iloveyou", "monkey", "dragon", "football", "baseball", "sunshine",
  "princess", "superman", "batman", "master", "trustno", "whatever", "computer", "internet",
  "galatasaray", "fenerbahce", "besiktas", "trabzonspor", "istanbul", "ankara", "turkiye",
  "aciliszili", "seniseviyorum", "askim", "bitcoin", "borsa", "test", "deneme", "asdasd", "asd",
]);

/** Ardışık okunan diziler; şifre bunlardan birinin (ya da tersinin) parçasıysa zayıf. */
const SEQUENCES = [
  "01234567890123456789",
  "abcdefghijklmnopqrstuvwxyz",
  "qwertyuiopasdfghjklzxcvbnm",
  "qwertyuıopğüasdfghjklşizxcvbnmöç",
  "1q2w3e4r5t6y7u8i9o0p",
  "1qaz2wsx3edc4rfv5tgb6yhn7ujm",
];

const reversed = (text: string) => [...text].reverse().join("");

/** Türkçe harfler ve büyük/küçük farkı eşitlenir: "Şifre" ile "sifre" aynı kök. */
function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function isCommon(password: string): boolean {
  const text = password.trim().toLocaleLowerCase("tr-TR");
  /* Boşluklardan ibaret şifre de buraya düşer. */
  if (new Set(text).size <= 2) return true;
  /* Kısa parçanın yinelenmesi: "abcabcabc", "12341234". */
  if (/^(.{1,4})\1+$/u.test(text)) return true;
  const folded = fold(text);
  if (SEQUENCES.some((seq) => [text, folded].some((t) => seq.includes(t) || reversed(seq).includes(t)))) return true;
  /* Yan yana ikişer aynı karakterle ardışık dizi: "11223344". */
  const halved = folded.replace(/(.)\1/gu, "$1");
  if (halved.length * 2 === folded.length && SEQUENCES.some((seq) => seq.includes(halved))) return true;
  /* Harf + rakam ya da rakam + harf, ikisi de dizi: "qwerty12", "1234qwer",
     "Aa123456". Harf parçası tek harfin yinelenmesi de olabilir. */
  const parts = folded.match(/^(?:\p{L}+\d+|\d+\p{L}+)$/u) && folded.match(/\p{L}+|\d+/gu);
  if (parts && parts.every((part) => new Set(part).size === 1 || SEQUENCES.some((seq) => seq.includes(part)))) return true;
  /* Ek en çok beş karakter: "borsa#7391!4820" gibi uzun ve rastgele ek
     şifreyi gerçekten güçlendirir, reddedilmez. */
  return COMMON_WORDS.has(folded.replace(/[\d\p{P}\p{S}\s]{1,5}$/u, ""));
}

export function weakPasswordReason(password: string, username: string, email: string): WeakPasswordReason | null {
  const lower = password.toLowerCase();
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  if (username.length >= 3 && lower.includes(username.toLowerCase())) return "identity";
  if (local.length >= 3 && lower.includes(local)) return "identity";
  return isCommon(password) ? "common" : null;
}
