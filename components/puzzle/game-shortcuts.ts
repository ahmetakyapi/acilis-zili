/* Kısayol tahta ve sayfa odağında çalışır. Menüde, iletişim kutusunda
   ya da başka bir denetimde gezinmek tahmin veya joker hakkı harcamasın. */
export function canUseGameShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return false;
  const target = event.target;
  if (!target || target === document.body) return true;
  return target instanceof Element
    && !!target.closest("[data-tahta-kok]")
    && !target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [role="dialog"], [role="menu"]');
}
