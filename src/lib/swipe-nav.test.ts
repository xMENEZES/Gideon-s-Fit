import { describe, expect, it } from "vitest";
import { swipeDirection, targetTab } from "@/lib/swipe-nav";

describe("swipeDirection", () => {
  const W = 360;
  it("dedo para a esquerda = próxima aba; para a direita = anterior", () => {
    expect(swipeDirection(-120, 10, W, 300)).toBe(1);
    expect(swipeDirection(120, -10, W, 300)).toBe(-1);
  });
  it("ignora movimento curto, lento ou diagonal (rolagem)", () => {
    expect(swipeDirection(-60, 0, W, 300)).toBe(0);
    expect(swipeDirection(-150, 0, W, 1200)).toBe(0);
    expect(swipeDirection(-120, 90, W, 300)).toBe(0);
    expect(swipeDirection(0, -300, W, 300)).toBe(0);
  });
  it("em tela larga exige 1/4 da largura", () => {
    expect(swipeDirection(-150, 0, 800, 300)).toBe(0);
    expect(swipeDirection(-220, 0, 800, 300)).toBe(1);
  });
});

describe("targetTab", () => {
  it("vai para a vizinha e não dá a volta nas pontas", () => {
    expect(targetTab(0, 1, 4)).toBe(1);
    expect(targetTab(2, -1, 4)).toBe(1);
    expect(targetTab(3, 1, 4)).toBeNull();
    expect(targetTab(0, -1, 4)).toBeNull();
  });
  it("sem aba ativa ou sem gesto, nada acontece", () => {
    expect(targetTab(-1, 1, 4)).toBeNull();
    expect(targetTab(1, 0, 4)).toBeNull();
  });
});
