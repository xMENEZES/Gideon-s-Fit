# Roteiro de regressão

Fluxos críticos que não podem quebrar. Em cada branch, rode os que a mudança pode afetar (na dúvida, todos) e marque no Pull Request. Use **contas de teste**, em 360 px, nos temas claro e escuro.

Legenda: **A** = dá para automatizar ou checar no preview local; **C** = só no celular, pelo dono.

## Público (sem login)
- [ ] **A** `/` mostra a página de divulgação: logo do G com "Gideon's Fit" no topo à esquerda, título em duas linhas ("Seu treino e sua dieta" / "em um só app", sem palavra solta, inclusive em 320 px), cartões **Uso Pessoal** e **Uso Profissional** com 3 itens cada, "Criar conta" embaixo (leva ao cadastro) e "Já tem conta? Entrar" (leva ao login). Cabe sem rolagem em 320 × 568 e 360 px, nos dois temas; no computador os cartões ficam lado a lado.
- [ ] **A** `/login`, `/cadastro`, `/esqueci-senha`, `/privacidade`, `/termos`, `/excluir-conta` e `/offline` abrem.
- [ ] **A** Tela de login (360 px e computador, nos dois temas): logo maior com o "G" em cima de "Gideon's Fit" na metade de cima; o bloco começa no meio da tela com "Continuar com Google" e "Entrar com e-mail"; tocar em "Entrar com e-mail" abre o formulário (e-mail, senha, "Esqueci minha senha", verificação anti-robô) e a logo sobe para dar espaço; logo abaixo do bloco ficam "Criar conta" e os links de Política de Privacidade e Termos de Uso. O selo "Último acesso" aparece no botão usado da última vez neste aparelho (Google ao tocar no botão do Google; e-mail depois de entrar por e-mail), continua depois de sair da conta e não aparece em aparelho/navegador novo.
- [ ] **A** Tela de cadastro (mesma moldura do login, marca em cerca de um terço da tela): escolha do perfil (**Uso Profissional**: "Personal trainer ou nutricionista. Monte protocolos de treino e/ou alimentação e acompanhe os alunos do seu time."; **Uso Pessoal**: "Treina por conta própria. Monte seus protocolos de treino e/ou alimentação, gere um treino usando o app ou entre no time de um profissional." e, em itálico, o aviso de que o app não gera dieta; o mesmo na escolha de perfil de quem entrou pelo Google), caixa "Li e aceito os Termos de Uso e a Política de Privacidade" (os dois links abrem em outra aba); "Continuar com Google" só libera depois do aceite; "Criar conta com e-mail" abre nome, e-mail, senha (com a lista de regras), confirmação e verificação anti-robô; enviar em branco mostra as mensagens, inclusive "Aceite os Termos de Uso e a Política de Privacidade para continuar"; tudo cabe em 360 px sem esconder os links.
- [ ] **A** Rota protegida sem login (`/aluno/treino`, `/meu-plano/treino`, `/dashboard`, `/admin`, `/conta`) leva a `/login`.
- [ ] **A** `/abrindo/<destino>` abre a tela de abertura e `/abrindo/xyz` dá 404.

## Entrada e conta
- [ ] **A** Login com e-mail e senha leva à tela inicial certa de cada perfil.
- [ ] **A** Login com senha errada: no 3º erro seguido a tela avisa "Tente de novo em 1:00" com contagem regressiva e o botão desabilitado; durante a espera nem a senha certa entra; passada a espera, 2 tentativas livres e a 6ª pede 5 minutos; trocar o e-mail no campo libera o botão; acertar a senha entra e zera a contagem.
- [ ] **A** Login com Google continua funcionando e a sessão do login por e-mail vale em todas as áreas (profissional, aluno e usuário padrão), inclusive após recarregar.
- [ ] **A** CAPTCHA: no login, no cadastro e no "esqueci a senha" o botão só libera depois do widget gerar o token (invisível na maior parte das vezes); depois de cada envio o botão espera um token novo; sem a chave do site (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) nada aparece e tudo funciona como antes; com a chave de teste que sempre barra, o erro "verificação de segurança" aparece e não conta tentativa; o login com Google segue sem CAPTCHA.
- [ ] **A** Sair encerra a sessão (voltar a uma rota protegida pede login) só deste aparelho: outra sessão da mesma conta (outro navegador) continua entrando.
- [ ] **A** Configurações > Permissões > **Sair de todos os aparelhos** (todos os perfis): pede confirmação, volta ao login com "Você saiu de todos os aparelhos." e a outra sessão, ao navegar, cai no login com "Sua sessão foi encerrada" (sem erro nem tela vazia). Abrir `/login?sessao=encerrada` com a sessão válida não derruba ninguém (segue para a tela inicial).
- [ ] **A** Chave de acesso (navegador com suporte): Configurações > Permissões > **Chaves de acesso** mostra "Nenhuma chave de acesso criada."; logo depois de entrar, "Criar chave de acesso" abre a digital/rosto/PIN do aparelho e a chave aparece na lista com o nome do aparelho (ex.: "Android · Chrome") e a data; com o login feito há mais de 15 minutos, o botão mostra o aviso e "Entrar de novo" volta ao login com "Entre de novo para criar a sua chave de acesso". Na tela de login, "Entrar com chave de acesso" fica liberado desde a abertura (tocado antes da verificação anti-robô terminar, mostra "Verificando..." e segue sozinho para a digital) e entra direto e passa a ter o selo "Último acesso"; cancelar a digital não mostra erro. "Remover" (com confirmação) tira a chave da lista e ela deixa de entrar. Cabe em 360 px.
- [ ] **A** Prazos da sessão: com o cookie `gf_atividade` de mais de 30 dias (editado no navegador), ao navegar volta ao login com "Você ficou um tempo sem usar o app"; conta logada sem o cookie continua entrando e o cookie aparece (httpOnly). Em produção os cookies `sb-*` saem com `Secure`.
- [ ] **A** Configurações (ícone de engrenagem no topo, título "Configurações") abre em **Informações de Perfil**, com as abas **Informações de Perfil** (no celular, "Perfil"), **Opções de Uso** e **Permissões**, todas visíveis em 320 px; `/conta` leva a Informações de Perfil (administrador: só Permissões). Em Permissões, a exclusão de conta pede a confirmação do e-mail (não excluir de verdade fora de conta de teste) e o aviso de descanso aparece para aluno e Uso Pessoal.
- [ ] **A** Informações de Perfil: salvar sem marcar o aceite não é possível (botão desabilitado); salvar com data de nascimento, altura (ex.: 175) e peso (ex.: `72,5`) mostra "Dados salvos" e, ao recarregar, os valores e "Aceite do uso dos dados registrado em..." (sem a caixa). Recusas com a mensagem certa: nascimento que dê menos de 18 anos ("só para maiores de 18 anos"), data inexistente, altura 99 ou 251, peso 29,9 ou 300,1, peso com duas casas. Altura e peso podem ficar em branco. "Apagar meus dados" confirma, apaga e volta a pedir o aceite. Cabe em 360 px nos dois temas.
- [ ] **A** Informações de Perfil e o profissional: o aluno de time vê o aviso "Seu profissional pode ver estes dados"; quem está no Uso Pessoal vê o aviso do time; o profissional não vê aviso. Na ficha do aluno (profissional) a aba **Dados** mostra nascimento (com a idade), altura, peso e a data da atualização, ou "ainda não informou"; ao o aluno sair do time, o profissional deixa de ver. Nenhum campo é editável pelo profissional.

- [ ] **A** Cadastro, convite (`/definir-senha`) e redefinição (`/redefinir-senha`): a lista de regras da senha marca cada item ao digitar, cabe em 360 px nos dois temas, e enviar `abcdefg1` (falta maiúscula e símbolo) ou `Senha@123` (comum) mostra a frase do problema sem chamar o servidor; uma senha forte segue o fluxo.
- [ ] **A** Login com uma senha antiga e fraca (conta de teste criada com ela) continua entrando.

- [ ] **A** Margem lateral no celular (360 px): cartões, abas, listas e a barra do topo encostam a 12 px das bordas, sem rolagem horizontal, nos temas claro e escuro, nas telas do profissional, do aluno, do Uso Pessoal e em Minha conta; em tablet e computador (a partir de 640 px) o espaçamento segue como antes.

- [ ] **A** Escolha de telas no primeiro acesso: conta nova de Uso Pessoal (e-mail e Google, depois de escolher o perfil) cai em "O que você quer usar?" com Treino e Dieta marcados e o aviso "Você pode mudar isso depois em Configurações > Opções de Uso"; desmarcar as duas desabilita o botão; só Dieta abre direto na dieta e o menu não tem Treino. A tela não volta depois de escolher. Conta antiga (já existente antes da 0039) não vê a tela.
- [ ] **A** Escolha de telas do profissional novo: título "Quer usar o app também para você?", texto deixando claro que é só para ele e não muda nada para os alunos; "nenhuma" é aceito e leva ao painel sem "Meu plano".
- [ ] **A** Configurações > Opções de Uso: Uso Pessoal liga e desliga Treino/Dieta (pelo menos uma), "Opções de uso salvas", o menu e o Status seguem a escolha (a parte de uma tela desligada só continua no Status se já houver histórico dela) e, ao religar, o treino/dieta montados continuam lá; acessar `/meu-plano/treino` com o Treino desligado leva à dieta. Aluno de time vê as telas "Ligada/Desligada" sem poder mudar, com o aviso do profissional. Administrador não tem Configurações.

## Uso Pessoal
- [ ] **A** Abas Treino, Alimentar, Status e Time (Treino e Alimentar conforme a escolha de telas); a barra de baixo some ao rolar para baixo e volta ao rolar para cima.
- [ ] **A** Registrar carga: valor simples, conjugado com o botão "+", séries preenchidas e em branco.
- [ ] **A** Editar e apagar registro: o balão "X kg atual" tem o lápis dentro, à direita; tocar no valor abre o histórico (só o gráfico) e tocar no lápis abre "Editar registro de dd/mm" com os valores do registro mais recente (carga com vírgula, conjugado, séries e equipamento); "Salvar alteração" atualiza o balão e o gráfico; "Apagar registro" pede confirmação e apaga (o balão volta ao registro anterior; apagar o único registro do dia desfaz o dia treinado no Status). O profissional e os históricos de protocolos antigos mostram o balão sem lápis. Cabe em 360 px nos dois temas.
- [ ] **A** Exercício da vez: no treino do dia o primeiro exercício sem registro hoje tem borda e selo "Exercício da vez"; ao registrar carga, o destaque passa ao próximo e a tela rola até ele; com todos registrados, nenhum fica destacado; nas telas de montagem não há destaque.
- [ ] **A** Histórico de carga (toque em "X kg atual"): com 2 a 7 registros, cada ponto do gráfico tem a data (dd/mm) embaixo, sem rótulo escondido nem ponto cortado nas bordas; com mais de 7, mostra os 7 mais recentes e a nota; o peso de cada dia aparece sobre o ponto ("42,5", conjugado "10 + 15"), sem cortar o valor do ponto mais alto; confira também em tela estreita (320 px) e no tema escuro.
- [ ] **A** Registrar carga com equipamento: marcar halter, máquina, barra ou cross (tocar de novo desmarca; no celular os 4 botões ficam na mesma linha, sem cortar o texto), salvar sem escolher, e conferir que o próximo registro do mesmo exercício já vem com a última escolha e que o Status mostra o equipamento no fim da linha.
- [ ] **A** Cronômetro: iniciar, pausar, ajustar, reiniciar.
- [ ] **C** Cronômetro: som e vibração no fim da contagem.
- [ ] **C** Aviso por notificação push: ligar pelo convite do treino ou em Minha conta; iniciar o cronômetro (descanso curto), bloquear a tela e receber "Descanso terminou" no fim; pausar ou reiniciar antes do fim cancela o aviso; com o app aberto não aparece notificação; tocar na notificação abre o app; desligar em Minha conta para de avisar.
- [ ] **C** Cronômetro: no fim da contagem tocam o som e a vibração, sem nenhuma camada roxa sobre a tela; pausar, reiniciar ou iniciar de novo funciona.
- [ ] **A** Alimentação: marcar refeição como feita e como "não fiz" com motivo.
- [ ] **A** Status: calendário com os dois círculos por dia, cores corretas, dia de hoje só com contorno.
- [ ] **A** Status com tela desligada: desligar a Dieta (ou o Treino) de quem já tem histórico mantém no Status o calendário, os protocolos e as sequências/selos dessa tela; para quem nunca usou, a parte não aparece. Vale para Uso Pessoal, aluno de time e a visão do profissional.
- [ ] **A** Dia de descanso: marcar e desmarcar; não aparece no dia com treino registrado.
- [ ] **A** Editar plano: criar dia de treino, exercício, refeição, opção e alimento.
- [ ] **A** Time: pedir entrada com código.

## Aluno do time
- [ ] **A** Abas conforme o que o profissional liberou (treino e/ou alimentação), Status, Time.
- [ ] **A** Ranking: a aba só aparece com o ranking ligado; aviso de participação, participar, ver a lista, sair.
- [ ] **A** Sair do time devolve o plano próprio, com as telas que a pessoa tinha escolhido antes de entrar.

## Profissional
- [ ] **A** Alunos: lista, ficha de um aluno, treino e dieta do aluno, Status do aluno (somente leitura do descanso).
- [ ] **A** Alunos: cada card mostra o resumo "Treino" e "Alimentar" do aluno; o menu não tem mais "Status" e `/dashboard/status` redireciona para `/dashboard`.
- [ ] **A** Modelos: criar, aplicar a alunos.
- [ ] **A** Catálogo de exercícios (novo exercício de musculação, no aluno e no modelo): digitar 2 letras sugere nomes (sem diferenciar acento), escolher com toque e com setas e Enter; digitar um nome que não está na lista continua valendo; nome novo oferece "Guardar este nome no meu catálogo" (pede o grupo muscular) e aparece nas próximas buscas como "meu"; o "x" remove o nome guardado; ao editar sem mexer no nome não oferece guardar; exercício de cardio não muda.
- [ ] **A** Mensagens de incentivo: editar (o cartão do ranking não fica mais aqui).
- [ ] **A** Ranking: tela própria com o cartão do ranking (ligar e desligar), e a aba Ranking aparece ou some para os alunos.
- [ ] **A** Ranking do profissional: com o ranking ligado e alunos participando, a "Classificação do mês" lista só os participantes, com posição, nome (apelido ou primeiro nome) e pontos batendo com a tela do aluno, mostra o aviso de quantos não participam, e some com o ranking desligado ou sem participantes; a tela do aluno segue igual.
- [ ] **A** Menu do profissional: no celular fica embaixo (Alunos, Modelos, Mensagens, Ranking, Alertas) com as contagens em Alunos e Alertas, some ao rolar para baixo e volta ao rolar para cima; em tela larga os links ficam no topo.
- [ ] **A** Alertas e solicitações de entrada (aprovar e recusar). "Aprovar" abre a escolha das telas do aluno, já marcada com o que a pessoa usa (ou as duas); não aprova com as duas desmarcadas; o aluno entra só com as telas marcadas.
- [ ] **A** Plano próprio do profissional: em Configurações > Opções de Uso ligar Treino e/ou Dieta faz aparecer "Meu plano" (topo e barra de baixo; em 360 px os 6 nomes aparecem inteiros, sem "..."); em "Meu plano" funcionam Treino, Alimentar, Status, Editar plano e Gerar meu treino, sem "Entrar no Time", e a barra de baixo tem o atalho Alunos; `/meu-plano/time` não abre. O profissional **não** aparece em "Meus alunos", nos Alertas (nem na contagem), no ranking do time nem no admin (contagem e lista de alunos; excluir o profissional não pede para remover alunos). Em Modelos > Aplicar aparece "Meu plano (você)" só no tipo que ele usa. Desligar as duas telas tira "Meu plano" e `/meu-plano` volta ao painel.

## Administrador
- [ ] **A** `/admin` abre e convida profissional.

## App instalado (PWA)
- [ ] **C** Instalar pelo Chrome e abrir pelo ícone novo.
- [ ] **C** Abrir logado depois de um tempo parado: tela escura "Abrindo..." quase na hora.
- [ ] **A** `/sw.js` na versão esperada do cache e página `/offline`.

## Segurança
- [ ] **A** Cabeçalhos de segurança presentes (CSP, `X-Frame-Options`, `nosniff`).
- [ ] **A** Um aluno não enxerga dados de outro (ver `supabase/tests/rls_isolation_probe.sql`, quando a mudança mexer em regras de acesso).
- [ ] **A** Nenhum segredo, e-mail pessoal ou dado real nos arquivos alterados.
- [ ] **A** Sessão encerrada não lê o banco: depois de sair, o token de acesso antigo recebe 401 `session_expired` do PostgREST (ver `supabase/tests/session_guard_probe.sql` e `docs/dev/sessao.md`).

- [ ] **A** Descanso opcional: em Editar exercício, esvaziar o campo "Descanso" e salvar tira o selo "Xs descanso" e o cronômetro do cartão; preencher (ex.: 90) devolve os dois; criar exercício à mão continua vindo com 60 preenchido; treino de aluno do profissional e modelos continuam iguais.
- [ ] **A** Gerar meu treino (Uso Pessoal): aparece em "Editar plano" (botão no topo e, sem treino, a opção "Gerar um treino para mim" em "Como você quer começar?"). Sem altura ou peso em Informações de Perfil, mostra o formulário com os três obrigatórios; com tudo preenchido, as 5 perguntas (só avança com resposta; "Nenhuma" nas dores), a prévia com dias, séries, repetições, cardio quando o objetivo pede e os avisos, **sem nenhum tempo de descanso**; "Gerar outra variação" muda o treino; "Voltar e ajustar" volta às perguntas; "Usar este treino" grava e leva ao Treino de hoje (com confirmação se já havia treino, que vai para o histórico, com as cargas). Cabe em 360 px nos dois temas. Aluno de time e administrador não veem o botão nem entram em `/meu-plano`; o profissional só usa no "Meu plano" dele.
- [ ] **A** O treino gerado funciona como qualquer outro: registrar carga, histórico, Status, editar e apagar exercício, e as observações do protocolo mostram os avisos.
- [ ] **A** Importar planilha de treino (Editar plano do Uso Pessoal, treino do aluno no profissional e "Meu plano" do profissional; aluno de time não vê o botão): "Baixar modelo" baixa o .xlsx (abas Treino e Como preencher, descrição de cada coluna abaixo do título, Tipo com sugestões que aceitam outro texto, Repetições como texto); enviar o modelo vazio avisa que não há exercícios; enviar um preenchido mostra a revisão com dias e exercícios, a linha da planilha, os avisos (dia faltando, tipo desconhecido, repetições que viraram data), os campos com problema em vermelho e "Usar ... do catálogo" quando o nome é parecido; corrigir, remover e incluir exercícios e dias funciona e "Salvar treino" só libera sem pendências; salvar troca o treino ativo (o anterior vai para o histórico, com as cargas) e o treino aparece igual ao revisado. Recusa arquivo com extensão trocada, acima de 900 KB e fora de .xlsx/.xls/.csv; CSV com ";" do Excel em português funciona. Cabe em 360 px nos dois temas.
- [ ] **A** Treino vazio: sem protocolo (ou com protocolo sem dias), "Editar plano" mostra "Como você quer começar?" com Gerar, Importar planilha e Montar do zero (cada botão abre o fluxo certo); no aluno do profissional, "Como montar o treino deste aluno?" com Importar e Montar do zero (com modelos, o texto cita os modelos). Cabe em 360 px.
- [ ] **A** Excluir a conta (Configurações > Permissões, `/conta/informacoes`): uma conta de teste **com treino, dieta e registros de carga e refeição** é excluída com o e-mail digitado (entrando há pouco), volta à tela inicial e não entra mais; testar também um aluno de time (o profissional continua) e um profissional com time (os alunos viram Uso Pessoal).

## Banco (quando houver migração)
- [ ] Migração e rollback revisados; script de teste rodou com todos os itens "ok" no banco de testes.
- [ ] A migração só acrescenta e é compatível com o código atual da `main`.
