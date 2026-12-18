import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next";

const ORIGIN = "https://gideons-fit.vercel.app";

describe("safeNextPath", () => {
  it("aceita caminhos internos e mantém a busca", () => {
    expect(safeNextPath("/conta/dados", ORIGIN)).toBe("/conta/dados");
    expect(safeNextPath("/meu-plano/treino?aba=2", ORIGIN)).toBe("/meu-plano/treino?aba=2");
    expect(safeNextPath("/", ORIGIN)).toBe("/");
  });

  it("descarta o fragmento", () => {
    expect(safeNextPath("/conta#x", ORIGIN)).toBe("/conta");
  });

  it("recusa endereços que saem do site", () => {
    for (const evil of [
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r/evil.com",
      "/\t\\evil.com",
      "https://evil.com",
      "http:evil.com",
      "javascript:alert(1)",
      " /evil",
      "evil.com",
    ]) {
      expect(safeNextPath(evil, ORIGIN), JSON.stringify(evil)).toBeNull();
    }
  });

  it("recusa vazio e nulo", () => {
    expect(safeNextPath("", ORIGIN)).toBeNull();
    expect(safeNextPath(null, ORIGIN)).toBeNull();
    expect(safeNextPath(undefined, ORIGIN)).toBeNull();
  });
});
