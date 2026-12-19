import { describe, expect, it } from "vitest";
import {
  TAP_TARGET_SELECTOR,
  TAP_VIBRATION_KEY,
  TAP_VIBRATION_MS,
  canVibrate,
  shouldVibrateFor,
  setTapVibration,
  tapTarget,
  tapVibrationEnabled,
} from "./tap-feedback";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

describe("preferência de vibração", () => {
  it("vem ligada por padrão e respeita o desligar", () => {
    const s = memoryStorage();
    expect(tapVibrationEnabled(s)).toBe(true);
    setTapVibration(s, false);
    expect(s.getItem(TAP_VIBRATION_KEY)).toBe("0");
    expect(tapVibrationEnabled(s)).toBe(false);
    setTapVibration(s, true);
    expect(tapVibrationEnabled(s)).toBe(true);
  });

  it("armazenamento indisponível conta como ligado e não quebra", () => {
    const broken = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    };
    expect(tapVibrationEnabled(broken)).toBe(true);
    expect(() => setTapVibration(broken, false)).not.toThrow();
    expect(tapVibrationEnabled(null)).toBe(true);
  });
});

// Elemento simulado (o projeto testa sem DOM): "closest" devolve o botão e "matches" diz se ele
// está desabilitado.
function fakeTarget(button: { disabled: boolean } | null) {
  const el = button && {
    closest: () => el,
    matches: (sel: string) => button.disabled && sel.includes(":disabled"),
  };
  return { closest: () => el } as unknown as Element;
}

describe("tapTarget", () => {
  it("devolve o botão encontrado a partir do que foi tocado", () => {
    expect(tapTarget(fakeTarget({ disabled: false }))).not.toBeNull();
  });

  it("ignora botão desabilitado, áreas que não são botão e alvo vazio", () => {
    expect(tapTarget(fakeTarget({ disabled: true }))).toBeNull();
    expect(tapTarget(fakeTarget(null))).toBeNull();
    expect(tapTarget(null)).toBeNull();
  });

  it("o seletor cobre botões, abas, menus, caixas de marcar e o Button", () => {
    for (const part of ["button", "[role='tab']", "[role='menuitem']", "[role='checkbox']", "[data-slot='button']"]) {
      expect(TAP_TARGET_SELECTOR).toContain(part);
    }
  });
});

describe("canVibrate", () => {
  it("só quando o navegador oferece vibrate", () => {
    expect(canVibrate({ vibrate: () => true })).toBe(true);
    expect(canVibrate({} as Navigator)).toBe(false);
    expect(canVibrate(undefined)).toBe(false);
  });
});

describe("shouldVibrateFor", () => {
  it("vibra em toque, caneta e tipo vazio (app instalado); não em mouse", () => {
    expect(shouldVibrateFor("touch")).toBe(true);
    expect(shouldVibrateFor("pen")).toBe(true);
    expect(shouldVibrateFor("")).toBe(true);
    expect(shouldVibrateFor(undefined)).toBe(true);
    expect(shouldVibrateFor("mouse")).toBe(false);
  });

  it("vibração longa o bastante para o motor do celular girar", () => {
    expect(TAP_VIBRATION_MS).toBeGreaterThanOrEqual(25);
  });
});
