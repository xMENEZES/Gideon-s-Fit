import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { touchSessionActivity } from "./session-activity";

describe("touchSessionActivity", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  function mockFetch(response: Response | Error) {
    return vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => {
        if (response instanceof Error) throw response;
        return response;
      });
  }

  it("chama a função do banco com a sessão e a pessoa", async () => {
    const spy = mockFetch(Response.json("ok"));
    expect(await touchSessionActivity("s1", "u1")).toBe("ok");
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe("https://exemplo.supabase.co/rest/v1/rpc/touch_session_activity");
    expect(JSON.parse(String(init?.body))).toEqual({ p_session_id: "s1", p_user_id: "u1" });
  });

  it("repassa 'inactive'", async () => {
    mockFetch(Response.json("inactive"));
    expect(await touchSessionActivity("s1", "u1")).toBe("inactive");
  });

  it("falha do banco, rede ou resposta estranha nunca derruba ninguém", async () => {
    mockFetch(new Response("erro", { status: 500 }));
    expect(await touchSessionActivity("s1", "u1")).toBe("unknown");
    vi.restoreAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(new Error("timeout"));
    expect(await touchSessionActivity("s1", "u1")).toBe("unknown");
    vi.restoreAllMocks();
    mockFetch(Response.json("outra coisa"));
    expect(await touchSessionActivity("s1", "u1")).toBe("unknown");
  });

  it("sem configuração não chama nada", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const spy = mockFetch(Response.json("ok"));
    expect(await touchSessionActivity("s1", "u1")).toBe("unknown");
    expect(spy).not.toHaveBeenCalled();
  });
});
