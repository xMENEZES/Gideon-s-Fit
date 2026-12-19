// Vibração curta ao tocar em botões (veja docs/dev/retorno-de-toque.md). Regras puras, testadas em
// tap-feedback.test.ts. Funciona no Android (Chrome e o app instalado); o Safari do iPhone não deixa
// sites vibrarem, então lá só fica o efeito visual do globals.css.

// 30 ms: com menos que isso (testado com 10 ms) muitos motores de celular nem chegam a girar.
export const TAP_VIBRATION_MS = 30;
// Tempo mínimo do efeito visual de "pressionado" (um toque rápido some antes de o olho ver).
export const TAP_PRESS_MIN_MS = 150;
// Espera antes de marcar o toque: se a pessoa começar a rolar, o navegador cancela e nada acende.
export const TAP_PRESS_DELAY_MS = 40;
export const TAP_VIBRATION_KEY = "gf_vibrar_ao_tocar"; // "0" = desligado neste aparelho
export const TAP_VIBRATION_EVENT = "gf:vibrar-ao-tocar"; // avisa os cartões abertos quando muda

// O que conta como "botão" para vibrar (o mesmo conjunto do efeito visual no globals.css).
export const TAP_TARGET_SELECTOR = [
  "button",
  "[role='button']",
  "[role='tab']",
  "[role='menuitem']",
  "[role='checkbox']",
  "[role='switch']",
  "[role='radio']",
  "[data-slot='button']",
].join(",");

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export function tapVibrationEnabled(storage: Storage | null | undefined): boolean {
  try {
    return storage?.getItem(TAP_VIBRATION_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setTapVibration(storage: Storage | null | undefined, enabled: boolean): void {
  try {
    storage?.setItem(TAP_VIBRATION_KEY, enabled ? "1" : "0");
  } catch {
    // Armazenamento bloqueado (modo privado): a escolha só não fica salva.
  }
}

// O elemento tocado (ou um ancestral) é um botão ativo? Desabilitado não vibra.
export function tapTarget(target: Element | null): Element | null {
  const el = target?.closest(TAP_TARGET_SELECTOR) ?? null;
  if (!el) return null;
  if (el.matches(":disabled, [aria-disabled='true'], [data-disabled]")) return null;
  return el;
}

export function canVibrate(nav: Pick<Navigator, "vibrate"> | undefined): boolean {
  return typeof nav?.vibrate === "function";
}

// Vibra em todo clique que não seja claramente de mouse. O app instalado (TWA) às vezes informa o
// tipo do clique vazio; antes só "touch"/"pen" vibravam e esses toques eram descartados.
export function shouldVibrateFor(pointerType: string | undefined): boolean {
  return pointerType !== "mouse";
}

export const TAP_PRESSED_ATTR = "data-tap-pressed";
