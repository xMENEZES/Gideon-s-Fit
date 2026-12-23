# Escolha de telas e plano próprio do profissional

## O que é

Cada pessoa escolhe quais telas usa **para si mesma**: **Treino** e/ou **Dieta**. A escolha é feita no primeiro acesso, na tela "O que você quer usar?" (`/escolher-telas`), e muda depois em **Configurações > Opções de uso** (`/conta/configuracoes`). O profissional também pode usar o app para o **próprio** treino e dieta, na área "Meu plano".

## Regras

- **Onde fica a escolha:** na linha do plano próprio (`students` com `trainer_id = profile_id`), nas colunas `has_workout`/`has_diet` que já existiam para os alunos de time. `profiles.modules_chosen` só marca se a pessoa já passou pela tela de escolha (migração `0039`).
- **Quem vê a tela de escolha:** contas **novas** de Uso pessoal e de profissional, logo depois de escolher o perfil. As contas que existiam antes da `0039` saíram marcadas como "já escolheu" e continuam como estavam (Uso pessoal com as duas telas, profissional sem "Meu plano"). A tela mostra o aviso de que a escolha muda em Configurações > Opções de uso.
- **Uso pessoal:** precisa de pelo menos uma tela. O menu (Treino, Alimentar, Status, Time), a tela inicial e o Status seguem a escolha; quem usa só a Dieta abre direto na dieta. Status e Time sempre aparecem.
- **Profissional:** a escolha é **só para ele**, não muda nada para os alunos. Pode escolher "nenhuma" (só acompanha os alunos). Com Treino ou Dieta ligados, ganha o item **"Meu plano"** no menu (no topo e na barra de baixo do celular, que com 6 itens usa letra um pouco menor para nenhum nome ser cortado) e usa as mesmas telas do Uso pessoal em `/meu-plano`, sem "Entrar no time"; no celular, a barra de baixo do "Meu plano" tem o atalho "Alunos". Também pode usar o gerador de treino (mesmas regras de 18 anos e Informações do perfil) e aplicar os próprios modelos em si mesmo (opção "Meu plano (você)", só quando usa aquela tela).
- **Aluno de time:** quem define é o profissional. Na **aprovação** da entrada no time, o profissional marca as telas do aluno, já preenchidas com o que a pessoa usa no plano próprio (ou as duas, se ela não tiver plano próprio); depois continua mudando na configuração do aluno. Em Configurações > Opções de uso o aluno só vê o que foi definido.
- **Ao sair do time** a pessoa volta ao plano próprio, com a escolha que tinha antes (a linha do plano próprio não é apagada ao entrar no time).
- **Desligar uma tela só a esconde:** protocolos, registros e históricos continuam guardados e voltam ao religar. O banco guarda **quando** cada tela ficou desligada (`module_off_periods`, migração `0046`, gravado por um gatilho em `students` em qualquer caminho: Opções de uso, configuração do aluno, aprovação e saída do time). No **Status**, os dias com a tela desligada **não são avaliados**: ficam só com o contorno, saem dos totais e o detalhe do dia não mostra a parte dela. O que foi feito **antes** de desligar continua aparecendo, para consulta (por isso a parte da tela desligada só aparece para quem já tem histórico dela). Ao religar, a avaliação volta a partir daquele dia; o intervalo desligado continua sem avaliação. Nos cards de "Alunos" do profissional, a tela desligada aparece como "Tela desativada". Vale também para o aluno de time e para a visão do profissional. Telas que já estavam desligadas antes da 0046 (sem o dia registrado) contam como desligadas desde o dia seguinte ao último registro nelas (sem registro, desde o início do primeiro protocolo).
- **O plano próprio do profissional nunca é aluno:** fica fora de "Meus alunos", dos alertas de vencimento, do ranking do time, da cota de 200 alunos e das contagens e da trava de exclusão no admin (todos filtram `profile_id <> trainer_id`). Os alunos não enxergam o plano próprio do profissional (RLS).

## Por que assim

- Reaproveitar `has_workout`/`has_diet` na linha do plano próprio evita uma segunda fonte da verdade e faz a volta ao plano próprio (ao sair do time) funcionar sem código extra.
- A linha do plano próprio do profissional só nasce quando ele liga alguma tela: quem não usa não ganha nada no banco nem no menu.
- `modules_chosen` e a criação da linha só mudam pelo servidor (service role): a pessoa não tem permissão de alterar essa coluna nem de inserir em `students`.

## Limites e riscos

- A tela de escolha só aparece uma vez; quem pular (fechando o app) volta a ela no próximo acesso.
- Contas criadas entre a migração e a publicação do código também verão a tela (inofensivo).

## Onde está

`src/lib/modules.ts` (regras, testadas em `modules.test.ts`), `src/lib/actions/modules.ts`, `src/lib/team/solo.ts`, `src/lib/team/requester-modules.ts`, `src/lib/student-options.ts`, `src/app/(auth)/escolher-telas`, `src/app/(account)/conta/configuracoes`, `src/components/shared/modules-form.tsx`, `trainer-nav.tsx`, `join-requests-list.tsx` e os layouts de `(standard)` e `(trainer)`. Migração `0039_module_choice.sql` (teste: `supabase/tests/module_choice_probe.sql`).
