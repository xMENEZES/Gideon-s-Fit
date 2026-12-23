# Notas de projeto por recurso

Cada nota registra **o que o recurso faz, as decisões tomadas e por quê**, para quem for mexer nele depois (inclusive o futuro eu). O que o código já diz com clareza não se repete aqui; entram o contexto, as regras de negócio e os motivos.

As notas descrevem o comportamento da **versão 1.1.0** em diante. A lista do que mudou em cada versão está no [`CHANGELOG.md`](../../CHANGELOG.md), e o fluxo de trabalho em [`../VERSIONAMENTO.md`](../VERSIONAMENTO.md).

## Índice

| Nota | Assunto |
|---|---|
| [carga-e-equipamento](carga-e-equipamento.md) | Registro de carga: histórico, data, conjugado, séries feitas e equipamento |
| [cronometro-de-descanso](cronometro-de-descanso.md) | Contagem do descanso e alarme sonoro |
| [notificacao-push](notificacao-push.md) | Aviso do fim do descanso com a tela bloqueada |
| [status-e-calendario](status-e-calendario.md) | Calendário do Status, cores, dia de descanso e resumo nos cards |
| [gamificacao](gamificacao.md) | Resultado diário, sequências, selos e mensagens de incentivo |
| [ranking](ranking.md) | Ranking mensal do time |
| [cardio](cardio.md) | Exercícios de cardio |
| [catalogo-de-exercicios](catalogo-de-exercicios.md) | Sugestões de nome ao montar o treino |
| [senha-e-login](senha-e-login.md) | Regras da senha nova, erros do servidor e proteção do login |
| [limite-de-tentativas-de-login](limite-de-tentativas-de-login.md) | Espera progressiva após tentativas erradas de login |
| [chave-de-acesso](chave-de-acesso.md) | Entrar com a digital, o rosto ou o PIN do aparelho (passkey): criar, entrar e remover |
| [retorno-de-toque](retorno-de-toque.md) | Efeito visual ao tocar nos botões e vibração curta no Android (com o interruptor "Vibrar ao tocar") |
| [seguranca-csp](seguranca-csp.md) | CSP com `'unsafe-inline'` como risco aceito, medições de nonce/SRI e a barreira de lint contra HTML cru |
| [sessao](sessao.md) | Sair, sair de todos os aparelhos, sessão encerrada no banco, tempo máximo e inatividade |
| [captcha](captcha.md) | Verificação anti-robô (Cloudflare Turnstile) no login, cadastro e "esqueci a senha" |
| [importacao](importacao.md) | Importar o treino de uma planilha (modelo .xlsx com a descrição de cada coluna, revisão antes de salvar, sem IA) |
| [gerador-de-treino](gerador-de-treino.md) | Gerador de treino do plano próprio (Uso pessoal e profissional): classificação, regras, motor e tela |
| [dados-corporais](dados-corporais.md) | Configurações > Informações do perfil: data de nascimento, altura e peso (consentimento, 18+ e acesso do profissional) |
| [dominio](dominio.md) | Domínio próprio `gideonsfit.com.br`: DNS no Registro.br, redirecionamentos e painéis que dependem do endereço |
| [app-android](app-android.md) | App Android (TWA): `assetlinks.json`, impressões digitais da assinatura e como refazer o APK |
| [times-e-perfis](times-e-perfis.md) | Perfis, times, código e solicitações |
| [escolha-de-telas](escolha-de-telas.md) | Treino e/ou Dieta no primeiro acesso e em Configurações, plano próprio do profissional e telas definidas na aprovação |
| [menu-e-navegacao](menu-e-navegacao.md) | Menu inferior no celular e rotas de entrada |
| [desempenho-e-abertura](desempenho-e-abertura.md) | Abertura rápida e consultas ao banco |
| [banco-e-migracoes](banco-e-migracoes.md) | Convenções de migração, regras de acesso e testes do banco |

Há também o [teste de concorrência](../TESTE_DE_CONCORRENCIA.md) e o [roteiro de regressão](../TESTES_DE_REGRESSAO.md).

## Como escrever uma nota

Uma nota curta, em português, com estas partes (use só as que fizerem sentido):

- **O que é:** uma ou duas frases.
- **Regras:** o comportamento que não é óbvio no código.
- **Por que assim:** a decisão e a alternativa que ficou de fora.
- **Limites e riscos:** o que o recurso não faz, o que pode dar errado.
- **Onde está:** arquivos principais e migrações.

Regras para as notas: **sem dados pessoais, senhas, chaves ou identificadores de projetos** (o repositório é público), e atualizar a nota na mesma mudança que altera o comportamento.
