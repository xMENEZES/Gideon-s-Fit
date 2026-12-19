# Banco e migrações

O banco é o Postgres do Supabase, acessado **só por HTTP** (PostgREST e Auth) pelo `supabase-js`. Não há driver de Postgres nem `DATABASE_URL`, e por isso não há pooler a configurar. As migrações ficam em `supabase/migrations/` e os testes de banco em `supabase/tests/`.

## Convenções

- **Só acrescenta.** Migração nova adiciona coluna opcional, tabela ou função; não remove nem renomeia o que o código atual usa. Assim, a migração roda em produção **antes** do deploy sem quebrar a versão que está no ar.
- **Numeração sequencial** (`NNNN_assunto.sql`) e, para cada migração, um **`NNNN_rollback.sql`** que a desfaz e um **script de teste** em `supabase/tests/` (`*_probe.sql`).
- **Quem roda:** a migração é rodada à mão no SQL Editor do Supabase, primeiro no banco de testes e depois no de produção. Migrações com `alter type ... add value` precisam rodar sozinhas.
- **Tipos do banco** (`src/lib/types/database.types.ts`) são mantidos à mão: ao criar coluna ou tabela, atualize o arquivo na mesma mudança.

## Regras de acesso (RLS)

- **RLS ligado em todas as tabelas**, com `revoke` para `anon` e concessões mínimas para `authenticated` (às vezes por coluna: por exemplo só `body` e `active` podem ser alterados em `incentive_messages`).
- Funções auxiliares de política são `security definer` com `set search_path = public` e `execute` concedido só a quem precisa. Elas evitam reavaliar RLS de outras tabelas linha a linha.
- Dados que o **servidor calcula** não aceitam escrita do cliente: resultado diário, selos e ranking passam por gatilhos e funções, e os selos são gravados com a chave de serviço.
- **Linhas do sistema** têm `owner_id` nulo e só a migração as grava (mensagens de incentivo, catálogo de exercícios).

## Cotas

Gatilhos `quota_*` levantam `quota_exceeded:<chave>` quando a conta passa do limite (alunos, modelos, dias, exercícios, refeições, itens, mensagens, nomes do catálogo). `src/lib/quota.ts` traduz a chave em mensagem; **os números do gatilho e da mensagem devem ser iguais**.

## Testes do banco (probes)

- Rodam no SQL Editor como `postgres`, depois da migração, e **desfazem tudo**: terminam com um erro de propósito (`TESTE CONCLUIDO (tudo revertido): ...`) que reverte as linhas criadas. A mensagem lista cada item como `ok` ou `FALHOU`.
- Para agir como um usuário, o teste ajusta `request.jwt.claims` com o `sub` da pessoa e usa `set local role authenticated`; no fim, `reset role`.
- **Lembrete:** colunas obrigatórias (como `created_by` em `exercise_load_logs`) precisam ser preenchidas nos inserts de teste, senão o teste falha antes de checar o que importa.
- O comando de isolamento entre contas (`rls_isolation_probe.sql`) tem a referência em `rls_baseline_2026-10-07.md`.

## Regras de negócio no banco (0042)

O banco é a fonte da verdade; o app repete as regras só para dar a mensagem certa (BAIXO-06 e BAIXO-08 da revisão de 18/12/2026):

- **Registro de refeição** (`meal_logs`): hoje e até 3 dias antes, no horário de Brasília (`today_br()`), só em protocolo ativo e a partir do início dele (`meal_log_allowed`). Desmarcar vale na mesma janela, mesmo com o protocolo já desativado.
- **Início do protocolo** gravado com a sessão de alguém (inclusive pelos RPCs `start_new_protocol`, `apply_protocol` e `create_generated_workout`): só hoje ± 1 dia (gatilho `guard_protocol_start_date`, erro `invalid_start_date`). A chave de serviço e o SQL Editor não passam pela trava.
- **Aceite dos Termos**: `profiles.terms_accepted_at` e `terms_version` são gravados pelo `handle_new_user` com a hora do servidor quando o cadastro marca a caixa. A versão é a data da página `/termos`: **mudou os Termos, mude a data na função** (nova migração). Contas antigas e com Google ficam com `null`.
- Teste: `supabase/tests/server_side_rules_probe.sql`.

## Operações em transação (0043)

Fluxos de várias etapas são funções do banco chamadas só pelo servidor (chave de serviço), para que tudo aconteça ou nada aconteça (BAIXO-05): `approve_join_request` (vínculo, papel de aluno, pedido aprovado e outros pedidos recusados), `leave_team` e `remove_student` (vínculo apagado e papel de volta a Usuário Padrão) e `detach_team` (antes de excluir a conta do profissional; a exclusão em si é pela API de Auth, depois). Teste: `supabase/tests/transactions_activity_probe.sql`.

## Administrador (como promover)

Promover uma conta a administrador **não** entra em migração (BAIXO-09 da revisão de 18/12/2026): a `0007_admin_setup.sql` fixou um e-mail no código, o que deixa dado pessoal no repositório e promove quem tiver aquele e-mail em qualquer banco onde a migração rodar. Ela já foi aplicada e fica como está (o histórico do Git não muda); daqui em diante, a promoção é manual, no SQL Editor do projeto certo, pelo `id` da conta:

```sql
-- 1) Confira a conta (Authentication > Users, ou):
select id, email, role from public.profiles where email = '<e-mail da conta>';
-- 2) Promova pelo id conferido:
update public.profiles set role = 'admin' where id = '<id>';
```

Rebaixar: o mesmo `update` com `role = 'trainer'` (ou o papel anterior). Ao criar um banco novo a partir das migrações, a `0007` não promove ninguém se o e-mail não existir; promova à mão como acima.

## Ambientes

Há um **banco de testes (staging)** separado do de produção, com contas e dados fictícios. O ambiente local e os previews da Vercel usam o de testes; só o deploy de produção usa o de produção. Detalhes e a ordem de deploy em [VERSIONAMENTO](../VERSIONAMENTO.md).
