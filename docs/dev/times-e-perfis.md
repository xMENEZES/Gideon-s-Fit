# Times e perfis

## Perfis

| Perfil | O que faz |
|---|---|
| **Profissional** | Monta treino e protocolo alimentar dos alunos, usa modelos, edita as mensagens de incentivo, liga o ranking e aprova entradas no time (escolhendo as telas do aluno). Pode também ter o próprio treino/dieta em "Meu plano" ([escolha-de-telas](escolha-de-telas.md)). Cadastro livre, sem aprovação. |
| **Uso pessoal** (`standard`) | Plano próprio em `/meu-plano`: monta e treina o próprio protocolo, com as telas que escolheu (Treino e/ou Dieta). Pode pedir para entrar num time. |
| **Aluno do time** | Segue o protocolo montado pelo profissional, em `/aluno`. Registra carga e refeições. |
| **Administrador** | Área `/admin`: convida profissionais. |

O cadastro é aberto (Google ou e-mail e senha). O **convite por e-mail de aluno foi removido**: a pessoa se cadastra e entra no time por código.

## Plano próprio

Quem usa o plano próprio tem uma linha "solo" em `students` com `trainer_id = profile_id`. Assim, o plano próprio e o de aluno compartilham as mesmas tabelas e telas. O Uso pessoal sempre tem essa linha; o profissional só quando liga Treino ou Dieta para si mesmo. Essa linha nunca conta como aluno (listas, alertas, ranking, cota e admin a ignoram).

## Entrar e sair do time

- O profissional gera um **código de time de 8 caracteres** (`team_codes`). O Uso pessoal envia uma solicitação em "Entrar no time" (`team_join_requests`) e **só entra quando o profissional aprova**. Ao entrar, o plano próprio fica oculto.
- Um limite atômico de tentativas de código (função `register_join_attempt`) evita adivinhar códigos.
- O aluno pode **sair do time sozinho**: o que o profissional montou para ele é apagado e a pessoa volta a Uso pessoal.
- Excluir a conta é decisão da própria pessoa (Configurações > Conta e segurança, `/conta/informacoes`, com o e-mail digitado para confirmar). Profissional excluído: os alunos viram Uso pessoal. O administrador não se exclui. A exclusão apaga em cascata tudo o que é da pessoa; as ligações `created_by` (protocolos, cargas e refeições) são conferidas só no fim da transação (`0045`), senão o banco recusava a exclusão no meio da cascata. Se sobrar algo criado por ela no plano de outra pessoa, a exclusão é recusada.

## Regras de segurança

- Isolamento entre contas por **RLS em todas as tabelas**; o profissional só enxerga os alunos do próprio time.
- O cliente altera em `profiles` apenas o `full_name`. `students` não tem insert nem update de cliente: só o servidor, com a chave de serviço, cria e muda vínculos.
- E-mails de confirmação de cadastro e de redefinição de senha usam um link próprio (`/auth/confirm?token_hash=...`), para scanners de e-mail não consumirem o token e a pessoa ver "link inválido".
- Cotas por conta (gatilhos `quota_exceeded:<chave>`): por exemplo 200 alunos por profissional e 100 modelos. Mensagens em `src/lib/quota.ts`.

## Onde está

Rotas em `src/app/(trainer)`, `(student)`, `(standard)`, `(admin)` e `(account)`; `src/lib/auth/`; `src/lib/team/`. Migrações `0001` a `0016`, `0020`, `0022` e `0023`.
