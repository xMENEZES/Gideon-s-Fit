// Deslizar o dedo para trocar de aba (celular). Regras puras, sem tela, para os testes.

// Faixa das bordas reservada ao gesto de "voltar" do sistema (Android/iOS): ali o deslizar é ignorado.
export const EDGE_GUARD_PX = 24;

// Direção do gesto: 1 = próxima aba (dedo para a esquerda), -1 = aba anterior (dedo para a direita),
// 0 = não é troca de aba. Só conta um movimento claramente horizontal, longo (pelo menos 1/4 da
// largura, no mínimo 80 px) e rápido; rolar a tela para cima ou para baixo nunca troca de aba.
export function swipeDirection(dx: number, dy: number, width: number, durationMs: number): -1 | 0 | 1 {
  const min = Math.max(80, width * 0.25);
  if (durationMs > 800) return 0;
  if (Math.abs(dx) < min) return 0;
  if (Math.abs(dx) < Math.abs(dy) * 2) return 0;
  return dx < 0 ? 1 : -1;
}

// Aba de destino. Nas pontas não dá a volta (da última não vai para a primeira).
export function targetTab(active: number, direction: -1 | 0 | 1, count: number): number | null {
  if (active < 0 || direction === 0) return null;
  const next = active + direction;
  return next < 0 || next >= count ? null : next;
}

// O toque começou num lugar onde o deslizar tem outro significado (campo, formulário, janela,
// gráfico, lista que rola para o lado) ou perto da borda da tela?
export function startsOnBlockedArea(target: EventTarget | null, x: number, width: number): boolean {
  if (x < EDGE_GUARD_PX || x > width - EDGE_GUARD_PX) return true;
  if (!(target instanceof Element)) return false;
  if (target.closest("input, textarea, select, [contenteditable='true'], form, [role='dialog'], [data-no-swipe], .recharts-wrapper")) {
    return true;
  }
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    const overflowX = getComputedStyle(el).overflowX;
    if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) return true;
  }
  return false;
}
