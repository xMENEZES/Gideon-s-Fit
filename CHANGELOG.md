# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões seguem [SemVer](https://semver.org/lang/pt-BR/) (veja `docs/VERSIONAMENTO.md`).

## Não lançado

### Corrigido
- **Textos (QA B3, B4, B5 e B9):** o card do aluno dizia "1 de 1 dias treinados" e agora diz "1 de 1 dia treinado" (com 2 dias ou mais, nada muda); o botão de fechar das janelas é lido como "Fechar" pelo leitor de tela, e não mais "Close"; no cadastro, "protocolos de treino e/ou alimentação" virou "protocolos de treino, de alimentação ou dos dois" e "As senhas não coincidem." ganhou ponto final; "Entrar com chave de acesso" ganhou a linha "Use o mesmo desbloqueio do seu aparelho, sem digitar senha". Os textos sobre chave de acesso (Configurações, Termos de Uso e Política de Privacidade, atualizados em 29/12/2026) deixam de prometer digital, rosto ou PIN: quem escolhe o método é o aparelho.
- **Layout no celular (QA B2 e B11):** no iPhone (375 px), o ano da data de término aparecia cortado ("202…") e alguns textos de exemplo também ("Escolha a unidad…", "Mobilidad…"). O ano ganhou largura própria (quem encolhe é o mês) e os exemplos ficaram mais curtos ("Unidade", "Ex.: Funcional, Mobilidade"). Os botões ✓ e ✕ das refeições passam a ter o texto "Fiz" e "Não fiz" embaixo, e o texto também é tocável.
- **Comportamento (QA B6, B7, B8 e B10):** quando o servidor atinge o limite de envio de e-mails, a tela diz "O envio de e-mails está temporariamente limitado…" em vez de "Muitas tentativas…", que confundia quem estava na primeira tentativa. O treino vazio não repete no topo as ações do "Como você quer começar?", e a dieta vazia ganhou o mesmo bloco, com "Montar do zero". Os formulários deixam de mostrar os balões do navegador e mostram só as mensagens do app (as que faltavam em português foram escritas). Depois de excluir a conta, a tela inicial mostra "Sua conta foi excluída.".
- **Botões do card de exercício (QA M1):** em tela de 320 px ou com fonte grande, "Editar registro de hoje" e "Registrar" passavam da borda do card. O botão passa a se chamar "Editar hoje" (o leitor de tela continua lendo "Editar registro de hoje") e a fileira quebra de linha quando não cabe, também no cardio.
- **Calendário do Status sem depender só da cor (QA M2):** com daltonismo, "incompleto" (amarelo) e "nada feito" (vermelho) ficavam quase iguais. Agora cada estado tem também uma forma própria, no calendário e na legenda: cheio = completo, metade = incompleto, X = nada feito, traço = descanso. O que o leitor de tela anuncia não muda.
- **Modelo vazio atribuído sem aviso (QA M3):** um modelo sem nenhum dia de treino (ou sem nenhuma refeição) podia ser atribuído, e o aluno ficava com um protocolo vazio enquanto o atual ia para o histórico. Agora "Atribuir" abre só com o aviso "Este modelo ainda não tem dias de treino. Adicione pelo menos um dia antes de atribuir." e o botão fica desativado; o servidor também recusa, inclusive em "Novo protocolo" a partir de um modelo vazio ou do protocolo vazio de outro aluno.
- **Anotação de "refeição não feita" perdida (QA M4):** o motivo digitado só era gravado ao tocar em "Salvar anotação"; quem saía da tela antes perdia o texto sem aviso. Agora ele é salvo sozinho ao sair do campo (e, por garantia, ao sair da tela). O botão continua aparecendo enquanto há texto não salvo, e o mesmo texto não é gravado duas vezes.
- **Fonte grande no celular (QA M5 e B1):** os botões de equipamento (Halter, Máquina, Barra, Cross) ficavam colados e cortados, e o nome "Gideon's Fit" no topo quebrava em duas linhas. Agora os botões passam para duas colunas quando não cabem numa linha (também em 320 px com fonte normal, onde "Máquina" era cortado), e o topo mostra só o logo quando falta espaço (o nome continua para leitor de tela). Com fonte normal a 360 px, nada muda.
- **Status "pulando" ao abrir:** o cartão de Conquistas carregava depois e empurrava o calendário para baixo. Agora ele aparece junto com a tela, com um espaço reservado enquanto os dados chegam.
- **Status depois de um protocolo novo:** ao cadastrar um protocolo novo, o calendário do Status passava a começar nele e o histórico dos dias anteriores parecia sumir. Agora o Status abre em "Todo o histórico": o calendário vai do primeiro protocolo até hoje, cada dia avaliado pelo protocolo que valia nele. Os atalhos passam a ser Todo o histórico, Protocolo atual e Últimos 7/14/30 dias; os botões de cada protocolo continuam.
- **Carga com vírgula:** a carga atual ("22,5 kg atual"), a carga sugerida, o gráfico e os registros do Status mostravam o número com ponto ("22.5"). Agora todos usam vírgula decimal, inclusive no texto de exercício conjugado ("10 + 12,5").
- **Status com Treino ou Dieta desligado:** os dias seguintes ao desligamento continuavam avaliados ("nada feito" em vermelho) e o detalhe do dia mostrava a parte da tela desligada. Agora o banco guarda quando cada tela ficou desligada (migração `0046_module_off_periods.sql`) e esses dias não são avaliados; o que foi feito antes continua no calendário para consulta, e religar volta a avaliar a partir daquele dia. Cards de "Alunos" mostram "Tela desligada". Telas já desligadas contam a partir do dia seguinte ao último registro nelas.
- **Cache do app (service worker):** os arquivos estáticos (scripts, estilos, ícones) às vezes não eram guardados para uso sem internet, com o erro "Response body is already used" no console: a cópia era feita depois de a página já ter lido a resposta. Agora a cópia é feita assim que a resposta chega.
- **Excluir a conta:** voltava "Não foi possível excluir a conta" para quem já tinha treino, dieta ou registros (o banco conferia quem criou cada protocolo e registro no meio da exclusão em cascata). Migração `0045_account_delete_fix.sql`: essa conferência passa para o fim da transação. O motivo de uma falha na exclusão agora vai para o log do servidor.
- **Retorno de toque no Android:** a vibração dos botões passa de 10 ms para 30 ms (10 ms não fazia o motor girar em vários celulares) e passa a valer também quando o app instalado não informa o tipo do toque; o efeito visual fica visível por pelo menos 0,15 s mesmo num toque rápido.

### Adicionado
- **Conquistas minimizável no Status:** a setinha do título minimiza o cartão, e a escolha fica guardada neste aparelho (a tela já abre minimizada e, assim, nem busca os dados).
- **Mais de um peso no mesmo exercício:** o botão "+" dos campos (que parecia "aumentar o peso") deu lugar ao link "Registrar outro Peso / Rep", que acrescenta linhas de peso + repetições (até 4). O card mostra os pares numa linha só ("Última: 20×12 · 25×10 kg") e o gráfico de carga passa a usar o maior peso do dia.
- **Registro no próprio card:** "Registrar" abre o formulário dentro do card do exercício (sem janela), já preenchido com a última vez; a linha "Última vez: …" mostra o que foi feito e **"Igual à última"** grava o mesmo registro com um toque. Depois de gravar aparece "Desfazer". "Editar registro de hoje" corrige no card.
- **Menu em cápsula flutuante** no celular (só a aba ativa mostra o nome, com animação), **deslizar o dedo para trocar de aba** e **animação suave na troca de telas** (direção conforme a navegação; respeita "reduzir movimento").
- **Importar treino de planilha** (sem IA): botão "Importar planilha" no treino (aluno, Meu plano e Editar plano do Uso Pessoal). Modelo .xlsx com a explicação de cada coluna logo abaixo do título e a aba "Como preencher"; aceita também planilha própria com títulos parecidos e .csv. Antes de salvar, uma revisão mostra o que veio, aponta o que corrigir e sugere nomes do catálogo; o treino salvo vira o protocolo ativo e o anterior vai para o histórico. Migração `0044_import_workout.sql` (função de gravação numa transação).
- **Tipo do treino como etiqueta livre:** além de Força e Cardio, o exercício pode ter qualquer tipo (Resistência, Funcional, HIIT, Mobilidade...), no formulário de exercício (com sugestões) e na planilha; aparece como selo no cartão e vai junto ao duplicar o protocolo e nos modelos. O jeito de registrar continua sendo séries e repetições, ou tempo e distância.
- **Retorno de toque:** ao tocar num botão, ele encolhe e clareia rapidamente (todos os aparelhos) e, no Android, o aparelho dá uma vibração curta. A vibração pode ser desligada em Configurações > Permissões > **Vibrar ao tocar** (vale para o aparelho). No iPhone só há o efeito visual (o Safari não permite vibração). Veja `docs/dev/retorno-de-toque.md`.

### Alterado
- **Revisão dos textos do app:** cerca de 170 textos reescritos em telas, avisos e mensagens de erro, para uma redação mais clara e consistente. "O sistema" e "o app" passam a "o Gideon's" (nos Termos, na Privacidade e no aceite de dados, "Gideon's Fit"); abas e rótulos usam "Treino" e "Dieta" (fim de "Prot. Treino", "Prot. Alimentar" e "Alimentar" sozinho); ligar/desligar vira ativar/desativar, guardar vira salvar, apagar vira excluir ("Esta ação não pode ser desfeita."); "e-mail" com hífen; plurais corretos ("1 dia", "Faltam 3 dias"); "Não autenticado." vira "Sua sessão expirou. Entre novamente."; "Uso pessoal" e "Uso profissional" com minúscula; a aba "Permissões" passa a "Conta e segurança" (a rota não muda). O gerador de treino passa a nomear os dias "Treino A - Superior" (só treinos gerados daqui em diante). Só texto: banco, regras e funcionamento não mudam.
- **Treino vazio:** quem ainda não tem treino vê "Como você quer começar?" com as três formas de criar (gerar um treino, importar uma planilha ou montar do zero), cada uma com uma frase e o botão; na tela do aluno, o profissional vê importar ou montar do zero (citando os modelos, quando tem). Substitui o texto "Nenhum protocolo de treino ativo" e o convite só para gerar.
- **Dependências (minor/patch):** Next 16.5.3, supabase-js 2.120.1 (chave de acesso passa a ser estável na biblioteca), react-hook-form 7.94, @hookform/resolvers 7.0.22, recharts 3.11.3, lucide-react 1.94, tailwind-merge 3.7.3, tw-animate-css 1.5, Tailwind 4.3.5, vitest 5.1.2, shadcn 4.24.1 e tipos. Substitui o PR do Dependabot #76. Sem mudança de comportamento.

### Segurança
- **Achados baixos (parte 3, migração `0043_transactions_and_activity.sql`):** aprovar entrada no time, sair do time, remover aluno e desvincular o time antes de excluir a conta do profissional passam a ser transações no banco (tudo ou nada; antes eram vários passos separados). A inatividade de 30 dias passa a valer pelo servidor (`session_activity`, gravada pelo middleware a cada 12 h, e `check_session`), e não só pelo cookie. **Exige rodar a 0043 em produção antes do deploy.**
- **Achados baixos (parte 2, migração `0042_server_side_rules.sql`):** o banco passa a impor as regras que só o app conferia: endereço de notificação só de servidores de push conhecidos (antes o servidor fazia POST em qualquer `https://`); marcar refeição só hoje e até 3 dias antes (horário de Brasília), em protocolo ativo e depois do início; data de início de protocolo gravada por usuário só hoje ± 1 dia; aceite dos Termos com data e versão gravadas pelo servidor no cadastro. **Exige rodar a 0042 em produção antes do deploy.**
- **Achados baixos (parte 1):** o servidor deixa de enviar `X-Powered-By: Next.js`; "Remover aluno" do administrador só remove conta de aluno (não o plano próprio de um profissional nem outra conta); as ações que gravam com a chave de serviço (escolha de perfil, Opções de Uso e as ações de time) passam a confirmar no banco que a sessão ainda vale, e não funcionam mais depois de "Sair". Promoção a administrador documentada fora das migrações. Sem migração.
- **CSP:** `'unsafe-inline'` registrado como risco aceito (nonce deixaria a abertura do app 0,4–0,7 s mais lenta; SRI quebra o app), com medições em `docs/dev/seguranca-csp.md`. O lint passa a proibir `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML` e `document.write`, e falha o CI se aparecerem.
- **Processo:** varredura de segredos (Gitleaks) no CI e hook local `.githooks/pre-push` que recusa push direto na `main`. `AGENTS.md` e `docs/VERSIONAMENTO.md` corrigidos: a `main` não é protegida pelo GitHub no plano gratuito.
- **Aviso do fim do descanso:** a espera no servidor termina em até 10 s quando o aviso é cancelado (antes ficava presa até 240 s) e a rota passa a aceitar no máximo 60 avisos criados por hora por pessoa. Fecha o abuso de agendar e cancelar em laço, que gerava custo e podia esgotar a Vercel. Sem migração.
- **Login por e-mail:** o contador "mesmo e-mail, de qualquer IP" passa a contar só depois de o Supabase aceitar o CAPTCHA e recusar a senha. Antes, um robô com token de CAPTCHA falso travava o login de qualquer pessoa indefinidamente. Sem migração.
- **Dependências:** `npm audit fix` corrige 2 falhas críticas em ferramentas de desenvolvimento (`vite` 8.4.4, execução remota no servidor de desenvolvimento; `cross-spawn` 7.1.2, injeção de comando no Windows), além de `minimatch` e `semver` (este também usado pelo `sharp` em produção). Substitui os PRs do Dependabot #64, #59 e #58. O CI passa a rodar `npm audit --audit-level=high` e barra falha alta ou crítica.
- As páginas de **Administração** (`/admin` e `/admin/profissionais/<id>`) passam a conferir, elas mesmas, que quem pede é administrador antes de ler qualquer dado com a chave de serviço. Antes só o layout conferia; como layout e página rodam em paralelo, qualquer conta logada podia receber no payload da página os nomes e e-mails de profissionais e alunos. Sem migração; nada muda para o administrador.
- **Sessão roubada não vira mais acesso permanente:** "Sair de todos os aparelhos" e a troca ou redefinição de senha pelas telas do app passam a **remover todas as chaves de acesso** da conta (e a troca de senha encerra as sessões dos outros aparelhos). Quem tiver criado uma chave com a sessão de outra pessoa perde o acesso assim que ela reage. A própria pessoa precisa criar as chaves de novo.
- **Excluir a conta** passa a exigir ter entrado nos últimos 15 minutos, conferido no servidor; fora do prazo, a tela oferece "Entrar de novo".
- As telas **Nova senha** (`/redefinir-senha`) e **Complete seu cadastro** (`/definir-senha`) só abrem para quem acabou de chegar pelo link do e-mail; qualquer outra sessão vai para Configurações. Sem migração.
- **Retorno do login (`/auth/callback`):** deixa de aceitar sessão pelo fragmento da URL (um link montado por outra pessoa podia fazer a vítima usar a conta dela), passa a validar o destino `?next=` como o navegador o interpreta (fechava o desvio com `%09` para outro site) e não mostra mais texto vindo da URL. O **convite de profissional** passa a usar `/auth/confirm`, como os outros links de e-mail: exige trocar o template "Invite user" no Supabase **antes** do deploy. Sem migração.

## [1.8.1] - 2026-11-12

Deploy em produção, sem migração (tag no commit `cfcc459`). Só um arquivo estático do site muda; nada muda para quem usa o app.

### Alterado
- O site passa a reconhecer **duas assinaturas** do app Android: o `assetlinks.json` ganhou a impressão digital do keystore novo e manteve a do antigo. Prepara a versão 2 do app (ícone novo, "G" roxo), que será assinada com a chave nova. Sem migração; só um arquivo estático do site.
- Nota de projeto sobre o app Android (`docs/dev/app-android.md`) e teste que protege o formato do `assetlinks.json`.

## [1.8.0] - 2026-11-12

Deploy em produção com a migração `0038_generated_workout.sql` (descanso opcional e função que grava o treino gerado; tag no commit `431e323`). O gerador foi liberado para todos os Usuários Padrão maiores de 18 anos, com a classificação e as regras ainda em rascunho, sem a revisão de um profissional de educação física.

### Alterado
- O **descanso** entre as séries (`rest_seconds`) passa a ser **opcional** e sem valor padrão. Sem descanso definido, o cartão do exercício não mostra "Xs descanso" nem o cronômetro, e o campo "Descanso" ao editar o exercício pode ficar em branco. Ao criar um exercício à mão o campo continua vindo com 60. Exige a migração `0038_generated_workout.sql`.

### Adicionado
- **Gerar meu treino** (Usuário Padrão, a partir de 18 anos): assistente com cinco perguntas (experiência, dias por semana, objetivo, onde treina e dores ou lesões), prévia do treino com séries e repetições (e cardio, quando o objetivo pede) e "Gerar outra variação". Usa nascimento, altura e peso de Meus Dados, que a própria tela pede se faltarem. **O gerador não sugere descanso.** As respostas não ficam guardadas: só o treino gerado, que vale por 8 semanas e manda o treino anterior para o histórico. Base: classificação de 161 exercícios, regras de séries e repetições por nível, objetivo, idade e dias, e o motor, em `src/lib/workout-generator/`. Exige a migração `0038_generated_workout.sql` (função que grava o treino numa transação). Veja `docs/dev/gerador-de-treino.md`.
- A política de privacidade passa a descrever o treino gerado e o que não fica guardado.

## [1.7.0] - 2026-11-12

Deploy em produção com a migração `0037_body_data.sql` (tabela nova, só acrescenta; tag no commit `86cb61f`).

### Alterado
- A tela **Minha conta** passou a se chamar **Perfil** (ícone de pessoa no topo) e ganhou duas opções em lista: **Meus Dados** (novo) e **Informações da Conta**, que traz o que a tela já tinha (aviso de descanso e exclusão de conta). O endereço `/conta` continua valendo e leva a Meus Dados.
- Política de privacidade atualizada (12/11/2026): dados de saúde (data de nascimento, altura e peso), consentimento, acesso do profissional e idade mínima de 18 anos para esses dados.

### Adicionado
- **Meus Dados**: cada pessoa pode informar data de nascimento (obrigatória), altura e peso (opcionais), **só para maiores de 18 anos** e **com consentimento**, que pode ser retirado com "Apagar meus dados". O **profissional vê, somente leitura**, os dados dos alunos do time na nova aba **Dados** da ficha do aluno. Exige a migração `0037_body_data.sql` (tabela nova, só acrescenta), que deve rodar **antes** do deploy. Base para o gerador de treino do Usuário Padrão (próximas etapas).

## [1.6.0] - 2026-11-12

Deploy em produção, sem migração (tag no commit `d2555a6`).

### Segurança
- Atualização do grupo de dependências: Next 16.4.3 → 16.4.5, `@supabase/supabase-js` 2.119, `lucide-react` 1.70, Tailwind 4.3.4, `eslint-config-next` 16.4.5 e Vitest 5.1 (mudanças pequenas e correções). O `npm audit` da produção já dava 0 vulnerabilidades e continua dando.
- Alerta do Dependabot em `minimatch` (negação de serviço) resolvido: as duas ferramentas de desenvolvimento que o usavam (lint e CLI de componentes) passam a usar a versão 11.0.8 por `overrides` no `package.json`. Ele nunca fez parte do app em produção.
- Alerta em `deepmerge` (poluição de protótipo) **não tem versão corrigida** publicada e vem só da CLI de componentes (`shadcn`), usada em desenvolvimento. Fica registrado como risco aceito até sair a correção.

### Alterado
- `@hookform/resolvers` atualizado da 5.4 para a 7.0.6 (a conexão entre os formulários e a validação com `zod`). As mudanças das versões 6 e 7 que quebram compatibilidade são só dos resolvers de `effect` e `typebox`, que o projeto não usa; o de `zod` segue igual. Nenhuma tela muda.

## [1.5.0] - 2026-11-12

Deploy em produção com a migração `0036_equipment_cross.sql` (só amplia a lista de equipamentos aceita; tag no commit `c8ad225`).

### Alterado
- Margem lateral das telas no celular reduzida de 24 px para 12 px (áreas do profissional, do aluno, do Usuário Padrão, administrador e Minha conta), e a barra do topo acompanha. Em telas maiores (a partir de `sm`) nada muda; a página fica mais larga e os cartões aproveitam melhor a tela.

### Adicionado
- **Cross** como equipamento no registro de carga (ao lado de Halter, Máquina e Barra), com o mesmo comportamento: opcional, sugerido na próxima vez e mostrado no Status. Exige a migração `0036_equipment_cross.sql` (só amplia a lista aceita), que deve rodar **antes** do deploy.
- Classificação do mês na tela **Ranking do profissional**: com o ranking ligado, a lista com a posição e os pontos de cada aluno que participa (apelido ou primeiro nome), empate dividindo a posição, e o aviso de quantos alunos do time não aparecem por não participarem. Antes a tela só tinha o liga/desliga e a contagem. Sem migração: usa os acessos que o profissional já tem aos seus alunos.

## [1.4.0] - 2026-11-12

Deploy em produção com a migração `0035_login_throttle.sql` (tag no commit `c466a44`). O CAPTCHA só passa a valer depois de ligado no painel do Supabase (veja `docs/dev/captcha.md`).

### Alterado
- Senha nova (cadastro, convite do profissional e redefinição) agora exige de 8 a 72 caracteres com letra minúscula, letra maiúscula, número e símbolo, e recusa senhas comuns (como `Senha@123`). Os três formulários mostram a lista de regras e marcam o que já foi cumprido enquanto a pessoa digita. O login não mudou: quem tem senha antiga e fraca continua entrando.
- Mensagens em português para senha recusada pelo servidor, senha igual à atual e excesso de tentativas.

### Adicionado
- CAPTCHA (Cloudflare Turnstile) no login, no cadastro e no "esqueci a senha", desligado até a chave do site ser configurada (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`). Com o CAPTCHA ligado também no Supabase, as tentativas de login feitas direto na API passam a exigir o token, o que completa o limite de tentativas. O login com Google não muda. A CSP libera `challenges.cloudflare.com`.
- Limite de tentativas de login por e-mail e senha, com espera que cresce: 3 tentativas, 1 minuto; mais 3, 5 minutos; depois 15 minutos e 1 hora. Há três contadores (e-mail + IP, IP e e-mail de qualquer IP) e a tela mostra a contagem regressiva. O login passa por uma rota do servidor (`/api/auth/login`); o login com Google não muda. Exige a migração `0035_login_throttle.sql` (tabela e funções novas, só acrescenta), que deve rodar **antes** do deploy.
- Notas de projeto por recurso em `docs/dev/` (carga e equipamento, cronômetro de descanso, Status, gamificação, ranking, cardio, catálogo de exercícios, times e perfis, menu, desempenho e banco de dados), com índice e modelo para novas notas.

## [1.3.2] - 2026-11-04

Deploy em produção, sem migração (tag no commit `306b22c`).

### Corrigido
- Gráfico do histórico de carga: agora mostra a data (dia e mês) de **todos** os dias treinados, embaixo de cada ponto. Antes o gráfico escondia parte das datas (a primeira e, com mais registros, várias outras) e cortava o primeiro ponto na borda.

## [1.3.1] - 2026-11-04

Deploy em produção, sem migração (tag no commit `438495c`).

### Removido
- Alerta de tela piscando no fim do descanso (camada roxa sobre a tela toda), que entrou na 1.2.0. Com o aviso por notificação push funcionando, o cronômetro volta a avisar só por som e vibração com a tela ligada, e por notificação com a tela bloqueada.

## [1.3.0] - 2026-11-04

Deploy em produção com a migração `0034_push_notifications.sql` (tag no commit `712eee1`).

### Adicionado
- Aviso do fim do descanso por notificação push: com a tela do celular bloqueada, o app manda uma notificação "Descanso terminou" quando o cronômetro zera. Liga-se pelo convite no topo do treino do dia ou em "Minha conta", por aparelho. Vale para descansos de até 4 minutos e não aparece com o app aberto (que já avisa por conta própria). Exige a migração `0034_push_notifications.sql` (tabelas novas, só acrescenta) e as chaves de envio na Vercel.

## [1.2.0] - 2026-11-04

Deploy em produção com a migração `0033_exercise_catalog.sql` (tag no commit `8c0fd87`).

### Adicionado
- Alerta de tela piscando no fim do descanso: a tela pisca no ritmo dos bipes (6 vezes, cerca de 3 s), útil em academia barulhenta ou com o celular no silencioso. Com "reduzir movimento" ligado no aparelho, só o cronômetro fica em destaque, sem piscar. Só aparece com a tela ligada.
- Catálogo de exercícios: ao criar ou editar um exercício de musculação, o campo de nome sugere nomes de uma lista de 152 exercícios em português (a partir de 2 letras, sem diferenciar acento), com o grupo muscular ao lado. Dá para digitar qualquer nome fora da lista. Um nome novo pode ser guardado no catálogo pessoal (com o grupo muscular) e aparece nas próximas buscas, com um "x" para remover. Vale para profissionais e Usuários Padrão. Exige a migração `0033_exercise_catalog.sql` (tabela nova, só acrescenta).
- Documento do teste de concorrência (`docs/TESTE_DE_CONCORRENCIA.md`): como o app fala com o banco, a medição feita no banco de testes (até 100 telas simultâneas e registros de carga concorrentes, sem nenhum erro) e o que fazer se o uso crescer.

## [1.1.0] - 2026-11-04

Deploy em produção com a migração `0032_load_equipment.sql` (tag no commit `b9e7a7b`).

### Adicionado
- Registro de carga com equipamento: a pessoa pode marcar se a carga foi feita com halter, máquina ou barra (opcional). O próximo registro do mesmo exercício já vem com a última escolha, e o equipamento aparece no Status. Exige a migração `0032_load_equipment.sql` (só acrescenta uma coluna opcional).

### Alterado
- Tela do profissional: o ranking do time saiu de "Mensagens" e ganhou uma tela própria ("Ranking"), com o mesmo cartão de ligar e desligar.
- Menu do profissional no celular: passa a ficar na barra de baixo, como o do aluno, com ícones para Alunos (com a contagem de solicitações), Modelos, Mensagens, Ranking e Alertas (com a contagem de alertas). Em telas largas os links continuam no topo, agora com o Ranking.
- Tela do profissional: o resumo do status de cada aluno (dias de treino e aderência alimentar) passa a aparecer nos cards de "Meus alunos", e a tela "Status" do menu foi removida (o endereço antigo redireciona para "Meus alunos"). O status detalhado continua na ficha de cada aluno.

### Corrigido
- Scripts de teste das migrações 0029 e 0032 (`supabase/tests`): faltava preencher `created_by`, coluna obrigatória, e eles falhavam antes de testar as restrições.

## [1.0.2] - 2026-11-03

Deploy em produção (tag no commit `147b226`).

### Adicionado
- Banco de testes (staging) separado da produção, com contas de teste e dados fictícios, usado pelo ambiente local e pelos previews da Vercel.

### Alterado
- Dependências: atualização das bibliotecas (React 19.3.1, `@supabase/supabase-js` 2.118, `@supabase/ssr` 0.12.7, entre outras de versão menor), o que também fechou 14 dos 16 alertas de segurança de desenvolvimento.
- Dependabot passa a ignorar as versões maiores de `typescript` (o `typescript-eslint` ainda não suporta o 7), `eslint` (plugins do `eslint-config-next` só declaram suporte até a 9) e `@types/node` (acompanha o Node 22).

## [1.0.1] - 2026-11-03

Primeiro deploy sob a política de versionamento (tag no commit `7365ba2`).

### Adicionado
- Política de versionamento (`docs/VERSIONAMENTO.md`), roteiro de regressão, modelo de Pull Request e validação automática (CI).

### Corrigido
- Lint sem erros: as páginas de confirmação de e-mail, definição de senha e redefinição de senha deixam de ter os três erros que existiam (a confirmação lê o link direto da URL, sem estado, e a navegação final usa `window.location.assign`). O comportamento não muda, e o CI passa a exigir o lint limpo.

## [1.0.0] - 2026-11-03

Primeira versão marcada: o estado que estava em produção quando a política de versionamento foi adotada.

### Adicionado
- Protocolos de treino (séries, repetições, descanso, carga recomendada, cardio, vídeo) e de alimentação (refeições, opções e grupos de escolha), com histórico.
- Registro de carga com exercício conjugado (botão "+"), séries feitas e cronômetro de descanso com som e vibração de cerca de 3 s.
- Status com calendário de dois círculos por dia (treino e alimentação), cores verde, amarelo, vermelho e azul, e dia de descanso marcado pela pessoa.
- Gamificação: mensagens de incentivo, sequências, selos e ranking mensal do time (com aceite do aluno).
- Perfis: Usuário Padrão, Aluno do time, Profissional e Administrador, com times por código e modelos de protocolo.
- App instalável (PWA), tela de abertura própria, menu inferior no celular, tema claro e escuro, logo e ícones novos, cor da marca roxa `#6C0077`.
- Segurança: RLS em todas as tabelas, cabeçalhos de segurança, validação de entrada, exclusão de conta pelo próprio usuário.

[1.3.2]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.3.2
[1.3.1]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.3.1
[1.3.0]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.3.0
[1.2.0]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.2.0
[1.1.0]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.1.0
[1.0.2]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.0.2
[1.0.1]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.0.1
[1.0.0]: https://github.com/xMENEZES/Gideon-s-Fit/releases/tag/v1.0.0
