# AGENTS.md — Supp

> Contrato curto para qualquer agente que trabalhe neste repositório.
> O plano completo está em `projetos-pasaporte/docs/planejamento-2026-11/` (institucional, fora do git).

## 1. O que é o Supp

Plataforma de jogos de sala + cockpit de aula. O professor abre `/professor` no notebook e controla
`/tela` (TV) via Supabase Realtime. O conteúdo institucional (aulas, turmas, relatórios) fica em
`projetos-pasaporte/`, **gitignored**; nunca commitar essa pasta, `.env.local` ou segredos.

**Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Realtime +
Postgres), motion/react, canvas-confetti. Deploy: Vercel (`main` → https://www.supp.lol).

## 2. Comandos

```bash
npm run dev                 # local
npx tsc --noEmit            # tipos
npm run test:unit           # unitários (agenda, live, conteúdo puro)
npm run build               # build de produção (obrigatório antes de commit)
npm run start -- -p 3000    # servir build
npx eslint .                # lint (configuração atual ignora no build)
```

E2E local: com o build servido e o Chrome em `--remote-debugging-port=9222`,
`E2E_BASE_URL=http://localhost:3000 npm run test:e2e` (redirects, gate, aula, TV/F5, D20).
Migração/seeds: `node scripts/<script>.mjs` (sempre dry-run primeiro).

## 3. Rotas

| Rota | Papel |
|---|---|
| `/professor` | cockpit do professor + painel |
| `/professor/biblioteca` | biblioteca/banco de aulas |
| `/professor/historico` | histórico |
| `/tela` | telão (`?c=<CODE>`) |
| `/host`, `/join` | Live (compatibilidade) |
| `/` | jogos avulsos |

- `/aula` → `/professor` e `/tv` → `/tela` por redirect 308 (preservar query).
- Nunca criar links/QR novos para `/aula` ou `/tv`.
- Gate simples client-side (implementação em `lib/aula/sync.ts`); **não repetir o código do gate**
  em README ou documentação versionada. O código da sessão fica sempre visível.

## 4. Modelo de conteúdo (regra central)

- **Conteúdo** (`pp_content`): aula canônica, reutilizável, com slides de ID estável e versão.
- **Ocorrência** (`pp_occurrences`): esta aula nesta turma nesta data; tem status, código de sessão,
  snapshot e link para o class report.
- **Snapshot**: conteúdo resolvido e congelado quando a aula é dada. **Aula dada é somente leitura.**
- **Overrides**: `global` (nova versão do conteúdo), `class` (sempre nesta turma), `occurrence`
  (só esta aula). Precedência: snapshot → conteúdo → global → class → occurrence.

### Regra local x global (obrigatória)

> **Toda edição de slide/bloco deve perguntar:** “Só esta aula desta turma (local) ou todas as aulas
> deste conteúdo (global)?”
>
> - Se o pedido não especificar, **pare e pergunte**. Nunca assuma global.
> - Edição global **não** altera snapshots de aulas já dadas.
> - Aula dada só muda com a ação explícita **“corrigir registro”**, com confirmação e auditoria.
> - Exemplo: o bloco “Relembrando a Aula 1” da P1 A2 é **local da C2-08**; o conteúdo canônico não
>   o contém.

## 5. Jogos

- Roleta, Passa Repassa, D20, Competição e Live devem rodar **no palco único** `/tela`, controlados
  pelo `/professor`, sem segunda aba e sem iframe (CSP bloqueia).
- Roleta: clique na roleta **na `/tela`** gira; setup com nº de rodadas (vazio = infinito).
- Estado do jogo é snapshot no professor; TV restaura no F5/reconexão; `hello` → `state`.
- Usar os componentes reais (animações completas), não overlays simplificados.

## 6. UI

- **Cursor do mouse sempre visível**; o caret de digitação aparece apenas em `input`, `textarea`,
  `select` e `[contenteditable]`. Não esconder o ponteiro em slides/jogos. Cliques fora de campos
  devem tirar o foco de inputs antigos.
- **Frase do professor não vira slide**: não transcrever instruções, correções ou feedbacks em
  `title`, `subtitle`, `bullets`, `lines`, `head`, `rows` ou `options`. O telão mostra conteúdo do
  aluno; a instrução fica em `do`, `talk` ou `teacherNote`.
- Slides em 16:9 com unidades `cqw`; prévia do professor = TV.
- Textos longos na colinha (minimizável), nunca na TV.
- `teacherNote` nunca vai para a TV.
- Tabelas: renderizar em grid (não `<table>`), terminar no último item.
- Professor não tem o livro em mãos: todo conteúdo (regras, textos, falas) no roteiro/colinha.

## 7. Estilo de código

- TypeScript estrito; evitar `any`; preferir tipos discriminados.
- Componentes cliente só quando necessário (`'use client'`).
- Tailwind com tokens do tema (`var(--surface)`, `var(--ink)`, `var(--accent)`).
- Funções puras para regras (agenda, resolução, próxima aula) + testes.
- Sem `console.log` de debug; erros tratados com estados de UI.
- Comentários curtos explicando o “porquê”, não o “o quê”.

## 8. Segurança

- **Sempre:** validar entrada em rotas server-side; usar service role só no servidor; manter RLS.
- **Perguntar antes:** mudanças de schema, novas dependências, alterações de CSP/headers.
- **Nunca:** commitar `.env.local`, segredos, `projetos-pasaporte/`, dados de alunos; expor
  `PASSAPORTE_PASSWORD`, `SUPABASE_SERVICE_ROLE_KEY` ou `CRON_SECRET` no cliente.
- `pp_reports.raw` é server-only; o cliente recebe apenas campos derivados.

## 9. Verificação (Definition of Done)

- [ ] Critérios de aceite da tarefa atendidos.
- [ ] `npx tsc --noEmit` e `npm run build` verdes.
- [ ] Teste unitário/E2E quando aplicável.
- [ ] Local/global perguntado (se edição de conteúdo).
- [ ] Nenhum snapshot de aula dada alterado sem “corrigir registro”.
- [ ] Rotas novas; nenhum link novo para `/aula`/`/tv`.
- [ ] Cursor/inputs e reconexão da TV testados quando afetados.
- [ ] Commit pequeno, mensagem convencional, referência à tarefa.
- [ ] Docs/spec atualizados quando a decisão mudar.

## 10. Uso de IA

- Spec antes de código para mudanças > 30 min.
- Context pack de até 8 arquivos; não despejar o repositório inteiro.
- Subagentes e skills valem **no planejamento e na implementação**. Use:
  - `explore` para mapear; `general` para implementar; revisor separado; QA separado.
  - `find-skills` quando faltar uma capacidade (testes, design, Next.js, animações).
- Worktrees para trilhas paralelas; uma branch por worktree. Copiar `.env.local` e
  `projetos-pasaporte/` para teste (ou testar no diretório principal).
- O implementador não revisa o próprio diff; o revisor não corrige; o QA não altera código.
- Registrar no relatório da tarefa quais subagentes/skills foram usados e o que verificaram.

## 11. Git, branches e commits

- `main` é produção; features em `feat/<fase>-<tema>`, fixes em `fix/<tema>`, docs em `docs/<tema>`.
- Conventional Commits: `feat(professor): ...`, `fix(tela): ...`, `docs(readme): ...`,
  `chore(ci): ...`; resumo ≤ 72 chars; corpo com o “porquê” e `Refs: <tarefa>`.
- Rebase na `main`; merge `--no-ff` para preservar a fase; CI verde antes.
- Commits pequenos e atômicos; não misturar formatação/renomeação com feature.
- Nunca commitar `.env*`, `projetos-pasaporte/`, `node_modules/`, `.next/`, segredos ou dumps.
- Não usar `git add .` às cegas; revisar `git status`/`git diff`.
- Detalhes: `CONTRIBUTING.md` e `projetos-pasaporte/docs/planejamento-2026-11/05-GIT-E-DOCUMENTACAO.md`.

## 12. Documentação

- `projetos-pasaporte/docs/` é a fonte operacional; atualizar na mesma fase em que a implementação
  muda rotas, schema, turmas, reports ou catálogo.
- README público: **somente implementação, tecnologia e técnicas**. Proibido conteúdo de aulas,
  detalhes de `projetos-pasaporte/`, código do gate, credenciais ou dados de alunos.
- `docs/` local pode ter detalhes institucionais; nunca copiar para o README.
- `08-BRIEF-DE-PLANEJAMENTO.md` fica marcado como histórico/superado pelo plano 2026-11.

## 13. Onde está o plano

- `projetos-pasaporte/docs/planejamento-2026-11/00-INDICE.md`
- `01-SPEC-PRODUTO.md`, `02-ARQUITETURA-E-DADOS.md`
- `03-PLANO-E-BACKLOG.md`, `04-PROTOCOLO-IA.md`
- Preferências vivas: `projetos-pasaporte/memoria/` (log completo em `PREFERENCIAS-PROFESSOR.md`)

## 14. Memória por trilha (obrigatória)

Antes de criar, editar ou avaliar aula, leia **nesta ordem**:

1. `projetos-pasaporte/memoria/00-UNIVERSAL.md` — preferências compartilhadas.
2. O arquivo da trilha:
   - Info Bilíngue → `memoria/01-INFO-BILINGUE.md`
   - Coding 2 → `memoria/02-CODING-2.md`
   - Coding 1 → `memoria/03-CODING-1.md`
   - PSE → `memoria/04-PSE.md`
3. `projetos-pasaporte/memoria/06-AGENDA-E-TURMAS.md` — turmas, última e próxima.
4. `projetos-pasaporte/memoria/05-CATALOGO-GERAL.md` — versões, status, decks.
5. `projetos-pasaporte/memoria/07-DECISOES.md` — por que o mapa está assim (decisões estruturais).

- Se a conversa não disser a trilha, **pergunte** antes de criar/editar.
- **Antes de decidir a próxima aula, leia os class reports da turma na plataforma** (não só o grid de
  ocorrências; o título/snapshot pode estar errado, como em C2-07 02/12).
- Depois de cada aula criada/editada, atualize a memória da trilha e rode
  `node projetos-pasaporte/scripts/catalog-lessons.mjs`.
- Depois de feedback, siga `memoria/00-UNIVERSAL.md` §10 e a skill `aulas-feedback`.
- A memória é a fonte **atual**; `docs/03`, `docs/04` e `docs/06` antigos são históricos. Onde
  contradizerem, vale a memória (decisão mais recente).
