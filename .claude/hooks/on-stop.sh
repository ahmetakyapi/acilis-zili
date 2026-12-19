#!/bin/bash
# Stop kancası — Claude "bitti" demeden önce scripts/check.sh koşar.
# Kaynak: dev-starter → machine/skills/kurulum-denetimi/scripts/on-stop.sh
# (değişiklik orada yapılır, buraya kopyalanır).
#
# Çıkış kodları (Claude Code sözleşmesi):
#   0  geçti ya da denetlenecek bir şey yok → Claude durabilir
#   2  düştü → Claude duramaz, stderr'i okur, düzeltip yeniden dener
#   başka  kanca bozuk sayılır, Claude yeniden denemeden biter — o yüzden
#          test komutunun 1'i burada 2'ye çevrilir.
#
# Neden yalnız bulutta: kancalar sandbox DIŞINDA koşar; yerel makinede test
# kodu her yere uzanabilir. Yerelde aynı denetim commit öncesi elle koşar.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2
[ -f scripts/check.sh ] || { echo "scripts/check.sh yok; kanca atlandı"; exit 0; }

input=$(cat)
sid=$(printf '%s' "$input" | sed -n 's/.*"session_id" *: *"\([^"]*\)".*/\1/p')
durum="${TMPDIR:-/tmp}/claude-stop-${sid:-oturum}"

# Değişiklik yoksa (temiz ağaç, gönderilmemiş commit yok) denetlenecek iş yok:
# soru-cevap turları her seferinde derleme beklemesin.
degisen=$(git status --porcelain 2>/dev/null)
ileride=$(git log --oneline '@{u}..' 2>/dev/null | head -1)
if [ -z "$degisen" ] && [ -z "$ileride" ] && git rev-parse '@{u}' >/dev/null 2>&1; then
  exit 0
fi

# Aynı ağaç zaten geçtiyse yeniden koşma.
iz=$( { git rev-parse HEAD; git status --porcelain; git diff HEAD; git ls-files -o --exclude-standard -z | xargs -0 -r sha1sum; } 2>/dev/null | sha1sum | cut -c1-16)
[ "$(cat "$durum.gecti" 2>/dev/null)" = "$iz" ] && exit 0

# Üç denemede geçmeyen denetim oturumu kilitlemesin. Bedeli: düşen kod
# kancadan geçebilir — birleştirmeden önce check.sh yeniden koşulur.
n=$(cat "$durum.deneme" 2>/dev/null || echo 0)
if [ "$n" -ge 3 ]; then
  rm -f "$durum.deneme"
  echo "Stop kancası: denetim üç denemede geçmedi; raporda AÇIK olarak yaz, birleştirmeden önce scripts/check.sh yeniden koşulmalı" >&2
  echo "kanca vazgeçti"
  exit 0
fi

if bash scripts/check.sh >&2; then
  echo "$iz" > "$durum.gecti"
  rm -f "$durum.deneme"
  exit 0
fi

echo $((n + 1)) > "$durum.deneme"
echo "Denetimler düştü (deneme $((n + 1))/3): yukarıdaki çıktıyı oku, kök nedeni düzelt; testi gevşetme." >&2
# stdout boş + stderr'de "no such file" kalırsa Claude Code betiği yok sanar.
echo "Denetimler düştü"
exit 2
