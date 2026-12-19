"use client";

import { useEffect } from "react";
import {
  TAP_PRESSED_ATTR,
  TAP_PRESS_DELAY_MS,
  TAP_PRESS_MIN_MS,
  TAP_VIBRATION_MS,
  canVibrate,
  shouldVibrateFor,
  tapTarget,
  tapVibrationEnabled,
} from "@/lib/tap-feedback";

// Retorno de toque para o app inteiro (layout raiz). Veja docs/dev/retorno-de-toque.md.
//  - Efeito visual: marca o botão tocado com data-tap-pressed (o CSS do globals.css o encolhe e
//    clareia) e mantém por pelo menos TAP_PRESS_MIN_MS. Só o :active do CSS não basta no Android: num
//    toque rápido o navegador às vezes nem mostra o estado pressionado.
//  - Vibração: TAP_VIBRATION_MS no "click", que só sai quando o toque termina sem rolar a tela e é o
//    gesto que o navegador exige para vibrar. Mouse não vibra.
export function TapFeedback() {
  useEffect(() => {
    let pressed: Element | null = null;
    let pressedAt = 0;
    let showTimer: number | undefined;
    let hideTimer: number | undefined;

    function show(el: Element) {
      window.clearTimeout(hideTimer);
      if (pressed && pressed !== el) pressed.removeAttribute(TAP_PRESSED_ATTR);
      pressed = el;
      pressedAt = performance.now();
      el.setAttribute(TAP_PRESSED_ATTR, "");
    }

    function hide(immediate: boolean) {
      window.clearTimeout(showTimer);
      showTimer = undefined;
      const el = pressed;
      if (!el) return;
      const wait = immediate ? 0 : Math.max(0, TAP_PRESS_MIN_MS - (performance.now() - pressedAt));
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        el.removeAttribute(TAP_PRESSED_ATTR);
        if (pressed === el) pressed = null;
      }, wait);
    }

    let candidate: Element | null = null;

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType === "mouse") return;
      candidate = tapTarget(event.target instanceof Element ? event.target : null);
      if (!candidate) return;
      const el = candidate;
      window.clearTimeout(showTimer);
      showTimer = window.setTimeout(() => show(el), TAP_PRESS_DELAY_MS);
    }

    function onPointerUp() {
      if (!candidate) return;
      // Toque mais rápido que a espera: acende agora e segura o tempo mínimo.
      if (showTimer !== undefined && pressed !== candidate) show(candidate);
      candidate = null;
      hide(false);
    }

    function onPointerCancel() {
      // O navegador cancela o toque quando a pessoa começa a rolar: apaga na hora.
      candidate = null;
      hide(true);
    }

    function onClick(event: MouseEvent) {
      if (!canVibrate(navigator)) return;
      if (!shouldVibrateFor((event as PointerEvent).pointerType)) return;
      if (!tapTarget(event.target instanceof Element ? event.target : null)) return;
      if (!tapVibrationEnabled(window.localStorage)) return;
      navigator.vibrate(TAP_VIBRATION_MS);
    }

    const opts = { capture: true, passive: true } as const;
    document.addEventListener("pointerdown", onPointerDown, opts);
    document.addEventListener("pointerup", onPointerUp, opts);
    document.addEventListener("pointercancel", onPointerCancel, opts);
    document.addEventListener("click", onClick, opts);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, opts);
      document.removeEventListener("pointerup", onPointerUp, opts);
      document.removeEventListener("pointercancel", onPointerCancel, opts);
      document.removeEventListener("click", onClick, opts);
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
      pressed?.removeAttribute(TAP_PRESSED_ATTR);
    };
  }, []);
  return null;
}
