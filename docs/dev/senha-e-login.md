# Senha e proteção do login

## O que é

Regras para criar uma senha nova (cadastro, convite e redefinição) e como o app lida com tentativas de login. O app chama o Supabase Auth direto do navegador, então **quem manda é o Supabase**; a validação do app só orienta a pessoa e economiza uma ida ao servidor.

## Regras

- **Senha nova:** de 8 a 72 caracteres, com letra minúscula, letra maiúscula, número e símbolo, e fora da lista de senhas comuns (`Senha@123`, `Password1!`, nome do app, times de futebol etc.). A regra está em `src/lib/password-rules.ts` (funções puras, com testes) e entra nos formulários por `passwordSchema` (`src/lib/validations/auth.schema.ts`). Os conjuntos de caracteres espelham os do servidor: só letras ASCII contam como maiúscula e minúscula, e acento ou espaço não é símbolo.
- **Login não usa essas regras.** Quem já tem senha antiga e fraca precisa continuar entrando; só a senha nova é validada.
- **Telas de login e cadastro** (`src/app/(entrada)/login` e `/cadastro`, grupo de rotas próprio, moldura `EntradaShell` com a marca em cima: metade da tela no login, um terço no cadastro). No cadastro, o aceite passou a ser dos Termos de Uso e da Política de Privacidade, e "Criar conta com e-mail" abre o formulário. "Continuar com Google" é a forma principal; e-mail e senha ficam atrás de "Entrar com e-mail" (o formulário, a verificação anti-robô e a espera após erros só aparecem ao abrir). Logo abaixo do bloco ficam os links de Política de Privacidade e Termos de Uso (`/termos`). O selo "Último acesso" usa `src/lib/last-login.ts`: guarda no aparelho (localStorage `gf_ultimo_acesso`) a última forma usada, gravada ao tocar no Google ou depois de entrar por e-mail; a tela lê o valor depois de montar (`useSyncExternalStore`), então o servidor sempre entrega a tela sem selo. Login pela Apple foi avaliado e descartado por ora (exige a conta paga de desenvolvedor da Apple e a troca do segredo a cada 6 meses).
- **Lista de regras ao vivo** (`PasswordRequirements`) nos três formulários; mensagem final em uma frase ("A senha ainda precisa ter: ...").
- **Erros do servidor** (`src/lib/auth-errors.ts`): `weak_password`, `same_password` e limite de tentativas (429) viram frases em português.
- **72 caracteres:** o servidor guarda a senha com bcrypt, que só lê os 72 primeiros bytes.

## O que o servidor faz (conferido no banco de testes)

- Tamanho mínimo e classes de caracteres dependem da configuração do projeto no painel do Supabase (Authentication → Sign In / Providers → Email). **Conferir em cada projeto (testes e produção) depois de qualquer mudança**: no banco de testes, em 12/11/2026, o servidor aceitava senha só com minúsculas e senha comum, recusando apenas senha com menos de 6 ou mais de 72 caracteres. Sem a configuração no painel, a regra do app é contornável chamando a API direto.
- **Não há bloqueio da conta por tentativas erradas:** 8 senhas erradas seguidas e a certa entrou normalmente. A proteção é o limite por IP do Supabase (padrão de 30 pedidos de cadastro/entrada por 5 minutos e 150 de login por senha, segundo a documentação).
- Proteção contra senha vazada exige o plano Pro do Supabase.

## Por que assim

- A regra do app não fecha a porta sozinha (o navegador pode ser contornado), mas dá resposta imediata e é a mesma que o servidor deve aplicar.
- **Fora desta mudança:** CAPTCHA (Cloudflare Turnstile) em login, cadastro e "esqueci a senha" e autenticação em dois fatores, tratados em mudanças próprias. Saída, tempo máximo e inatividade da sessão: [sessao](sessao.md). Chave de acesso: [chave-de-acesso](chave-de-acesso.md).

## Telas de senha e ações sensíveis (desde 18/12/2026)

- `/redefinir-senha` e `/definir-senha` só abrem para quem chegou há no máximo 15 minutos por um link do e-mail (recuperação ou convite). O Supabase grava esse acesso no claim `amr` como `otp` (conferido na homologação). Qualquer outra sessão vai para Configurações. A regra fica em `cameFromRecentEmailLink` (`src/lib/session-policy.ts`) e é conferida no servidor (`src/lib/auth/require-email-link.ts`, no layout de cada tela).
- Depois de gravar a senha nova, a tela chama `afterPasswordChanged`: remove todas as chaves de acesso e encerra as sessões dos outros aparelhos (esta continua).
- Excluir a conta exige ter entrado nos últimos 15 minutos, conferido no servidor pelo token verificado (`deleteMyAccount`). Fora do prazo, a tela oferece "Entrar de novo" (`/login?sessao=excluir`).
- **Limite:** a troca de senha vai do navegador direto ao Supabase. Quem tiver o token pode chamar a API sem passar pelas telas; aí só vale o "Secure password change" do painel, que exige reautenticação apenas para sessões com mais de 24 horas. O que o app garante é cortar a persistência: a redefinição de senha e "Sair de todos os aparelhos" removem as chaves e encerram as sessões.

## Links de e-mail e retorno do login (desde 18/12/2026, ALTO-02)

- Todo link de e-mail (confirmação de cadastro, recuperação de senha e **convite de profissional**) passa por `/auth/confirm?token_hash=...&type=...`: o token só é validado quando a pessoa clica no botão.
- Template **Invite user** no painel do Supabase (Authentication > Emails), nos dois projetos (testes e produção): o link deve ser `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=invite`. O `inviteTrainer` manda `redirectTo = <site>/auth/confirm`. Sem essa troca, o convite cai no `/auth/callback` e não funciona.
- `/auth/callback` aceita só `?code=` (login com Google, PKCE). Tokens no fragmento (`#access_token=`) são ignorados: com eles, qualquer pessoa montaria um link que faz a vítima usar a conta do atacante. `?error_description=` não é mostrado (mensagem fixa) e `?next=` passa por `safeNextPath` (`src/lib/safe-next.ts`), que interpreta o endereço como o navegador e só aceita o próprio site.

## Onde está

`src/lib/password-rules.ts`, `src/lib/auth-errors.ts`, `src/components/shared/password-requirements.tsx`, `src/lib/validations/auth.schema.ts` e as telas em `src/app/(auth)/` (cadastro, definir-senha, redefinir-senha).
