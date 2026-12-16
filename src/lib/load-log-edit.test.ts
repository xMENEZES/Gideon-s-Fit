import { describe, expect, it } from "vitest";
import { canChangeLog, lastLoggedDate } from "./load-log-edit";

const logs = [{ logged_at: "2026-11-03" }, { logged_at: "2026-11-10" }, { logged_at: "2026-11-07" }, { logged_at: "2026-11-10" }];

describe("registro que pode ser corrigido (último treino do exercício)", () => {
  it("o último treino é o dia mais recente, em qualquer ordem", () => {
    expect(lastLoggedDate(logs)).toBe("2026-11-10");
    expect(lastLoggedDate([])).toBeNull();
  });

  it("só os registros do último treino podem ser alterados, inclusive mais de um no mesmo dia", () => {
    expect(logs.filter((log) => canChangeLog(log, logs)).length).toBe(2);
    expect(canChangeLog({ logged_at: "2026-11-07" }, logs)).toBe(false);
    expect(canChangeLog({ logged_at: "2026-11-03" }, logs)).toBe(false);
  });

  it("um registro novo passa a ser o último treino", () => {
    const withToday = [...logs, { logged_at: "2026-12-16" }];
    expect(canChangeLog({ logged_at: "2026-12-16" }, withToday)).toBe(true);
    expect(canChangeLog({ logged_at: "2026-11-10" }, withToday)).toBe(false);
  });
});
