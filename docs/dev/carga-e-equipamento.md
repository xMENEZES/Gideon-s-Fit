# Registro de carga e equipamento

## O que é

Quem treina registra, por exercício de musculação, o que realmente fez: carga, repetições, séries feitas e, opcionalmente, o equipamento (halter, máquina ou barra). Os registros ficam em `exercise_load_logs` e alimentam o histórico de carga, o Status, os resultados diários e os selos.

## Regras

- **Quem registra:** o aluno (ou a pessoa no plano próprio). O profissional só lê. Quem levanta o peso é quem registra; a carga que o profissional sugere fica em `exercises.recommended_load_kg`.
- **Editar e apagar registro** (migração `0040`). O balão da carga atual ("X kg atual") tem um **lápis dentro, à direita**: ele abre a edição do **registro mais recente** daquele exercício (no mesmo dia, o último criado), com carga, repetições, séries e equipamento; dentro da edição há **"Apagar registro"**, com confirmação. O valor do balão continua abrindo o histórico, que mostra só o gráfico. Registros mais antigos ficam só para consulta (**só o último treino daquele exercício** pode ser alterado). A regra está em `src/lib/load-log-edit.ts` e vale na tela e no servidor (`updateLoadLog`/`deleteLoadLog` recusam os demais). **A data não muda**: o dia treinado, as sequências e os selos dependem dela; o banco nem deixa alterar `logged_at`, `exercise_id` ou `created_by` (permissão por coluna). Apagar recalcula o resultado do dia (gatilho `score_from_load_log` agora também em `delete`); os selos já conquistados ficam. O tipo do exercício também é conferido na edição (`exercise_load_logs_kind_guard` em `insert or update`). O profissional só lê. O lápis aparece só onde a pessoa registra (tela do dia e montagem do plano próprio); nos históricos de protocolos antigos e na visão do profissional, não. Registros de cardio ainda não têm edição na tela.
- **A data nunca vem do cliente.** O servidor grava sempre o dia de hoje em Brasília (`todayBR()`). O banco usa UTC e viraria o dia às 21h; a política `load_logs_insert` só aceita a data de hoje (com folga de um dia por causa do UTC).
- **Conjugado ("10 + 15").** Carga e repetições aceitam de 1 a 4 valores separados por " + ". O texto completo vai para `weight_text` e `reps_text`; o **primeiro valor** vai para `weight_kg` e `reps_done`, que são o que o gráfico, a carga atual, o dia treinado e os gatilhos usam. Migração `0028`.
- **Séries feitas** (`sets_done`, de 1 a 99, só musculação). É opcional: em branco, o servidor grava o número de séries definido no exercício (a premissa é que a pessoa fez o previsto). Registros antigos ficam nulos e aparecem como antes. Migração `0029`.
- **Equipamento** (`equipment`: `halter`, `maquina`, `barra` ou `cross`, só musculação). Opcional; tocar de novo no botão marcado desmarca. O diálogo já vem com a **última escolha daquele exercício** (o registro mais recente que tem equipamento; desmarcar e salvar grava sem equipamento, mas a sugestão seguinte volta à escolha anterior). O Status mostra o equipamento no fim da linha ("4 séries · 30 kg x 10 · Máquina"). Migrações `0032` e `0036` (a 0036 só acrescentou `cross` à lista aceita). Os 4 botões ficam sempre na mesma linha (no celular com folga menor entre eles, testado até 320 px de largura).

- **Gráfico do histórico** (toque em "X kg atual"). Mostra os **7 registros mais recentes** do exercício (com a nota "Mostrando os 7 registros mais recentes de N" quando há mais), com a **data (dd/mm) de cada dia treinado embaixo do ponto correspondente**. Os rótulos usam `interval={0}` para nenhum ser escondido (por padrão o gráfico some com os que "se sobrepõem") e há folga nas bordas para o primeiro e o último ponto não ficarem cortados. A data é formatada em UTC, porque `logged_at` é só uma data e o fuso do Brasil faria perder um dia. Precisa de 2 registros ou mais; com 1 aparece o aviso para registrar mais cargas. **O peso de cada dia fica escrito sobre o ponto** (formato brasileiro, "42,5"; no conjugado, o texto todo, "10 + 15"), com margem em cima para o valor do ponto mais alto não ser cortado.
- **Exercício da vez** (treino do dia). O primeiro exercício do dia, na ordem do treino, ainda sem registro na data fica em destaque (borda e selo "Exercício da vez"). Ao registrar carga e repetições, o destaque passa para o próximo e a tela rola até ele (sem animação para quem pediu menos movimento ao sistema). Só na tela do dia; nas telas de montagem não há destaque. Regra em `currentExerciseId` (`src/lib/today.ts`, com testes).

## Por que assim

- Séries, conjugado e equipamento são **colunas opcionais**: registros antigos continuam válidos, e a versão anterior do app continua funcionando com o banco já migrado.
- O primeiro valor do conjugado nas colunas numéricas evita mexer em tudo o que já lia números.

## Onde está

`src/components/shared/add-load-log-dialog.tsx`, `createLoadLog` em `src/lib/actions/workouts.ts`, `src/lib/load-values.ts`, `src/lib/equipment.ts`, `describeWorkoutSet` em `src/lib/status.ts`, `load-history-dialog.tsx`, `load-chart.tsx` e `src/lib/load-chart-data.ts` (dados do gráfico, com testes). Migrações `0028`, `0029`, `0032`, `0036` e `0040` (teste: `supabase/tests/edit_load_logs_probe.sql`).
