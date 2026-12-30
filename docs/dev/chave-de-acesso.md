# Chave de acesso (passkey)

## O que é

Entrar com o desbloqueio do aparelho, sem digitar senha. O app não escolhe o método: o aparelho confere a pessoa com o que estiver configurado e for aceito para chave de acesso (no Android, digital ou PIN/padrão/senha da tela, e o rosto só onde o sistema o considera seguro; no iPhone, Face ID, Touch ID ou código; no Windows, o Windows Hello). Por isso os textos do app falam em "o mesmo desbloqueio do seu aparelho", sem prometer um método. O aparelho guarda a chave privada; o Supabase guarda só a parte pública. Não há senha para vazar nem para digitar em página falsa. É opcional: e-mail e Google continuam valendo.

## Regras

- **Criar** (Configurações > Conta e segurança > **Chaves de acesso**, todos os perfis): `supabase.auth.registerPasskey()`. Só para quem já tem conta (o Supabase não cria conta por chave de acesso). Quando o Supabase devolve o nome genérico "Passkey" (gerenciador de senhas não reconhecido), o app troca pelo do aparelho (`deviceLabel`, ex.: "Android · Chrome").
- **Login recente para criar: 15 minutos** (`PASSKEY_RECENT_LOGIN_MINUTES`, conferido pelo claim `amr` do token, o login mais recente da sessão). Sem isso, quem pegasse uma sessão esquecida aberta cadastraria a própria chave e continuaria entrando depois da troca de senha. Fora do prazo, o cartão mostra o aviso e "Entrar de novo" sai deste aparelho e volta ao login com o motivo (`/login?sessao=chave`).
- **Entrar** (tela de login, abaixo de "Entrar com e-mail"): `supabase.auth.signInWithPasskey()`. **O Supabase exige o CAPTCHA aqui também** (conferido no banco de testes): o botão tem o próprio widget do Turnstile. O botão fica **liberado desde o início**; tocado antes do token chegar, mostra "Verificando..." e segue sozinho para a digital quando o token chega (pelo callback do widget), com limite de 15 s (depois, o aviso da verificação de segurança). A tela de login começa a baixar o script do Turnstile junto com a página (`preloadTurnstile()`: preconnect + preload). O selo "Último acesso" ganha o valor `passkey`.
- **Remover:** `supabase.auth.passkey.delete()`, com confirmação. A chave continua no gerenciador de senhas do aparelho, mas deixa de entrar (o aviso sugere apagá-la lá também).
- **Só aparece onde funciona:** o botão de login some e o cartão avisa quando o navegador não tem `PublicKeyCredential`.
- **Erros** em português (`passkeyErrorMessage`); cancelar a digital não mostra erro.
- Sessão aberta por chave de acesso é uma sessão comum: valem os 90 dias, a inatividade e o "Sair de todos os aparelhos" ([sessao](sessao.md)). Excluir a conta apaga as chaves.

## Configuração no painel do Supabase (Authentication > Passkeys)

| Campo | Banco de testes | Produção |
|---|---|---|
| Enable Passkey authentication | ligado | ligado |
| Relying Party Display Name | Gideon's Fit | Gideon's Fit |
| Relying Party ID | `localhost` | `gideonsfit.com.br` |
| Relying Party Origins | `http://localhost:3010` | `https://gideonsfit.com.br` |

## Limites e riscos

- **A chave fica presa ao endereço** (`gideonsfit.com.br`). Trocar de domínio, ou o Relying Party ID, invalida todas as chaves criadas: cada pessoa precisa criar outra. Foi o que aconteceu na mudança de `gideons-fit.vercel.app` para o domínio próprio ([dominio](dominio.md)). Com o domínio próprio, o ID cobre também subdomínios (como `www`), o que não era possível com `vercel.app`, que é sufixo público.
- **O recurso é experimental no Supabase** (a API pode mudar): conferir este fluxo a cada atualização de `@supabase/supabase-js`.
- **A regra dos 15 minutos é do app:** quem tiver uma sessão roubada e chamar a API do Supabase direto ainda cria uma chave. Por isso a lista mostra todas as chaves, com o aparelho e o último uso, para remover a que a pessoa não reconhece.
- **Defesa no servidor (desde 18/12/2026, ALTO-01 da revisão de segurança):** "Sair de todos os aparelhos" e a troca ou redefinição de senha pelas telas do app **removem todas as chaves de acesso da conta** (`revokeAllPasskeys`, em `src/lib/auth/passkeys-server.ts`, pela API de administração do Supabase). Assim, quem criou uma chave com uma sessão alheia perde o acesso assim que a pessoa reage. Efeito colateral: a própria pessoa precisa criar as chaves de novo; a tela de login avisa.
- No iPhone (Safari), a digital/rosto pode exigir o toque recente: se o token demorar, o sistema pode pedir para tocar de novo. No Android e no TWA segue direto.
- O app Android (TWA) roda no Chrome e usa a chave normalmente. Numa futura versão com Capacitor ("Att para App"), o navegador embutido precisaria de plugin nativo.
- Testado no banco de testes com um autenticador de software (script no navegador), do cadastro ao login, incluindo a assinatura conferida pelo Supabase; no aparelho real a digital/rosto é do sistema.

## Onde está

`src/lib/passkey.ts` (+ testes), `src/components/shared/passkey-sign-in-button.tsx`, `src/components/shared/passkeys-card.tsx`, `signOutForPasskey` em `src/lib/actions/auth.ts`, `src/lib/last-login.ts` e `lastAuthenticatedAt` em `src/lib/session-policy.ts`.
