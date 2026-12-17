import { describe, expect, it } from "vitest";
import { PASSKEY_RECENT_LOGIN_MINUTES, deviceLabel, isGenericPasskeyName, isRecentLogin, passkeyErrorMessage } from "./passkey";
import { lastAuthenticatedAt } from "./session-policy";

const NOW = Date.UTC(2026, 11, 17, 12);
const sec = (ms: number) => Math.floor(ms / 1000);

describe("lastAuthenticatedAt", () => {
  it("usa o login mais recente do amr", () => {
    expect(lastAuthenticatedAt({ amr: [{ timestamp: 1000 }, { timestamp: 3000 }] })).toBe(3_000_000);
    expect(lastAuthenticatedAt({})).toBeNull();
  });
});

describe("isRecentLogin", () => {
  const limit = PASSKEY_RECENT_LOGIN_MINUTES * 60 * 1000;
  it("vale até o limite e deixa de valer depois", () => {
    expect(isRecentLogin({ amr: [{ timestamp: sec(NOW - 60_000) }] }, NOW)).toBe(true);
    expect(isRecentLogin({ amr: [{ timestamp: sec(NOW - limit) }] }, NOW)).toBe(true);
    expect(isRecentLogin({ amr: [{ timestamp: sec(NOW - limit) - 1 }] }, NOW)).toBe(false);
  });

  it("um login novo na mesma sessão (ex.: recuperação) conta", () => {
    const claims = { amr: [{ timestamp: sec(NOW - 5 * 86_400_000) }, { timestamp: sec(NOW - 60_000) }] };
    expect(isRecentLogin(claims, NOW)).toBe(true);
  });

  it("sem amr não libera", () => {
    expect(isRecentLogin(null, NOW)).toBe(false);
    expect(isRecentLogin({ amr: [] }, NOW)).toBe(false);
  });
});

describe("deviceLabel", () => {
  it("reconhece os aparelhos e navegadores comuns", () => {
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("Android · Chrome");
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36")).toBe("Android · Samsung Internet");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1")).toBe("iPhone · Safari");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("Windows · Edge");
    expect(deviceLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Gecko/20100101 Firefox/133.0")).toBe("Mac · Firefox");
    expect(deviceLabel("")).toBe("Aparelho");
  });
});

describe("isGenericPasskeyName", () => {
  it("troca só nome vazio ou o genérico do Supabase", () => {
    expect(isGenericPasskeyName("Passkey")).toBe(true);
    expect(isGenericPasskeyName(undefined)).toBe(true);
    expect(isGenericPasskeyName(" ")).toBe(true);
    expect(isGenericPasskeyName("Google Password Manager")).toBe(false);
  });
});

describe("passkeyErrorMessage", () => {
  it("cancelar não mostra erro", () => {
    expect(passkeyErrorMessage({ name: "NotAllowedError", code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY" })).toBeNull();
    expect(passkeyErrorMessage({ code: "ERROR_CEREMONY_ABORTED" })).toBeNull();
  });

  it("traduz os erros conhecidos e tem uma frase padrão", () => {
    expect(passkeyErrorMessage({ code: "captcha_failed" })).toMatch(/verificação de segurança/);
    expect(passkeyErrorMessage({ code: "webauthn_credential_not_found" })).toMatch(/não está mais cadastrada/);
    expect(passkeyErrorMessage({ code: "too_many_passkeys" })).toMatch(/limite/);
    expect(passkeyErrorMessage({ code: "algo_novo" })).toMatch(/Não foi possível/);
    expect(passkeyErrorMessage(null)).toMatch(/Não foi possível/);
  });
});
