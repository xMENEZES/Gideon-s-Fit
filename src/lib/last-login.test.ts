import { afterEach, describe, expect, it, vi } from "vitest";
import { LAST_LOGIN_KEY, parseLoginMethod, readLastLogin, saveLastLogin } from "./last-login";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("última forma de acesso", () => {
  it("só aceita Google ou e-mail", () => {
    expect(parseLoginMethod("google")).toBe("google");
    expect(parseLoginMethod("email")).toBe("email");
    expect(parseLoginMethod("passkey")).toBe("passkey");
    expect(parseLoginMethod("apple")).toBeNull();
    expect(parseLoginMethod(null)).toBeNull();
  });

  it("guarda e lê do aparelho", () => {
    vi.stubGlobal("window", { localStorage: fakeStorage() });
    expect(readLastLogin()).toBeNull();
    saveLastLogin("email");
    expect(readLastLogin()).toBe("email");
    saveLastLogin("google");
    expect(window.localStorage.getItem(LAST_LOGIN_KEY)).toBe("google");
  });

  it("sem armazenamento disponível, não quebra e não mostra selo", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("bloqueado");
        },
        setItem: () => {
          throw new Error("bloqueado");
        },
      },
    });
    expect(readLastLogin()).toBeNull();
    expect(() => saveLastLogin("google")).not.toThrow();
  });
});
