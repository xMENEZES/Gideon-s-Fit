# CSP e o risco aceito de `'unsafe-inline'`

## O que é

A Content-Security-Policy do app (`next.config.ts`) mantém `'unsafe-inline'` em `script-src`. Com isso, a CSP **não bloqueia** script injetado na página: se um dia surgir um ponto de XSS, ela não segura. A defesa contra XSS fica no código: o React escapa o texto por padrão e o lint proíbe os caminhos que colocam HTML cru na página.

Decisão do dono em 18/12/2026 (MÉDIO-03 da revisão de segurança): **risco aceito**, com a barreira de lint abaixo.

## Por que não nonce nem SRI (medido em 18/12/2026)

- **SRI (`experimental.sri`)**: só protege os arquivos externos. Cada página tem 4 scripts embutidos (o tema do `next-themes` e os dados do React que o Next escreve no HTML). Sem `'unsafe-inline'`, o navegador bloqueia esses scripts e o app **não funciona** (a página não fica interativa).
- **Nonce por requisição** (middleware gera o nonce; CSP `'nonce-…' 'strict-dynamic'`): funciona, mas **todas as páginas viram dinâmicas** (de 18 rotas estáticas sobram 3), inclusive o login e as telas de abertura `/abrindo/*`, feitas estáticas para a abertura rápida do app. Medido em previews da Vercel (mesma região, banco de testes):

| | Hoje | Com nonce |
|---|---|---|
| `/abrindo/plano`, 1º acesso após 16 min parado | 0,92–0,96 s | 1,36–1,61 s |
| `/login`, 1º acesso após 16 min parado | 0,16–0,17 s | 0,27–0,31 s |
| Mediana a quente (10 acessos) | 139–163 ms | 203–211 ms (picos de até 825 ms) |

- **Nonce só nas páginas logadas** protege pouco: a CSP que vale é a do primeiro documento. O app abre por `/abrindo/*` (estática) e navega no cliente, então a sessão inteira ficaria com a CSP antiga.

O protótipo do nonce precisou de: nonce no `ThemeProvider` (layout raiz lendo `x-nonce`), `script.nonce` no carregamento do Turnstile e nonce também no `preload` do Turnstile (`'strict-dynamic'` ignora a liberação por domínio).

## A barreira (`eslint.config.mjs`, falha o CI)

- `react/no-danger`: proíbe `dangerouslySetInnerHTML`.
- `no-restricted-properties`: proíbe `innerHTML` e `outerHTML`.
- `no-restricted-syntax`: proíbe `insertAdjacentHTML` e `document.write`.

Exceção só com decisão consciente: comentário `eslint-disable-next-line` explicando por que o conteúdo é confiável, e revisão do caso.

## Quando revisitar

- Se o app passar a mostrar HTML vindo de usuário ou de fora (texto rico, Markdown renderizado, conteúdo de terceiros).
- Se a sessão deixar de ficar em cookie legível pelo JavaScript (hoje um XSS vira tomada de conta; veja `docs/dev/sessao.md`).
- Se o Next passar a aplicar hash aos próprios scripts embutidos em páginas estáticas, ou se a partida fria da Vercel deixar de pesar na abertura.
