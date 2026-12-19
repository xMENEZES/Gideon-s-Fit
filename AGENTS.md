<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fluxo de trabalho (obrigatório)

Detalhes em `docs/VERSIONAMENTO.md`. O essencial:

- **Nunca faça commit direto na `main`.** Atenção: o GitHub **não** a protege (repositório privado no plano gratuito); o que existe é o hook local `.githooks/pre-push` (ativar com `git config core.hooksPath .githooks`) e a varredura de segredos no CI. A regra depende de disciplina. Toda mudança nasce numa branch `tipo/descricao-curta` (`feat/`, `fix/`, `chore/`, `docs/`, `hotfix/`), a partir da `main` atualizada.
- **Antes de alterar qualquer coisa**, resuma o entendimento e a análise de impacto e aguarde a confirmação do dono.
- A mudança entra por **Pull Request**, com o CI verde (`tsc`, lint, testes e build) e o roteiro de `docs/TESTES_DE_REGRESSAO.md` sem pendência.
- **Só faça o merge (squash) depois que o dono disser que validou.** Merge e deploy são passos separados.
- **Nunca faça deploy sem autorização explícita**, e sempre a partir da `main` já mesclada. Migração de banco roda em produção **antes** do deploy e só acrescenta (compatível com o código atual da `main`).
- Depois do deploy: tag da versão (SemVer) e entrada no `CHANGELOG.md`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
