import { describe, expect, it } from "vitest";
import {
  ACTIVITY_REFRESH_MS,
  INACTIVITY_LIMIT_DAYS,
  SESSION_MAX_AGE_DAYS,
  activityValue,
  parseActivity,
  parseSessionEndReason,
  sessionStartedAt,
  sessionVerdict,
  shouldTouchActivity,
} from "./session-policy";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 17, 12);

describe("sessionStartedAt", () => {
  it("usa o login mais antigo do claim amr (em segundos)", () => {
    const claims = { amr: [{ method: "recovery", timestamp: 2000 }, { method: "password", timestamp: 1000 }] };
    expect(sessionStartedAt(claims)).toBe(1_000_000);
  });

  it("sem amr válido não aplica a regra", () => {
    expect(sessionStartedAt(null)).toBeNull();
    expect(sessionStartedAt({})).toBeNull();
    expect(sessionStartedAt({ amr: "password" })).toBeNull();
    expect(sessionStartedAt({ amr: [{ method: "password" }, { timestamp: "x" }, { timestamp: -1 }] })).toBeNull();
  });
});

describe("parseActivity / activityValue", () => {
  it("lê o próprio valor de volta", () => {
    expect(parseActivity(activityValue("u1", NOW), "u1")).toBe(NOW);
  });

  it("ignora cookie de outro usuário ou malformado", () => {
    expect(parseActivity(activityValue("u2", NOW), "u1")).toBeNull();
    expect(parseActivity("u1|abc", "u1")).toBeNull();
    expect(parseActivity("u1", "u1")).toBeNull();
    expect(parseActivity(undefined, "u1")).toBeNull();
  });
});

describe("sessionVerdict", () => {
  it("sessão nova e em uso: ok", () => {
    expect(sessionVerdict({ startedAt: NOW - DAY, lastActivity: NOW - DAY, now: NOW })).toBe("ok");
  });

  it("no limite exato do tempo máximo ainda vale; um instante depois expira", () => {
    const limit = SESSION_MAX_AGE_DAYS * DAY;
    expect(sessionVerdict({ startedAt: NOW - limit, lastActivity: NOW, now: NOW })).toBe("ok");
    expect(sessionVerdict({ startedAt: NOW - limit - 1, lastActivity: NOW, now: NOW })).toBe("expirada");
  });

  it("no limite exato da inatividade ainda vale; um instante depois encerra", () => {
    const limit = INACTIVITY_LIMIT_DAYS * DAY;
    expect(sessionVerdict({ startedAt: NOW - 60 * DAY, lastActivity: NOW - limit, now: NOW })).toBe("ok");
    expect(sessionVerdict({ startedAt: NOW - 60 * DAY, lastActivity: NOW - limit - 1, now: NOW })).toBe("inativa");
  });

  it("tempo máximo tem prioridade sobre inatividade", () => {
    expect(sessionVerdict({ startedAt: NOW - 100 * DAY, lastActivity: NOW - 40 * DAY, now: NOW })).toBe("expirada");
  });

  it("atividade de antes do login atual não conta (voltou depois de meses e entrou de novo)", () => {
    expect(sessionVerdict({ startedAt: NOW - 60_000, lastActivity: NOW - 60 * DAY, now: NOW })).toBe("ok");
  });

  it("sem cookie de atividade nem amr ninguém é derrubado", () => {
    expect(sessionVerdict({ startedAt: null, lastActivity: null, now: NOW })).toBe("ok");
  });
});

describe("shouldTouchActivity", () => {
  it("grava na primeira vez e depois só de tempos em tempos", () => {
    expect(shouldTouchActivity(null, NOW)).toBe(true);
    expect(shouldTouchActivity(NOW - ACTIVITY_REFRESH_MS + 1, NOW)).toBe(false);
    expect(shouldTouchActivity(NOW - ACTIVITY_REFRESH_MS, NOW)).toBe(true);
  });
});

describe("parseSessionEndReason", () => {
  it("aceita só os motivos conhecidos", () => {
    expect(parseSessionEndReason("inativa")).toBe("inativa");
    expect(parseSessionEndReason("todas")).toBe("todas");
    expect(parseSessionEndReason("<script>")).toBeNull();
    expect(parseSessionEndReason(null)).toBeNull();
  });
});
