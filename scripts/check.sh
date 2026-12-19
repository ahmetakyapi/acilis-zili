#!/bin/bash
# Hızlı denetim — bulut oturumunun Stop kancası (.claude/hooks/on-stop.sh),
# yerelde commit öncesi ve ileride CI aynı betiği koşar.
# Taze klonda, Ubuntu'da çalışır; veritabanına ve ağa yazmaz, sır istemez.
# Bütün adımları koşar (ilk düşüşte durmaz), sonda düşenleri listeler.
#
# Kapsam bilerek dar: `npm run build` (~4-6 dk) ve duman testi (başsız Chrome)
# burada YOK, CI'da var (`ci.yml`, `deploy.yml` → verify). typecheck'in
# istediği `.next/types` build'de üretilir; build hiç koşmamışsa onları
# `next typegen` saniyeler içinde üretir (CLAUDE.md → Oturum Başı).
set -u
cd "$(dirname "$0")/.." || exit 1

dusen=()
adim() {
  local ad="$1"; shift
  echo "── $ad"
  if ! "$@"; then dusen+=("$ad"); fi
}

[ -d node_modules ] || npm ci --no-audit --no-fund >/dev/null || { echo "npm ci düştü"; exit 1; }
[ -d .next/types ] || npx next typegen >/dev/null 2>&1 || true

adim "tip"    npm run typecheck
adim "lint"   npm run lint
adim "test"   npm test
if git diff --name-only HEAD -- deploy .github/scripts tests/deploy 2>/dev/null | grep -q . \
   || git diff --name-only '@{u}..' -- deploy .github/scripts tests/deploy 2>/dev/null | grep -q .; then
  adim "deploy" python3 -m unittest discover -s tests/deploy
fi

if [ ${#dusen[@]} -gt 0 ]; then
  echo "DÜŞEN: ${dusen[*]}"
  exit 1
fi
echo "check.sh: hepsi geçti (build ve duman testi CI'da)"
