import { BELL_RANG_EVENT, bellTransition } from "@/components/today/bell-event";
import {
  DAY, HOLD, clockOf, countdownOf, dayPlan, liveSessionAt, minutesOfAngle, moveLeg,
  planAt, planLength, segmentProgress, segments, sessionAt, sessionPlan, strikesBetween,
  type BellDay, type BellText, type Leg, type Strike,
} from "./model";

export type BellConfig = {
  day: BellDay;
  text: BellText;
  labels: { open: string; close: string; play: string; back: string };
  nowMinutes: number;
  nowMs: number;
  nextOpenMs: number;
  nextCloseMs: number;
  trOffset: number;
  countdown: boolean;
};

export type BellControl = ReturnType<typeof makePlayer>;
const STEP = 15;
const BACK_AFTER = 6000;

/** Oynatma sırasında her karede yalnız ibrenin ve dolgunun dönüşümü değişir.
 *  Metin ve etkin seans dakika değişince güncellenir. Dururken kare döngüsü
 *  yoktur. Gerçek zili kahramanla aynı geçiş olayı çaldırır. */
export function makePlayer(root: HTMLElement, config: BellConfig) {
  const { day, text, labels, nowMinutes, nowMs, nextOpenMs, nextCloseMs, trOffset, countdown } = config;
  const liveDay = { ...day, trOffset };
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const dial = find("[data-dial]");
  const needle = find("[data-needle]");
  const primary = find("[data-primary]");
  const secondary = find("[data-secondary]");
  const badge = find("[data-badge]");
  const playLabel = find("[data-play-label]");
  const progress = find("[data-progress]");
  const notice = find("[data-toast]");
  const count = countdown ? find("[data-count]") : null;
  const slots = segments(day).map((s) => ({ ...s, node: find(`[data-action="${s.kind}"]`) }));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const live = () => nowMinutes + (Date.now() - (nowMs - nowMs % 60000)) / 60000;
  let shown = nowMinutes;
  let lastMinute = NaN;
  let target: number | undefined;
  let preview = false;
  let playing = false;
  let inView = false;
  let frame = 0, tick = 0, returnTimer = 0, toastTimer = 0, secondBell = 0;
  let lastTick = Date.now();

  function paint(minutes: number, exploring: boolean) {
    shown = minutes;
    needle.style.transform = `rotate(${minutes / DAY}turn)`;
    const minute = Math.floor(minutes);
    if (lastMinute === minute && exploring === preview) return;
    lastMinute = minute;
    preview = exploring;
    const kind = exploring ? sessionAt(minute, day) : liveSessionAt(minute, day);
    const clock = clockOf(minute, exploring ? day : liveDay, text);
    const [first, second] = clock.split(" · ");
    primary.textContent = first.split(" ")[0];
    secondary.textContent = second;
    dial.setAttribute("aria-valuenow", String(((minute % DAY) + DAY) % DAY));
    dial.setAttribute("aria-valuetext", `${clock} · ${text.sessions[kind]}`);
    badge.dataset.kind = kind;
    badge.textContent = text.sessions[kind];
    root.toggleAttribute("data-previewing", exploring);
    playLabel.textContent = exploring ? labels.back : labels.play;
    if (count) count.textContent = exploring ? "" : countdownOf(Date.now(), minute, day, nextOpenMs, nextCloseMs, text);
    for (const slot of slots) {
      if (slot.kind === kind) {
        slot.node.setAttribute("aria-current", "time");
        slot.node.style.setProperty("--p", String(segmentProgress(minutes, day, slot)));
      } else slot.node.removeAttribute("aria-current");
    }
  }

  function silence() {
    window.clearTimeout(toastTimer);
    root.removeAttribute("data-ringing");
    notice.textContent = "";
  }

  function ring(hit?: Strike) {
    silence();
    // Art arda basışlarda çan görseline dokunmadan iki dalganın zamanını sıfırla.
    root.setAttribute("data-ringing", "");
    for (const a of root.getAnimations?.({ subtree: true }) ?? []) {
      if (typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation && a.animationName.startsWith("sb-")) a.currentTime = 0;
    }
    if (hit) notice.textContent = `${labels[hit.bell]} · ${clockOf(hit.at, day, text).split(" · ")[0]}`;
    toastTimer = window.setTimeout(silence, hit ? 1550 : 850);
  }

  function stop() {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(returnTimer);
    window.clearTimeout(secondBell);
    progress.style.transform = "scaleX(0)";
    playing = false;
  }

  function reset() {
    target = undefined;
    stop();
    silence();
    paint(live(), false);
  }

  function animate(legs: Leg[], mode: "play" | "dial" | "back") {
    stop();
    playing = mode === "play";
    const total = planLength(legs);
    let start = 0;
    const draw = (at: number) => {
      if (!start) start = at;
      const t = (at - start) / 1000;
      const sample = planAt(legs, t);
      if (sample.ring) {
        // Taşıma ve dönüş zilsiz: oraya gitmek zil anı değil.
        const hit = strikesBetween(Math.max(legs[1].from, shown), sample.minutes, day)[0];
        if (hit) ring(hit);
      }
      paint(sample.minutes, true);
      if (playing) progress.style.transform = `scaleX(${Math.min(1, t / total)})`;
      if (!sample.done) frame = window.requestAnimationFrame(draw);
      else if (mode === "back") reset();
      else {
        playing = false;
        returnTimer = window.setTimeout(back, mode === "play" ? HOLD * 1000 : BACK_AFTER);
      }
    };
    frame = window.requestAnimationFrame(draw);
  }

  function back() {
    silence();
    if (reduced.matches || !preview) reset();
    else animate([moveLeg(shown, live())], "back");
  }

  function action(key: string) {
    if (key === "ring") return ring();
    target = undefined;
    if (key === "day" && preview) return back();
    const slot = slots.find((s) => s.kind === key);
    if (!slot && key !== "day") return;
    stop();
    silence();
    if (!reduced.matches) {
      animate(slot ? sessionPlan(shown, slot) : dayPlan(shown, day), "play");
      return;
    }
    // Hareket azaltılmışsa seçilen seansın başı ya da iki ayrı zil anı.
    // Ara kareler ve ışık yok. Kapanış da kendi saatiyle bildirilir.
    paint(slot?.from ?? day.open, true);
    if (!slot || slot.from === day.open) ring({ at: day.open, bell: "open" });
    if (slot?.from === day.close) ring({ at: day.close, bell: "close" });
    if (!slot) secondBell = window.setTimeout(() => {
      paint(day.close, true);
      ring({ at: day.close, bell: "close" });
    }, 2000);
    returnTimer = window.setTimeout(reset, BACK_AFTER);
  }

  function move(to: number, hover = false) {
    target = to;
    stop();
    silence();
    if (reduced.matches) {
      paint(target, true);
      returnTimer = window.setTimeout(reset, BACK_AFTER);
    } else {
      const leg = moveLeg(shown, target);
      if (hover) leg.dur = 0.2;
      animate([leg], "dial");
    }
  }
  function point(x: number, y: number, hover: boolean) {
    if (hover && (playing || reduced.matches)) return;
    const box = dial.getBoundingClientRect();
    const dx = x - box.left - box.width / 2;
    const dy = y - box.top - box.height / 2;
    if (Math.hypot(dx, dy) > box.width / 2) return;
    const to = minutesOfAngle(Math.atan2(dx, -dy), STEP);
    if (!hover || !preview || to !== target) move(to, hover);
  }
  function key(code: string) {
    if (code === "Escape") return back();
    const from = target ?? Math.round(shown / STEP) * STEP;
    if (code === "Home") move(0);
    else if (code === "End") move(DAY - STEP);
    else move(from + (code === "ArrowRight" || code === "ArrowUp" ? STEP : -STEP));
  }

  function refresh() {
    if (!inView || document.hidden || preview || playing) return;
    const now = Date.now();
    paint(live(), false);
    if (day.tradingToday) {
      if (bellTransition(lastTick, now, nextOpenMs)) ring({ at: day.open, bell: "open" });
      if (bellTransition(lastTick, now, nextCloseMs)) ring({ at: day.close, bell: "close" });
    }
    lastTick = now;
  }
  function sync() {
    window.clearInterval(tick);
    reset();
    lastTick = Date.now();
    if (inView && !document.hidden) {
      tick = window.setInterval(refresh, 5000);
    }
  }
  document.addEventListener("visibilitychange", sync);
  window.addEventListener(BELL_RANG_EVENT, refresh);
  reduced.addEventListener("change", sync);
  return {
    action, point, key,
    visible(value: boolean) { inView = value; sync(); },
    dispose() {
      window.clearInterval(tick);
      stop();
      silence();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener(BELL_RANG_EVENT, refresh);
      reduced.removeEventListener("change", sync);
    },
  };
}
