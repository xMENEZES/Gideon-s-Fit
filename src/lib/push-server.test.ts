import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { sendRestAlarm } from "./push-server";
import { ALARM_CHECK_MS } from "./rest-push";

// Cliente falso: só o que sendRestAlarm usa. `statuses` é a sequência devolvida a cada conferência.
function fakeClient(statuses: string[]) {
  const calls = { checks: 0, claims: 0 };
  const client = {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                maybeSingle: async () => {
                  const status = statuses[Math.min(calls.checks, statuses.length - 1)];
                  calls.checks += 1;
                  return { data: { status } };
                },
              };
            },
          };
        },
        update() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    select: async () => {
                      calls.claims += 1;
                      return { data: [] };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { client: client as never, calls };
}

describe("sendRestAlarm", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("termina na primeira conferência depois do cancelamento, sem esperar o descanso todo", async () => {
    const { client, calls } = fakeClient(["cancelled"]);
    const dueAt = new Date(Date.now() + 240_000).toISOString();
    let done = false;
    const run = sendRestAlarm(client, "a", dueAt, null).then(() => (done = true));

    await vi.advanceTimersByTimeAsync(ALARM_CHECK_MS);
    await run;
    expect(done).toBe(true);
    expect(calls.checks).toBe(1);
    expect(calls.claims).toBe(0);
  });

  it("aviso que segue pendente espera até o horário e tenta enviar", async () => {
    const { client, calls } = fakeClient(["pending"]);
    const dueAt = new Date(Date.now() + 35_000).toISOString();
    const run = sendRestAlarm(client, "a", dueAt, null);

    await vi.advanceTimersByTimeAsync(35_000);
    await run;
    expect(calls.checks).toBe(3); // 10 s, 20 s, 30 s; aos 35 s vai direto ao envio
    expect(calls.claims).toBe(1);
  });
});
