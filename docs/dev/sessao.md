# Sessão: saída, tempo máximo e inatividade

## O que é

Como a sessão de login começa, se renova e termina, e o que o app e o banco fazem para que uma sessão encerrada deixe de valer na hora. A sessão é do Supabase Auth: um **token de acesso** (validade de 1 h, conferido pela assinatura) e um **token de renovação** de uso único, ambos em cookies.

## Regras

- **Sair** (barra do topo) encerra só a sessão **deste aparelho**, no servidor também. Os outros aparelhos continuam conectados.
- **Sair de todos os aparelhos** (Configurações > Conta e segurança, todos os perfis) encerra todas as sessões da conta, inclusive a atual, e mostra "Você saiu de todos os aparelhos." no login. Se o Supabase não responder, sai só deste aparelho e não mostra a frase.
- **Token de sessão encerrada não lê nem grava no banco** (migração 0041): antes de cada pedido o PostgREST roda `public.check_session()` (`db_pre_request`), que confere em `auth.sessions` se a sessão do token (`session_id`) ainda existe, não passou do `not_after` e tem no máximo **90 dias**. Se não, responde 401 com o código `session_expired`. Visitante e servidor (`service_role`) não passam pela conferência.
- **Página aberta com a sessão encerrada em outro lugar** (Sair de todos, troca de senha): o token ainda passa na conferência local do middleware, mas `getProfile()` recebe `session_expired` do banco e manda para `/login?sessao=encerrada`. O middleware **confirma com o Supabase** (`getUser`) antes de limpar a sessão, para que um link com esse parâmetro não derrube uma sessão válida.
- **Tempo máximo de sessão: 90 dias** desde o login, contado pelo claim `amr` do token (não muda na renovação). Imposto no middleware (volta ao login com "sua sessão expirou") e no banco.
- **Inatividade: 30 dias** sem abrir o app. O middleware guarda o último uso no cookie `gf_atividade` (`<id>|<ms>`, httpOnly, regravado no máximo a cada 12 h). Passado o prazo, volta ao login com "você ficou um tempo sem usar o Gideon's". Sem o cookie (primeiro acesso depois da mudança) conta como uso agora; atividade de antes do login atual não conta. **Desde a migração 0043 (BAIXO-01), o servidor também guarda o último uso** (`session_activity`, gravada pelo middleware no mesmo ritmo de 12 h por `touch_session_activity`), e o `check_session` recusa a sessão parada há mais de 30 dias. Apagar ou trocar o cookie deixa de adiantar. Sessão sem registro (anterior à 0043) ganha um no próximo uso; falha ao gravar não derruba ninguém.
- **Ao encerrar por prazo**, o middleware chama `signOut` local e apaga os cookies `sb-*`, a dica da home e o de atividade mesmo que o Supabase não responda (evita redirecionamento em círculo).
- **Troca de senha** (redefinição e convite) encerra as outras sessões no próprio Supabase; com a 0041 o token delas para de valer no banco na hora.
- **Cookies da sessão:** padrão da biblioteca (path `/`, `SameSite=Lax`, 400 dias, só deste domínio) e `Secure` em produção (`src/lib/supabase/cookie-options.ts`). Não são httpOnly: o login acontece no navegador, que precisa ler a sessão. Por isso a defesa contra script injetado é a CSP.

## Configurações no painel do Supabase (cada projeto: testes e produção)

- Authentication → Sessions: **detectar e revogar token de renovação reutilizado** ligado (reuso fora da janela de 10 s derruba a sessão inteira). Em 17/12/2026 o banco de testes recusava o reuso, mas não derrubava a sessão.
- Authentication → Providers → Email: **Secure email change** (confirmação nos dois endereços) e **Secure password change** (exige login recente) ligados.
- Tempo máximo, inatividade e sessão única pelo próprio Supabase só existem no plano pago; por isso o app impõe os prazos acima.

## Por que assim

- Sem a 0041, o token de acesso de quem saiu valia no banco até expirar (até 1 h). Encurtar a validade do token só diminuiria a janela; a conferência por pedido fecha. Custo: uma busca por chave primária em `auth.sessions` por pedido.
- "Sair" só deste aparelho: antes saía de todos (padrão da biblioteca), e sair do computador derrubava o celular. Quem quer sair de todos tem o botão próprio.
- Sessão amarrada ao IP ou ao aparelho ficou de fora: IP muda o tempo todo no celular (Wi-Fi e 4G), e quem rouba o token fala direto com o Supabase, sem passar pelo app.
- Login por chave de acesso (biometria, passkey): ver [chave-de-acesso](chave-de-acesso.md). "Sair de todos os aparelhos" não apaga as chaves; a remoção é no cartão Chaves de acesso.

## Limites e riscos

- Um token de renovação roubado ainda pode ser renovado direto no Supabase, mas, desde a 0043, a sessão parada há mais de 30 dias é recusada pelo banco em qualquer pedido (o tempo máximo de 90 dias o banco já impunha). O registro de uso só é gravado quando a pessoa navega pelo app (middleware); quem só chama a API direto não renova o próprio prazo.
- A 0041 vale para o PostgREST (consultas e RPCs). Realtime e Storage não passam por ela (o app não usa sessão de usuário nesses serviços hoje).
- Se `check_session()` falhar por um erro dela, **todo pedido de quem está logado falha**: a reversão (`0041_rollback.sql`) desliga na hora.
- O prazo de 90 dias está em dois lugares (`SESSION_MAX_AGE_DAYS` e a 0041): mudou um, mude o outro.

## Onde está

`supabase/migrations/0041_session_guard.sql` (+ rollback e `supabase/tests/session_guard_probe.sql`), `src/lib/session-policy.ts` (+ testes), `src/lib/supabase/proxy.ts`, `src/lib/supabase/cookie-options.ts`, `src/lib/auth/session.ts`, `src/lib/actions/auth.ts`, `src/components/shared/sign-out-everywhere-card.tsx` e a tela de login.
