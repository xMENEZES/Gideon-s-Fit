# Testes de segurança (gb-revisor)

Cada arquivo `NN-*.test.ts` reproduz uma falha encontrada na revisão de 18/12/2026 e **falha enquanto
ela existir** (o número é o do teste no relatório `REVISAO_GB_2026-12-18.md`). O `12` é o teste de base do
isolamento entre contas: as partes de RLS passam hoje; a parte das Server Actions falha (MELHORIA-02).

Rodam SÓ contra o app local (`http://localhost:3010`) e o Supabase de **homologação**:
`_env.mjs` lê o `.env.local` da raiz do repositório (ou `GB_ENV_FILE`) e aborta se a URL não for a de testes.
Não fazem parte do `npm test` nem do CI.

## Como rodar

```powershell
node tests/security/setup-contas.mjs                 # cria TA, TB, SA, SB, UP, ADM (gbrev-*@example.test)
# o setup guarda uma sessão de UP; o teste 02 só vale 15 a 60 min depois do setup (rode-o por último)
npx vitest run -c vitest.security.config.mts tests/security/01-admin-rsc-vazamento.test.ts
# ... um arquivo por vez; 10 e 13 alteram/apagam contas, então rode-os no fim
node tests/security/_limpar-throttle.mjs
node tests/security/setup-contas.mjs limpar          # apaga contas e dados, e o .contas-teste.local.json
node tests/security/_verificar.mjs                   # confere que nada restou
```

- As credenciais ficam em `tests/security/.contas-teste.local.json` (ignorado pelo git) e são apagadas na limpeza.
- `05` e `15` usam o Chrome em modo headless com toda resolução de nome externa bloqueada
  (`--host-resolver-rules`); nenhum host fora do localhost e da homologação é contatado.
- `07` sobe um coletor TCP em `127.0.0.1:47123` para o teste de endereço de push.
- Volume mínimo: `06` faz 11 pedidos de login; `07` faz 8 ciclos de agendar/cancelar e 1 aviso.
