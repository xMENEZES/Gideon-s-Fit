# Menu e navegação

## Menu inferior no celular

- No celular (abaixo de 640 px) o menu é uma **cápsula flutuante** no rodapé (`BottomNav`), para aluno, Uso pessoal e profissional: só a aba ativa mostra o nome (o nome abre e fecha com a largura animada e o destaque passa para a aba tocada antes mesmo de a tela carregar). A partir de 640 px os links ficam no topo e a cápsula some.
- **Deslizar para trocar de aba:** no celular, dedo para a esquerda = próxima aba do menu, para a direita = anterior (sem dar a volta). Só conta movimento claramente horizontal, longo (1/4 da largura, mín. 80 px) e rápido; é ignorado perto das bordas (gesto de voltar do sistema), em campos, formulários, janelas, gráfico e listas que rolam para o lado, e com uma janela aberta. Regras em `src/lib/swipe-nav.ts`.
- **Animação da troca de aba:** `TabTransition` (em `bottom-nav.tsx`) envolve o conteúdo das telas com abas num `<ViewTransition>` do React com a chave da aba; o toque no menu e o deslizar passam `transitionTypes` (`nav-forward`/`nav-back`) e o CSS em `globals.css` desliza a tela nova 40 px com fade (cerca de 0,25 s). O topo e a cápsula não se mexem; dentro da mesma aba, no recarregar e no voltar do navegador não há animação; com "reduzir movimento" a troca é instantânea; navegador sem suporte troca sem animar.
- A cápsula **some ao rolar para baixo e volta ao rolar para cima** (com uma tolerância de 8 px para ignorar tremida do dedo); no topo da página sempre aparece.
- **Itens do aluno:** Treino, Alimentar, Status, Ranking (só se o profissional ligou) e Time. **Itens do Uso pessoal:** Treino e Alimentar conforme a escolha de telas, Status e Time. **Itens do profissional:** Alunos, Modelos, Mensagens, Ranking, Alertas e, se ele usa o app para si, Meu plano (dentro do "Meu plano" a barra de baixo mostra Treino/Alimentar, Status e o atalho Alunos). Ver [escolha-de-telas](escolha-de-telas.md).
- **Contagens no profissional:** "Alunos" mostra as solicitações de entrada pendentes e "Alertas" mostra os protocolos que terminam em até 7 dias. As contagens carregam em segundo plano (Suspense) e são feitas **uma vez por visita** (cache por requisição), porque o menu aparece em dois lugares (topo e barra de baixo).
- Um componente não atravessa do servidor para o cliente, então os ícones são passados **por nome**, e as contagens como elementos já renderizados.

## Item ativo

`src/lib/nav.ts` decide o item ativo: a própria rota e as filhas contam. `exact` limita à própria rota (para `/dashboard`, pai das outras) e `alsoActiveFor` acrescenta prefixos (a ficha do aluno ativa "Alunos").

## Rotas de entrada

As raízes das áreas só redirecionam (`/aluno` → `/aluno/treino`, `/meu-plano` → `/meu-plano/treino`), feito no `next.config.ts` antes de renderizar o layout, para poupar uma ida ao banco. A tela "Status do time" do profissional foi removida; `/dashboard/status` redireciona para `/dashboard`.

## Onde está

`src/components/shared/bottom-nav.tsx`, `nav-link.tsx`, `top-bar.tsx`, `section-tabs.tsx`, `trainer-nav-badges.tsx`, `src/lib/nav.ts` e os `layout.tsx` de cada área.
