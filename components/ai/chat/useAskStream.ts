"use client";

import { useCallback, useState } from "react";
import { appendStep, readProgress, stepLabel, type ProgressCopy, type ProgressStep, type StreamResult } from "@/lib/ai-progress";

/**
 * Sohbetin isteği ve ilerleme adımları (2 Aralık 2026; gerekçe
 * lib/ai-progress.ts). İki sohbet aynı kancayı kullanır: istek
 * `Accept: text/event-stream` ile gider, uç adımları akıtır, son yanıt tek
 * parça gelir. Uç düz JSON dönerse (erken ret) aynı biçimde çözülür.
 * Bağlantı koparsa `{ status: 0, body: null }` — çağıran "Yeniden Dene" gösterir.
 */
export function useAskStream(copy: ProgressCopy) {
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const send = useCallback(async (url: string, body: unknown): Promise<StreamResult> => {
    setSteps([]);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(body),
      });
      return await readProgress(response, (step) => setSteps((list) => appendStep(list, step)));
    } catch {
      return { status: 0, body: null };
    } finally {
      setSteps([]);
    }
  }, []);
  return { steps: steps.map((step) => stepLabel(step, copy)), send };
}
