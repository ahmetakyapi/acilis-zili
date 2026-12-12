import Image from "next/image";
import styles from "./OpeningScene.module.css";

/** Minyatür yalnız sayfa kimliğidir. Güneşin konumu ve renkler seans
 * bildirmez, saatleri ve geçişi SessionBand hesaplar. */
export function OpeningScene({ compact = false }: { compact?: boolean }) {
  return (
    <span className={styles.scene} data-compact={compact || undefined} aria-hidden="true">
      <Image
        src="/art/acilis-zili-wall-street.webp"
        width={570}
        height={380}
        alt=""
        unoptimized
        draggable={false}
        fetchPriority="low"
      />
      {/* Çınlama gerçek zilin iki yanında kalır. İllüstrasyon sabittir. */}
      <svg viewBox="0 0 480 320" fill="none" focusable="false">
        <path d="M373 211q-10 13 0 26m58-26q10 13 0 26" />
        <path d="M366 205q-15 19 0 38m72-38q15 19 0 38" />
      </svg>
    </span>
  );
}
