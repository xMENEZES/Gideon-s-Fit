# Status e calendário

## O que é

A aba **Status** mostra como a pessoa está cumprindo o protocolo: um calendário com duas marcas por dia, o detalhe do dia tocado e o resumo de um período. O profissional vê o Status de cada aluno na ficha dele (somente leitura) e um **resumo** de cada aluno nos cards da tela "Alunos".

## Regras do calendário

- **Duas marcas fixas por dia:** a da esquerda é o treino, a da direita é a dieta.
- **A cor só aparece depois que o dia termina.** Hoje fica só com o contorno; dias sem protocolo também.
- **Tela desativada não é avaliada:** nos dias em que Treino ou Dieta esteve desligada (`module_off_periods`, 0046), a marca daquela tela fica só com o contorno, o dia sai dos totais e o detalhe do dia não mostra a parte dela. Os dias de antes de desligar continuam avaliados, para consulta ([escolha-de-telas](escolha-de-telas.md)). Protocolo vencido e ainda ativo continua sendo avaliado (decisão do dono). Cada estado tem cor e forma, para não depender só da cor (daltonismo): verde cheio = completo, amarelo pela metade = parcial, X vermelho = nada feito, traço azul = descanso (só na marca do treino).
- **Treino completo** é o `workout_done` do resultado diário (`daily_scores`), a mesma regra das sequências e dos selos: todos os exercícios de um dia do protocolo registrados na data. Já o "dia treinado" do detalhe conta **qualquer registro** na data.
- **Alimentação só conta dias encerrados.** O dia de hoje aparece como "Em andamento" e só entra nos totais e no aproveitamento quando termina.
- **Dia de descanso** é marcado pela própria pessoa, no cartão do dia (tabela `rest_days`, migração `0030`). Um gatilho recusa marcar um dia que já tem exercício registrado. A pessoa grava; o profissional só lê. **Descanso não segura a sequência** (decisão do dono).
- **Seleção:** um toque num dia mostra o dia; um segundo toque em outro dia forma um período (totais e só as ocorrências "Não fez", com motivo). A seleção é instantânea no cliente. Os atalhos "Todo o histórico", "Protocolo atual" e "Últimos 7, 14 e 30 dias" são resolvidos no servidor.
- **Cartão "Conquistas" (acima do calendário):** aparece junto com a tela; o conteúdo (sequências e selos) carrega em segundo plano dentro de um espaço reservado do mesmo tamanho (`AchievementsSkeleton`), então o calendário não é empurrado. A setinha do título **minimiza** o cartão; a escolha fica **neste aparelho** (cookie `gf_conquistas`, um ano), lida pelo servidor, então a tela já abre minimizada e, minimizado, os dados nem são buscados. Ao abrir de novo, a tela é atualizada (`router.refresh`) e o conteúdo chega no espaço reservado. Arquivos: `achievements-card.tsx`, `achievements-panel.tsx`, `achievements-skeleton.tsx`, `lib/achievements-pref.ts`.
- **Todo o histórico (padrão):** sem parâmetros na URL, o calendário vai do início do primeiro protocolo até hoje (limite de 400 dias), e cada dia é avaliado pelo protocolo que valia nele (`buildWorkoutHistoryStatus` / `buildMealHistoryStatus` em `src/lib/status.ts`). Assim, um protocolo novo não esconde o que foi feito antes dele. "Protocolo atual" (`?ver=atual`) e os botões de cada protocolo (`?treino=` / `?alimentar=`) mostram um protocolo só; o texto abaixo do calendário cita o protocolo atual.

## Resumo nos cards do profissional

Cada card de "Alunos" mostra "Treino: X de Y dias treinados" ("1 de 1 dia treinado" quando o período tem 1 dia) e "Dieta: N% (feitas de previstas)". O resumo carrega em segundo plano (Suspense), para os nomes aparecerem sem esperar, e todos os cards compartilham **uma única consulta** para o time inteiro (`getTeamStatusSummaries`, com cache por requisição). A tela "Status do time" separada foi removida; `/dashboard/status` redireciona para `/dashboard`.

## Onde está

`src/lib/status.ts`, `src/lib/status-select.ts`, `src/lib/status-summary.ts`, `src/lib/data/team-status.ts`, `src/lib/rest-day.ts` e os componentes `status-*.tsx`. Migrações `0027` (resultado diário) e `0030` (descanso).
