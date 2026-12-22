# Domínio próprio

## O que é

Desde dezembro de 2026 o app fica em **`https://gideonsfit.com.br`**, registrado no Registro.br. O endereço antigo `gideons-fit.vercel.app` continua ligado ao projeto só para redirecionar.

| Endereço | Comportamento |
|---|---|
| `gideonsfit.com.br` | Endereço principal. |
| `www.gideonsfit.com.br` | Redireciona (308) para `gideonsfit.com.br`, mantendo o caminho. |
| `gideons-fit.vercel.app` | Redireciona (308) para `gideonsfit.com.br` depois da virada (passo 3 abaixo). |

## DNS (Registro.br)

O DNS fica no próprio Registro.br (servidores `a.auto.dns.br` e `b.auto.dns.br`, modo avançado da zona). A gestão do domínio continua com o dono; não se usam os servidores de nome da Vercel.

| Tipo | Nome | Valor |
|---|---|---|
| A | `gideonsfit.com.br` | `216.198.79.1` |
| A | `gideonsfit.com.br` | `64.29.17.1` |
| CNAME | `www.gideonsfit.com.br` | `38e1d9d667552eca.vercel-dns-017.com.` |

Os valores vêm de `vercel domains verify <domínio>`. O certificado HTTPS é emitido pela Vercel (`vercel certs issue gideonsfit.com.br www.gideonsfit.com.br` força a emissão se demorar).

No CLI da Vercel o projeto se chama **`gideons-fit`** (o nome `fitpro` em `.vercel/project.json` é antigo).

## O que depende do endereço

Ao trocar de domínio de novo, tudo isto precisa acompanhar:

| Onde | O que |
|---|---|
| Supabase (produção) > Authentication > URL Configuration | Site URL e Redirect URLs (`https://<domínio>/**`). |
| Supabase (produção) > Authentication > Passkeys | Relying Party ID e Origins. Trocar **invalida todas as chaves de acesso** ([chave-de-acesso](chave-de-acesso.md)). |
| Cloudflare Turnstile | Hostname no widget; sem ele, login, cadastro e "esqueci a senha" falham ([captcha](captcha.md)). |
| Google Cloud (login com Google) | Domínios autorizados e origens do cliente OAuth. O URI de retorno é o do Supabase e não muda. |
| Vercel > variáveis de Production | `NEXT_PUBLIC_SITE_URL` e `VAPID_SUBJECT`. |
| App Android (TWA) | `host` e URLs do `twa-manifest.json`, nova versão na Play Store ([app-android](app-android.md)). |

O código não tem o domínio fixo: links e verificações usam a origem da própria requisição (a CSP usa `'self'`).

## Virada (efeitos para quem já usa)

- Login, preferências guardadas no aparelho e avisos (push) são **por endereço**: cada pessoa entra de novo uma vez e liga os avisos de novo.
- Chaves de acesso precisam ser criadas de novo.
- Até a nova versão do app Android sair, o app instalado abre o endereço antigo e segue pelo redirecionamento (pode aparecer a barra de endereço).

## Ordem usada

1. Domínio no projeto da Vercel, DNS no Registro.br, certificado e `www` → domínio principal.
2. Supabase (Site URL e Redirect URLs), Turnstile e Google Cloud, mantendo o endereço antigo nas listas.
3. Variáveis da Vercel e deploy; Relying Party da chave de acesso; redirecionamento do `vercel.app`.
4. Nova versão do app Android.
