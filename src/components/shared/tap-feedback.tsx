"use client";

import { useEffect } from "react";
import { TAP_VIBRATION_MS, canVibrate, tapTarget, tapVibrationEnabled } from "@/lib/tap-feedback";

// Vibração curta ao tocar em qualquer botão ativo (só toque, não mouse). Usa o "click", que só sai
// quando o toque termina sem rolar a tela, e é um gesto válido para o navegador permitir a vibração.
// Um único ouvinte para o app inteiro (layout raiz). Veja docs/dev/retorno-de-toque.md.
export function TapFeedback() {
  useEffect(() => {
    if (!canVibrate(navigator)) return;
    function onClick(event: MouseEvent) {
      const pointer = (event as PointerEvent).pointerType;
      if (pointer !== "touch" && pointer !== "pen") return;
      if (!tapTarget(event.target instanceof Element ? event.target : null)) return;
      if (!tapVibrationEnabled(window.localStorage)) return;
      navigator.vibrate(TAP_VIBRATION_MS);
    }
    document.addEventListener("click", onClick, { capture: true, passive: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
