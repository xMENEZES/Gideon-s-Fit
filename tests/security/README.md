# Testes de segurança (gb-revisor)

Cada arquivo `NN-*.test.ts` reproduz um achado da revisão de segurança de 18/12/2026 (o número é o do
teste no relatório da revisão) e **falha se a falha voltar**. Todos os achados foram corrigidos
(v1.14.2 a v1.14.7); os casos que continuam abertos de propósito estão marcados com `it.fails`
(passam enquanto o comportamento conhecido existir e avisam se ele mudar):

| Teste | Achado | Situação |
|---|---|---|
| 01 | CRÍTICO-01 — `/admin` vazava dados no payload RSC | corrigido (#69) |
| 02 | ALTO-01 — sessão roubada vira acesso permanente | T4 corrigido (#70); **T2/T3 `it.fails`: limite do Supabase** (criar chave e trocar senha pela API direta) |
| 05 | ALTO-02 — `/auth/callback` com sessão de terceiros e `next` contornável | corrigido (#71) |
| 06 | MÉDIO-01 — login de outra pessoa travado por tentativas | corrigido (#73) |
| 07 | MÉDIO-02 / BAIXO-03 — cota do aviso de descanso / push para qualquer endereço | corrigidos (#74, #79) |
| 08 | BAIXO-06 — regras de refeição só no app | corrigido (#79) |
| 10 | BAIXO-04 — admin removia qualquer conta | corrigido (#78) |
| 11 | BAIXO-02 — ação aceita depois de "Sair" | corrigido (#78) |
| 12 | Isolamento entre contas (RLS) | protegido; **MELHORIA-02 `it.fails`** (ação responde "sucesso" sem efeito) |
| 13 | ALTO-01 — excluir conta sem login recente | corrigido (#70) |
| 14 | BAIXO-01 — inatividade só no cookie | corrigido (#80) |
| 15 | BAIXO-07 — texto da URL na tela de callback | corrigido (#71) |

Rodam SÓ contra o app local (`http://localhost:3010`, ou `GB_APP_URL`) e o Supabase de **homologação**:
`_env.mjs` lê o `.env.local` da raiz do repositório (ou `GB_ENV_FILE`) e aborta se a URL não for a de
testes. Não fazem parte do `npm test` nem do CI.

## Como rodar

```powershell
npm run dev -- -p 3010                                # em outro terminal
node tests/security/setup-contas.mjs                 # cria TA, TB, SA, SB, UP, ADM (gbrev-*@example.test)
npx vitest run -c vitest.security.config.mts tests/security/01-admin-rsc-vazamento.test.ts
# ... um arquivo por vez; 10 altera contas, então rode-o depois dos outros
# 02 e 13 precisam de sessões com MAIS de 15 min (criadas pelo setup): rode-os 15 a 60 min depois
node tests/security/_limpar-throttle.mjs
node tests/security/setup-contas.mjs limpar          # apaga contas e dados, e o .contas-teste.local.json
node tests/security/_verificar.mjs                   # confere que nada restou
```

- As credenciais ficam em `tests/security/.contas-teste.local.json` (ignorado pelo git) e são apagadas na limpeza.
- `05` e `15` usam o Chrome em modo headless (`GB_CHROME` para outro caminho) com toda resolução de nome
  externa bloqueada (`--host-resolver-rules`); nenhum host fora do localhost e da homologação é contatado.
- `06`: na homologação o CAPTCHA usa a chave de teste da Cloudflare (aprova qualquer token), então o
  teste usa recusas que não são de senha (conta temporária não confirmada) para provar que só erro de
  senha conta contra o e-mail.
- `07` sobe um coletor TCP em `127.0.0.1:47123` para o teste de endereço de push.
- `14` envelhece o registro de uso da sessão no servidor (`session_activity`) para simular 31 dias parado.
- Volume mínimo: `06` faz 11 pedidos de login; `07` faz 61 ciclos de agendar/cancelar (o 61º deve ser recusado) e 1 aviso.
