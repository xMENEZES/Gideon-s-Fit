# Retorno de toque (efeito visual e vibração)

## O que é

Ao tocar num botão, a pessoa recebe um retorno imediato de que o toque foi registrado, para não ficar sem saber se a ação aconteceu:

- **Visual (todos os aparelhos):** o controle encolhe um pouco (`scale(0.95)`) e clareia (`brightness(1.25)`) enquanto o dedo está nele, e volta ao soltar (~0,1 s). Botões fantasma e de contorno (a maioria dos botões de ícone) também ganham o fundo `bg-muted`. O cinza padrão do navegador no toque foi desligado (`-webkit-tap-highlight-color: transparent`). Com "reduzir movimento" ligado no aparelho, só clareia.
- **Vibração (Android):** 10 ms ao tocar num botão ativo. No iPhone o Safari não deixa sites vibrarem, então lá só existe o efeito visual.

## Regras

- Vale para o `Button` e para botões próprios, abas, itens de menu, caixas de marcar, interruptores e links com cara de botão: o mesmo conjunto em `globals.css` (efeito visual) e em `TAP_TARGET_SELECTOR` (`src/lib/tap-feedback.ts`, vibração). Mudou um, mude o outro.
- Controle desabilitado (`disabled`, `aria-disabled="true"`, `data-disabled`) não reage nem vibra.
- A vibração sai no `click` (o toque terminou sem rolar a tela), só para dedo ou caneta (não mouse). O `click` também é o gesto que o navegador exige para permitir vibrar.
- **Vibrar ao tocar** em Configurações > Permissões liga e desliga a vibração **neste aparelho** (`localStorage`, chave `gf_vibrar_ao_tocar`; vem ligada). Ao ligar, o aparelho vibra uma vez como amostra.

## Limites

- O retorno confirma o **toque**, não o resultado da ação. Ações que demoram para salvar continuam dependendo da mensagem ou do estado de "salvando" de cada tela.
- Alguns Android desligam a vibração do sistema (modo silencioso, economia de bateria); aí o navegador ignora o pedido.

## Onde está

`src/app/globals.css` (fim do arquivo), `src/components/ui/button.tsx`, `src/lib/tap-feedback.ts` (+ teste), `src/components/shared/tap-feedback.tsx` (ouvinte único no layout raiz) e `src/components/shared/tap-feedback-card.tsx` (Configurações > Permissões).
